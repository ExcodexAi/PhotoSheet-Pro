/**
 * PhotoSheet Pro — 3D Animated Pull-Chain Lamp Login Gate & Dual Auth
 * Supports:
 *   1. Instant local User ID + Password accounts (no Gmail or Firebase setup needed):
 *      - Salted PBKDF2-SHA256 hashing (100,000 iterations) via Web Crypto API.
 *      - Plaintext passwords are NEVER stored.
 *      - Supports Create Account (Full Name, User ID, Password, Confirm Password),
 *        Sign In (User ID + Password), Forgot Password (Full Name confirmation on this device),
 *        and browser Save Password prompt.
 *   2. Continue with Google via Firebase Auth popup (with owner-only Firestore profile sync).
 *   3. 3D animated floor lamp with mouse-tracked tilt, pendulum pull chain physics,
 *      moving volumetric light rays, floating golden dust motes, and warm-up flicker.
 */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  sendPasswordResetEmail,
  signOut as fbSignOut,
} from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-auth.js';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js';

const OperationType = Object.freeze({
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
});

const LOCAL_ACCOUNTS_KEY = 'photosheet_pro_local_accounts_v1';
const LOCAL_SESSION_KEY = 'photosheet_pro_local_session_v1';
const USER_ID_RE = /^[a-zA-Z0-9._-]{3,32}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SAFE_PHOTO_URL_RE = /^https:\/\/.+/i;
const PBKDF2_ITERATIONS = 100000;

let auth = null;
let db = null;
let googleProvider = null;
let currentUser = null; // Either Firebase User or { uid, userId, displayName, photoURL: '', isLocal: true }
let authReady = false;
let lampOn = false;
let authMode = 'signin'; // 'signin' | 'signup' | 'forgot'
let forgotTargetUserId = null;

// 3D lamp animation state
let fxRunning = false;
let fxRafId = 0;
let lastFrameTime = 0;
let lightEnergy = 0;
let targetLight = 0;
let flickerTimer = 0;
let flickerBoost = 1;
let tiltX = 0;
let tiltY = 0;
let targetTiltX = 0;
let targetTiltY = 0;
let chainAngle = 0;
let chainAngleVel = 0;
let chainPull = 0;
let chainPullVel = 0;
let isChainDragging = false;
let pointerXNorm = 0;
let pointerYNorm = 0;
let motes = [];

/* ==========================================================================
   Web Crypto PBKDF2-SHA256 Local Account Store (Zero Plaintext Passwords)
   ========================================================================== */
function bytesToHex(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex) {
  if (typeof hex !== 'string' || hex.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(hex)) {
    return new Uint8Array(0);
  }
  const arr = new Uint8Array(hex.length / 2);
  for (let i = 0; i < arr.length; i++) {
    arr[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return arr;
}

function constantTimeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function generateSaltHex() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

async function hashPassword(password, saltHex) {
  if (!window.crypto || !window.crypto.subtle) {
    throw new Error('Secure crypto unavailable in this browser.');
  }
  const enc = new TextEncoder();
  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(String(password)),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const saltBytes = hexToBytes(saltHex);
  const bits = await window.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

function normalizeUserId(raw) {
  return String(raw || '').trim().toLowerCase();
}

function sanitizeDisplayName(raw) {
  return String(raw || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 120);
}

function loadLocalAccounts() {
  try {
    const raw = window.localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (
        USER_ID_RE.test(k) &&
        v &&
        typeof v === 'object' &&
        typeof v.displayName === 'string' &&
        typeof v.salt === 'string' &&
        typeof v.hash === 'string' &&
        v.salt.length === 32 &&
        v.hash.length === 64
      ) {
        clean[k] = {
          userId: k,
          displayName: sanitizeDisplayName(v.displayName),
          salt: v.salt,
          hash: v.hash,
          createdAt: Number(v.createdAt) || Date.now(),
        };
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function saveLocalAccounts(accounts) {
  try {
    window.localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
    return true;
  } catch {
    return false;
  }
}

function saveLocalSession(account) {
  try {
    window.localStorage.setItem(
      LOCAL_SESSION_KEY,
      JSON.stringify({
        userId: account.userId,
        displayName: sanitizeDisplayName(account.displayName),
        loginAt: Date.now(),
      })
    );
  } catch {
    // Ignore storage quota issues
  }
}

function clearLocalSession() {
  try {
    window.localStorage.removeItem(LOCAL_SESSION_KEY);
  } catch {
    // Ignore
  }
}

function loadLocalSessionUser() {
  try {
    const raw = window.localStorage.getItem(LOCAL_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const uid = normalizeUserId(parsed.userId);
    if (!USER_ID_RE.test(uid)) return null;
    const accounts = loadLocalAccounts();
    if (!accounts[uid]) {
      clearLocalSession();
      return null;
    }
    return {
      uid: `local:${uid}`,
      userId: uid,
      email: '',
      displayName: accounts[uid].displayName,
      photoURL: '',
      emailVerified: false,
      isLocal: true,
    };
  } catch {
    return null;
  }
}

/* ==========================================================================
   Firestore Error Helper (for Google Sign-In Profile Sync)
   ========================================================================== */
function handleFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth && auth.currentUser ? auth.currentUser.uid : null,
      email: auth && auth.currentUser ? auth.currentUser.email : null,
      emailVerified: auth && auth.currentUser ? auth.currentUser.emailVerified : null,
      isAnonymous: auth && auth.currentUser ? auth.currentUser.isAnonymous : null,
      tenantId: auth && auth.currentUser ? auth.currentUser.tenantId : null,
      providerInfo:
        auth && auth.currentUser && Array.isArray(auth.currentUser.providerData)
          ? auth.currentUser.providerData.map((p) => ({
              providerId: p.providerId,
              email: p.email,
            }))
          : [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function playLampClick(turningOn) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(turningOn ? 740 : 480, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(turningOn ? 200 : 120, ctx.currentTime + 0.048);
    gain.gain.setValueAtTime(0.085, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.06);
    window.setTimeout(() => {
      try { ctx.close(); } catch { /* ignore */ }
    }, 150);
  } catch {
    // Gracefully skip audio if blocked
  }
}

function getSafePhotoUrl(url) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim().slice(0, 512);
  return SAFE_PHOTO_URL_RE.test(trimmed) ? trimmed : '';
}

function getSafeDisplayName(user) {
  if (!user) return '';
  const raw =
    user.displayName ||
    user.userId ||
    (user.email ? user.email.split('@')[0] : 'Account');
  return sanitizeDisplayName(raw) || 'Account';
}

function setAuthMessage(text, tone) {
  const el = document.getElementById('auth-status-msg');
  if (!el) return;
  if (!text) {
    el.textContent = '';
    el.className = 'auth-status-msg hidden';
    return;
  }
  el.textContent = text;
  el.className = `auth-status-msg ${tone === 'error' ? 'is-error' : tone === 'ok' ? 'is-ok' : ''}`;
}

function resetForgotFormUi() {
  forgotTargetUserId = null;
  const extra = document.getElementById('forgot-reset-fields');
  const submitLabel = document.getElementById('forgot-submit-label');
  const userEl = document.getElementById('forgot-userid');
  const nameEl = document.getElementById('forgot-verify-name');
  const pwEl = document.getElementById('forgot-new-password');
  const cpwEl = document.getElementById('forgot-confirm-password');
  if (extra) extra.classList.add('hidden');
  if (submitLabel) submitLabel.textContent = 'Continue';
  if (userEl) userEl.readOnly = false;
  if (nameEl) nameEl.value = '';
  if (pwEl) pwEl.value = '';
  if (cpwEl) cpwEl.value = '';
}

function setAuthMode(nextMode) {
  authMode = nextMode === 'signup' || nextMode === 'forgot' ? nextMode : 'signin';
  const tabs = document.getElementById('auth-mode-tabs');
  const tabIn = document.getElementById('auth-tab-signin');
  const tabUp = document.getElementById('auth-tab-signup');
  const formIn = document.getElementById('auth-form-signin');
  const formUp = document.getElementById('auth-form-signup');
  const formForgot = document.getElementById('auth-form-forgot');
  const socialBlock = document.getElementById('auth-social-block');
  const titleEl = document.getElementById('auth-card-title');
  const subEl = document.getElementById('auth-card-subtitle');
  const switchBtn = document.getElementById('auth-switch-mode');

  setAuthMessage('', '');
  resetForgotFormUi();

  if (tabs) tabs.classList.toggle('hidden', authMode === 'forgot');
  if (socialBlock) socialBlock.classList.toggle('hidden', authMode === 'forgot');
  if (formIn) formIn.classList.toggle('hidden', authMode !== 'signin');
  if (formUp) formUp.classList.toggle('hidden', authMode !== 'signup');
  if (formForgot) formForgot.classList.toggle('hidden', authMode !== 'forgot');

  if (tabIn) {
    tabIn.classList.toggle('active', authMode === 'signin');
    tabIn.setAttribute('aria-selected', authMode === 'signin' ? 'true' : 'false');
  }
  if (tabUp) {
    tabUp.classList.toggle('active', authMode === 'signup');
    tabUp.setAttribute('aria-selected', authMode === 'signup' ? 'true' : 'false');
  }

  if (authMode === 'signin') {
    if (titleEl) titleEl.textContent = 'Welcome Back';
    if (subEl) subEl.textContent = 'Sign in with your User ID or Google to open your workspace.';
    if (switchBtn) switchBtn.textContent = 'Create an account';
  } else if (authMode === 'signup') {
    if (titleEl) titleEl.textContent = 'Create Account';
    if (subEl) subEl.textContent = 'Pick a Name, User ID, and Password — no email needed.';
    if (switchBtn) switchBtn.textContent = 'Sign in instead';
  } else {
    if (titleEl) titleEl.textContent = 'Reset Password';
    if (subEl) {
      subEl.textContent =
        'Enter your User ID to reset your password on this device, or enter your Gmail for a reset link.';
    }
    const inUser = document.getElementById('signin-userid');
    const forgotUser = document.getElementById('forgot-userid');
    if (forgotUser && inUser && inUser.value && !forgotUser.value) {
      forgotUser.value = inUser.value;
    }
  }
}

function setLampState(nextOn, playSound = true) {
  const wasOn = lampOn;
  lampOn = Boolean(nextOn);
  targetLight = lampOn ? 1 : 0;

  if (lampOn && !wasOn) {
    flickerTimer = 0.42;
  }

  const gate = document.getElementById('auth-gate');
  const prompt = document.getElementById('lamp-prompt');
  const chainHit = document.getElementById('lamp-chain-hit');
  if (gate) gate.classList.toggle('lamp-on', lampOn);
  if (prompt) {
    prompt.textContent = lampOn ? 'Pull chain to turn off' : 'Click or pull down the chain';
  }
  if (chainHit) {
    chainHit.setAttribute('aria-pressed', lampOn ? 'true' : 'false');
    chainHit.setAttribute(
      'aria-label',
      lampOn ? 'Pull chain to turn lamp off' : 'Pull chain to turn lamp on and sign in'
    );
  }
  if (playSound) playLampClick(lampOn);
}

/* ==========================================================================
   3D Volumetric Light Motion, Floating Dust Motes & Pendulum Chain Physics
   ========================================================================== */
function seedDustMotes(count) {
  motes = [];
  for (let i = 0; i < count; i++) {
    motes.push({
      rx: (Math.random() - 0.5) * 2,
      y: Math.random(),
      size: 0.9 + Math.random() * 2.1,
      speed: 0.018 + Math.random() * 0.036,
      driftPhase: Math.random() * Math.PI * 2,
      driftSpeed: 0.45 + Math.random() * 0.9,
      driftAmp: 0.04 + Math.random() * 0.08,
      twinklePhase: Math.random() * Math.PI * 2,
      twinkleSpeed: 1.3 + Math.random() * 2.4,
    });
  }
}

function resizeFxCanvas(canvas) {
  if (!canvas) return { w: 1, h: 1, dpr: 1 };
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  const targetW = Math.round(w * dpr);
  const targetH = Math.round(h * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  return { w, h, dpr };
}

function tickLampFx(now) {
  if (!fxRunning) return;
  fxRafId = window.requestAnimationFrame(tickLampFx);

  const dt = Math.min(0.05, lastFrameTime ? (now - lastFrameTime) / 1000 : 0.016);
  lastFrameTime = now;
  const t = now * 0.001;

  const gate = document.getElementById('auth-gate');
  const rig = document.getElementById('lamp-3d-rig');
  const assembly = document.getElementById('lamp-assembly');
  const chainGroup = document.getElementById('lamp-chain-mover');
  const canvas = document.getElementById('lamp-fx-canvas');
  if (!gate || gate.classList.contains('hidden')) {
    fxRunning = false;
    return;
  }

  if (flickerTimer > 0) {
    flickerTimer = Math.max(0, flickerTimer - dt);
    const wave = Math.sin(t * 58) * Math.sin(t * 23);
    flickerBoost = 0.78 + Math.abs(wave) * 0.28;
  } else {
    flickerBoost = 1 + Math.sin(t * 2.2) * 0.025 + Math.sin(t * 5.7) * 0.012;
  }

  const speedFactor = targetLight > lightEnergy ? 7.5 : 5.2;
  lightEnergy += (targetLight - lightEnergy) * Math.min(1, dt * speedFactor);
  const effectiveLight = Math.max(0, Math.min(1.08, lightEnergy * flickerBoost));

  const idleX = Math.sin(t * 0.65) * 1.4;
  const idleY = Math.cos(t * 0.5) * 1.0;
  targetTiltX = pointerXNorm * 8.5 + idleX;
  targetTiltY = -pointerYNorm * 4.5 + idleY;
  tiltX += (targetTiltX - tiltX) * Math.min(1, dt * 6);
  tiltY += (targetTiltY - tiltY) * Math.min(1, dt * 6);

  if (rig) {
    rig.style.transform = `perspective(1100px) rotateY(${tiltX.toFixed(2)}deg) rotateX(${tiltY.toFixed(2)}deg)`;
  }
  gate.style.setProperty('--light-energy', effectiveLight.toFixed(3));
  gate.style.setProperty('--beam-sway', `${(Math.sin(t * 0.8) * 1.6 - tiltX * 0.25).toFixed(2)}deg`);

  if (!isChainDragging) {
    const draft = Math.sin(t * 1.15) * 0.9;
    const springAngle = -14 * (chainAngle - draft) - 2.6 * chainAngleVel;
    chainAngleVel += springAngle * dt;
    chainAngle += chainAngleVel * dt;

    const springPull = -140 * chainPull - 13 * chainPullVel;
    chainPullVel += springPull * dt;
    chainPull += chainPullVel * dt;
    if (Math.abs(chainPull) < 0.05 && Math.abs(chainPullVel) < 0.1) {
      chainPull = 0;
      chainPullVel = 0;
    }
  }

  if (chainGroup) {
    chainGroup.style.transform = `translate3d(0, ${chainPull.toFixed(2)}px, 0) rotate(${chainAngle.toFixed(2)}deg)`;
  }

  if (!canvas || !assembly) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { w, h, dpr } = resizeFxCanvas(canvas);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  if (effectiveLight < 0.015) return;

  const rect = assembly.getBoundingClientRect();
  if (rect.width < 10 || rect.height < 10) return;

  const apexX = rect.left + rect.width * 0.5;
  const apexY = rect.top + rect.height * 0.285;
  const topHalfW = rect.width * 0.255;
  const bottomY = Math.min(h + 40, rect.top + rect.height * 0.985);
  const coneH = Math.max(80, bottomY - apexY);
  const swayPx = Math.sin(t * 0.72) * 16 - tiltX * 2.1;
  const botHalfW = rect.width * 0.84;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const rayCount = 3;
  for (let i = 0; i < rayCount; i++) {
    const phase = t * (0.38 + i * 0.11) + i * 2.09;
    const rx = Math.sin(phase) * 0.36;
    const rayTopX = apexX + rx * topHalfW * 0.65;
    const rayBotX = apexX + swayPx + rx * botHalfW * 0.82;
    const rayTopW = topHalfW * 0.22;
    const rayBotW = botHalfW * (0.22 + 0.06 * Math.sin(phase * 1.3));

    const grad = ctx.createLinearGradient(rayTopX, apexY, rayBotX, bottomY);
    grad.addColorStop(0, `rgba(255, 246, 200, ${(0.16 * effectiveLight).toFixed(3)})`);
    grad.addColorStop(0.45, `rgba(235, 198, 92, ${(0.075 * effectiveLight).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(180, 140, 40, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(rayTopX - rayTopW, apexY);
    ctx.lineTo(rayTopX + rayTopW, apexY);
    ctx.lineTo(rayBotX + rayBotW, bottomY);
    ctx.lineTo(rayBotX - rayBotW, bottomY);
    ctx.closePath();
    ctx.fill();
  }

  const spillGrad = ctx.createRadialGradient(
    apexX + rect.width * 0.35,
    apexY + coneH * 0.36,
    10,
    apexX + rect.width * 0.45,
    apexY + coneH * 0.36,
    Math.max(w * 0.56, 480)
  );
  spillGrad.addColorStop(0, `rgba(240, 198, 86, ${(0.13 * effectiveLight).toFixed(3)})`);
  spillGrad.addColorStop(0.45, `rgba(180, 142, 46, ${(0.045 * effectiveLight).toFixed(3)})`);
  spillGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = spillGrad;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < motes.length; i++) {
    const m = motes[i];
    m.y -= m.speed * dt;
    if (m.y < 0.02) {
      m.y = 0.96 + Math.random() * 0.04;
      m.rx = (Math.random() - 0.5) * 1.9;
    }

    const drift = Math.sin(t * m.driftSpeed + m.driftPhase) * m.driftAmp;
    const halfWAtY = topHalfW + (botHalfW - topHalfW) * m.y;
    const px = apexX + swayPx * m.y + (m.rx + drift) * halfWAtY * 0.94;
    const py = apexY + m.y * coneH;

    const edgeFade = Math.max(0, 1 - Math.abs(m.rx + drift));
    const vertFade = Math.sin(m.y * Math.PI);
    const twinkle = 0.55 + 0.45 * Math.sin(t * m.twinkleSpeed + m.twinklePhase);
    const alpha = effectiveLight * edgeFade * vertFade * twinkle * 0.8;
    if (alpha < 0.03) continue;

    ctx.beginPath();
    ctx.arc(px, py, m.size, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 240, 178, ${alpha.toFixed(3)})`;
    ctx.fill();
  }

  ctx.restore();
}

function startLampFx() {
  if (fxRunning) return;
  if (motes.length === 0) seedDustMotes(62);
  fxRunning = true;
  lastFrameTime = 0;
  fxRafId = window.requestAnimationFrame(tickLampFx);
}

function stopLampFx() {
  fxRunning = false;
  if (fxRafId) {
    window.cancelAnimationFrame(fxRafId);
    fxRafId = 0;
  }
}

function initLampInteraction() {
  const chainHit = document.getElementById('lamp-chain-hit');
  const gate = document.getElementById('auth-gate');
  if (!chainHit || !gate) return;

  let startX = 0;
  let startY = 0;
  let triggeredByDrag = false;
  const MAX_PULL = 64;
  const TRIGGER_PULL = 22;

  gate.addEventListener('pointermove', (ev) => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    pointerXNorm = Math.max(-1, Math.min(1, (ev.clientX / w - 0.5) * 2));
    pointerYNorm = Math.max(-1, Math.min(1, (ev.clientY / h - 0.5) * 2));

    if (!isChainDragging) {
      const rect = chainHit.getBoundingClientRect();
      const dx = ev.clientX - (rect.left + rect.width / 2);
      const dy = ev.clientY - (rect.top + rect.height / 2);
      const dist = Math.hypot(dx, dy);
      if (dist < 110 && Math.abs(ev.movementX) > 1) {
        chainAngleVel += Math.max(-45, Math.min(45, -ev.movementX * 1.4));
      }
    }
  });

  gate.addEventListener('pointerleave', () => {
    pointerXNorm = 0;
    pointerYNorm = 0;
  });

  chainHit.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    isChainDragging = true;
    triggeredByDrag = false;
    startX = ev.clientX;
    startY = ev.clientY;
    try { chainHit.setPointerCapture(ev.pointerId); } catch { /* ignore */ }
    chainHit.classList.add('is-pulling');
  });

  chainHit.addEventListener('pointermove', (ev) => {
    if (!isChainDragging) return;
    const rawDy = ev.clientY - startY;
    const rawDx = ev.clientX - startX;
    chainPull = Math.max(0, Math.min(MAX_PULL, rawDy * 0.88));
    chainAngle = Math.max(-16, Math.min(16, -rawDx * 0.16));
    gate.style.setProperty('--pull-progress', String(Math.min(1, chainPull / MAX_PULL)));

    if (!triggeredByDrag && chainPull >= TRIGGER_PULL) {
      triggeredByDrag = true;
      setLampState(!lampOn, true);
    }
  });

  const endPull = () => {
    if (!isChainDragging) return;
    isChainDragging = false;
    chainHit.classList.remove('is-pulling');
    if (!triggeredByDrag) {
      chainPull = 30;
      chainPullVel = 180;
      chainAngleVel += (Math.random() > 0.5 ? 1 : -1) * 32;
      setLampState(!lampOn, true);
    } else {
      chainPullVel = -60;
      chainAngleVel += -chainAngle * 3.5;
    }
    gate.style.setProperty('--pull-progress', '0');
  };

  chainHit.addEventListener('pointerup', endPull);
  chainHit.addEventListener('pointercancel', endPull);

  chainHit.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      chainPull = 28;
      chainPullVel = 160;
      chainAngleVel += 28;
      setLampState(!lampOn, true);
    }
  });
}

/* ==========================================================================
   Topbar User Account UI & Gate Transitions
   ========================================================================== */
function updateTopbarAccount(user) {
  const area = document.getElementById('user-account-area');
  const avatar = document.getElementById('user-avatar');
  const fallback = document.getElementById('user-avatar-fallback');
  const nameEl = document.getElementById('user-display-name');
  if (!area) return;

  if (!user) {
    area.classList.add('hidden');
    if (avatar) {
      avatar.removeAttribute('src');
      avatar.classList.add('hidden');
    }
    if (fallback) fallback.classList.add('hidden');
    if (nameEl) nameEl.textContent = '';
    return;
  }

  const displayName = getSafeDisplayName(user);
  const safePhoto = getSafePhotoUrl(user.photoURL);
  if (nameEl) {
    nameEl.textContent = displayName || user.userId || user.email || 'Account';
    nameEl.title = user.isLocal ? `User ID: ${user.userId}` : user.email || displayName;
  }

  if (avatar && fallback) {
    if (safePhoto) {
      avatar.referrerPolicy = 'no-referrer';
      avatar.alt = displayName;
      avatar.onload = () => {
        avatar.classList.remove('hidden');
        fallback.classList.add('hidden');
      };
      avatar.onerror = () => {
        avatar.classList.add('hidden');
        fallback.textContent = (displayName.charAt(0) || 'U').toUpperCase();
        fallback.classList.remove('hidden');
      };
      avatar.src = safePhoto;
    } else {
      avatar.classList.add('hidden');
      fallback.textContent = (displayName.charAt(0) || 'U').toUpperCase();
      fallback.classList.remove('hidden');
    }
  }

  area.classList.remove('hidden');
}

function showGate(show, resetLamp = false) {
  const gate = document.getElementById('auth-gate');
  if (!gate) return;
  if (show) {
    if (resetLamp) {
      setLampState(false, false);
      lightEnergy = 0;
    }
    gate.classList.remove('hidden', 'is-exiting');
    gate.setAttribute('aria-hidden', 'false');
    document.body.classList.add('auth-locked');
    startLampFx();
  } else {
    gate.classList.add('is-exiting');
    gate.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('auth-locked');
    window.setTimeout(() => {
      if (currentUser) {
        gate.classList.add('hidden');
        stopLampFx();
      }
    }, 380);
  }
}

function emitAuthChanged() {
  window.dispatchEvent(
    new CustomEvent('photosheet:auth-changed', {
      detail: {
        ready: authReady,
        user: currentUser
          ? {
              uid: currentUser.uid,
              userId: currentUser.userId || '',
              email: currentUser.email || '',
              displayName: getSafeDisplayName(currentUser),
              isLocal: Boolean(currentUser.isLocal),
              emailVerified: Boolean(currentUser.emailVerified),
            }
          : null,
      },
    })
  );
}

function completeLocalLogin(userObj) {
  currentUser = userObj;
  authReady = true;
  updateTopbarAccount(currentUser);
  showGate(false, false);
  emitAuthChanged();
}

async function storeBrowserCredential(userId, password, name) {
  try {
    if (
      typeof window !== 'undefined' &&
      'credentials' in navigator &&
      typeof window.PasswordCredential === 'function'
    ) {
      const cred = new window.PasswordCredential({
        id: userId,
        password,
        name: name || userId,
      });
      await navigator.credentials.store(cred);
    }
  } catch {
    // Native browser form autofill handles Save Password if PasswordCredential isn't available
  }
}

/* ==========================================================================
   Firestore Profile Sync & Connectivity Check (for Google Users)
   ========================================================================== */
async function syncUserProfile(user) {
  if (!db || !user || user.isLocal || !user.uid || !user.emailVerified || !user.email) return;
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const safeDisplayName = getSafeDisplayName(user);
  const safeEmail = String(user.email).trim().slice(0, 254);
  const safePhoto = getSafePhotoUrl(user.photoURL);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email: safeEmail,
        displayName: safeDisplayName,
        photoURL: safePhoto,
        createdAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        email: safeEmail,
        displayName: safeDisplayName,
        photoURL: safePhoto,
        lastLoginAt: serverTimestamp(),
      });
    }
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.WRITE, path);
    } catch {
      // Structured error logged to console
    }
  }
}

async function testConnection() {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

function formatGoogleError(err) {
  const code = (err && err.code) || '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Google sign-in window closed. Click Continue with Google to try again.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Browser blocked the Google sign-in popup. Allow popups for this site and retry.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not yet authorized in Firebase Authentication settings.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error. Use your User ID login offline, or check your internet connection for Google.';
  }
  return 'Could not complete Google sign-in. You can also sign in with a User ID above.';
}

/* ==========================================================================
   Auth Actions: Local User ID + Password, Local Reset, and Google Sign-In
   ========================================================================== */
async function signInWithGoogle() {
  const btn = document.getElementById('google-signin-btn');
  const label = document.getElementById('google-signin-label');
  if (!auth || !googleProvider) {
    setAuthMessage('Google Sign-In is still loading. Try again or use a User ID above.', 'error');
    return null;
  }

  if (!lampOn) setLampState(true, true);
  setAuthMessage('', '');
  if (btn) btn.disabled = true;
  if (label) label.textContent = 'Opening Google…';

  try {
    const result = await signInWithPopup(auth, googleProvider);
    clearLocalSession();
    setAuthMessage('Signed in! Opening workspace…', 'ok');
    return result.user;
  } catch (err) {
    setAuthMessage(formatGoogleError(err), 'error');
    return null;
  } finally {
    if (btn) btn.disabled = false;
    if (label) label.textContent = 'Continue with Google';
  }
}

async function handleSignInSubmit(ev) {
  ev.preventDefault();

  const userEl = document.getElementById('signin-userid');
  const pwEl = document.getElementById('signin-password');
  const btn = document.getElementById('signin-submit-btn');
  const label = document.getElementById('signin-submit-label');

  const userId = normalizeUserId(userEl ? userEl.value : '');
  const password = pwEl ? pwEl.value : '';

  if (!USER_ID_RE.test(userId)) {
    setAuthMessage('Please enter your User ID (3–32 letters, numbers, dot, _ or -).', 'error');
    if (userEl) userEl.focus();
    return;
  }
  if (!password) {
    setAuthMessage('Please enter your password.', 'error');
    if (pwEl) pwEl.focus();
    return;
  }

  if (!lampOn) setLampState(true, true);
  setAuthMessage('', '');
  if (btn) btn.disabled = true;
  if (label) label.textContent = 'Checking…';

  try {
    const accounts = loadLocalAccounts();
    const record = accounts[userId];
    if (!record) {
      setAuthMessage('User ID not found on this device. Switch to Create Account to make one.', 'error');
      return;
    }

    const derived = await hashPassword(password, record.salt);
    if (!constantTimeEqualHex(derived, record.hash)) {
      setAuthMessage('Wrong password for this User ID. Try again or click Forgot password?', 'error');
      return;
    }

    saveLocalSession(record);
    await storeBrowserCredential(record.userId, password, record.displayName);
    setAuthMessage('Signed in! Opening workspace…', 'ok');
    if (pwEl) pwEl.value = '';
    completeLocalLogin({
      uid: `local:${record.userId}`,
      userId: record.userId,
      email: '',
      displayName: record.displayName,
      photoURL: '',
      emailVerified: false,
      isLocal: true,
    });
  } catch {
    setAuthMessage('Could not verify your password in this browser. Try Continue with Google.', 'error');
  } finally {
    if (btn) btn.disabled = false;
    if (label) label.textContent = 'Sign In';
  }
}

async function handleSignUpSubmit(ev) {
  ev.preventDefault();

  const nameEl = document.getElementById('signup-name');
  const userEl = document.getElementById('signup-userid');
  const pwEl = document.getElementById('signup-password');
  const confirmEl = document.getElementById('signup-confirm');
  const btn = document.getElementById('signup-submit-btn');
  const label = document.getElementById('signup-submit-label');

  const displayName = sanitizeDisplayName(nameEl ? nameEl.value : '');
  const userId = normalizeUserId(userEl ? userEl.value : '');
  const password = pwEl ? pwEl.value : '';
  const confirmPw = confirmEl ? confirmEl.value : '';

  if (displayName.length < 2) {
    setAuthMessage('Please enter your full name.', 'error');
    if (nameEl) nameEl.focus();
    return;
  }
  if (!USER_ID_RE.test(userId)) {
    setAuthMessage('User ID must be 3–32 characters (letters, numbers, dot, _ or -; no spaces).', 'error');
    if (userEl) userEl.focus();
    return;
  }
  if (password.length < 6) {
    setAuthMessage('Password must be at least 6 characters long.', 'error');
    if (pwEl) pwEl.focus();
    return;
  }
  if (password !== confirmPw) {
    setAuthMessage('Password and confirm password do not match.', 'error');
    if (confirmEl) confirmEl.focus();
    return;
  }

  if (!lampOn) setLampState(true, true);
  setAuthMessage('', '');
  if (btn) btn.disabled = true;
  if (label) label.textContent = 'Creating ID…';

  try {
    const accounts = loadLocalAccounts();
    if (accounts[userId]) {
      setAuthMessage('This User ID already exists on this device. Choose another or sign in.', 'error');
      return;
    }

    const salt = generateSaltHex();
    const hash = await hashPassword(password, salt);
    const record = {
      userId,
      displayName,
      salt,
      hash,
      createdAt: Date.now(),
    };
    accounts[userId] = record;

    if (!saveLocalAccounts(accounts)) {
      setAuthMessage('Browser storage is full or blocked. Please enable local storage.', 'error');
      return;
    }

    saveLocalSession(record);
    await storeBrowserCredential(userId, password, displayName);
    if (pwEl) pwEl.value = '';
    if (confirmEl) confirmEl.value = '';
    setAuthMessage('Account created! Opening workspace…', 'ok');
    completeLocalLogin({
      uid: `local:${record.userId}`,
      userId: record.userId,
      email: '',
      displayName: record.displayName,
      photoURL: '',
      emailVerified: false,
      isLocal: true,
    });
  } catch {
    setAuthMessage('Could not create account in this browser. Try Continue with Google.', 'error');
  } finally {
    if (btn) btn.disabled = false;
    if (label) label.textContent = 'Create Account';
  }
}

async function handleForgotSubmit(ev) {
  ev.preventDefault();

  const userEl = document.getElementById('forgot-userid');
  const extra = document.getElementById('forgot-reset-fields');
  const nameEl = document.getElementById('forgot-verify-name');
  const pwEl = document.getElementById('forgot-new-password');
  const cpwEl = document.getElementById('forgot-confirm-password');
  const btn = document.getElementById('forgot-submit-btn');
  const label = document.getElementById('forgot-submit-label');

  const rawInput = userEl ? userEl.value.trim() : '';

  // Step 2: Updating password for a matched local User ID
  if (forgotTargetUserId) {
    const accounts = loadLocalAccounts();
    const record = accounts[forgotTargetUserId];
    if (!record) {
      resetForgotFormUi();
      setAuthMessage('Account no longer found on this device.', 'error');
      return;
    }

    const enteredName = sanitizeDisplayName(nameEl ? nameEl.value : '').toLowerCase();
    const newPw = pwEl ? pwEl.value : '';
    const confirmPw = cpwEl ? cpwEl.value : '';

    if (enteredName !== record.displayName.toLowerCase()) {
      setAuthMessage('Full Name does not match this User ID.', 'error');
      if (nameEl) nameEl.focus();
      return;
    }
    if (newPw.length < 6) {
      setAuthMessage('New password must be at least 6 characters long.', 'error');
      if (pwEl) pwEl.focus();
      return;
    }
    if (newPw !== confirmPw) {
      setAuthMessage('New password and confirm password do not match.', 'error');
      if (cpwEl) cpwEl.focus();
      return;
    }

    if (btn) btn.disabled = true;
    if (label) label.textContent = 'Saving…';
    try {
      const salt = generateSaltHex();
      const hash = await hashPassword(newPw, salt);
      record.salt = salt;
      record.hash = hash;
      accounts[forgotTargetUserId] = record;
      saveLocalAccounts(accounts);
      await storeBrowserCredential(record.userId, newPw, record.displayName);

      const savedId = record.userId;
      setAuthMode('signin');
      const inUser = document.getElementById('signin-userid');
      if (inUser) inUser.value = savedId;
      setAuthMessage('Password updated! You can now sign in with your new password.', 'ok');
    } catch {
      setAuthMessage('Could not update password right now. Please try again.', 'error');
    } finally {
      if (btn) btn.disabled = false;
      if (label && !forgotTargetUserId) label.textContent = 'Continue';
    }
    return;
  }

  // Step 1A: Email entered -> real Firebase password reset link
  if (rawInput.includes('@')) {
    if (!EMAIL_RE.test(rawInput)) {
      setAuthMessage('Please enter a valid Gmail or User ID.', 'error');
      return;
    }
    if (!auth) {
      setAuthMessage('Google reset service is still loading. Try again in a moment.', 'error');
      return;
    }
    if (btn) btn.disabled = true;
    if (label) label.textContent = 'Sending link…';
    try {
      await sendPasswordResetEmail(auth, rawInput);
      setAuthMessage(
        'If an email account exists for that address, a secure password reset link has been sent to your inbox.',
        'ok'
      );
    } catch (err) {
      const code = (err && err.code) || '';
      if (code === 'auth/user-not-found') {
        setAuthMessage(
          'If an email account exists for that address, a secure password reset link has been sent to your inbox.',
          'ok'
        );
      } else {
        setAuthMessage(formatGoogleError(err), 'error');
      }
    } finally {
      if (btn) btn.disabled = false;
      if (label) label.textContent = 'Continue';
    }
    return;
  }

  // Step 1B: Local User ID lookup on this device
  const userId = normalizeUserId(rawInput);
  if (!USER_ID_RE.test(userId)) {
    setAuthMessage('Enter a valid User ID (3–32 chars) or Gmail address.', 'error');
    if (userEl) userEl.focus();
    return;
  }

  const accounts = loadLocalAccounts();
  if (!accounts[userId]) {
    setAuthMessage(
      'No account found with that User ID on this device. You can create a new ID or use Continue with Google.',
      'error'
    );
    return;
  }

  forgotTargetUserId = userId;
  if (userEl) userEl.readOnly = true;
  if (extra) extra.classList.remove('hidden');
  if (label) label.textContent = 'Save New Password';
  setAuthMessage('User ID found! Confirm your Full Name and set a new password.', 'ok');
  if (nameEl) nameEl.focus();
}

async function signOut() {
  clearLocalSession();
  const hadFirebaseUser = Boolean(auth && auth.currentUser);
  currentUser = null;
  updateTopbarAccount(null);
  setAuthMode('signin');
  showGate(true, true);
  emitAuthChanged();

  if (hadFirebaseUser) {
    try {
      await fbSignOut(auth);
    } catch {
      // Already locked locally
    }
  }
}

function bindAuthUi() {
  const googleBtn = document.getElementById('google-signin-btn');
  const signOutBtn = document.getElementById('sign-out-btn');
  const tabIn = document.getElementById('auth-tab-signin');
  const tabUp = document.getElementById('auth-tab-signup');
  const formIn = document.getElementById('auth-form-signin');
  const formUp = document.getElementById('auth-form-signup');
  const formForgot = document.getElementById('auth-form-forgot');
  const gotoForgot = document.getElementById('auth-goto-forgot');
  const backSignin = document.getElementById('auth-back-signin');
  const switchMode = document.getElementById('auth-switch-mode');

  if (googleBtn) googleBtn.addEventListener('click', signInWithGoogle);
  if (signOutBtn) signOutBtn.addEventListener('click', signOut);
  if (tabIn) tabIn.addEventListener('click', () => setAuthMode('signin'));
  if (tabUp) tabUp.addEventListener('click', () => setAuthMode('signup'));
  if (gotoForgot) gotoForgot.addEventListener('click', () => setAuthMode('forgot'));
  if (backSignin) backSignin.addEventListener('click', () => setAuthMode('signin'));
  if (switchMode) {
    switchMode.addEventListener('click', () =>
      setAuthMode(authMode === 'signup' ? 'signin' : 'signup')
    );
  }
  if (formIn) formIn.addEventListener('submit', handleSignInSubmit);
  if (formUp) formUp.addEventListener('submit', handleSignUpSubmit);
  if (formForgot) formForgot.addEventListener('submit', handleForgotSubmit);

  document.querySelectorAll('[data-toggle-pw]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-toggle-pw');
      const input = targetId ? document.getElementById(targetId) : null;
      if (!input) return;
      const reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      btn.setAttribute('aria-label', reveal ? 'Hide password' : 'Show password');
      btn.classList.toggle('is-active', reveal);
    });
  });
}

async function initFirebase() {
  try {
    const res = await fetch('./firebase-applet-config.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('Firebase config unavailable');
    const cfg = await res.json();
    if (!cfg || !cfg.apiKey || !cfg.projectId || !cfg.firestoreDatabaseId) {
      throw new Error('Incomplete Firebase config');
    }

    const app = initializeApp(cfg);
    db = getFirestore(app, cfg.firestoreDatabaseId);
    auth = getAuth(app);
    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: 'select_account' });

    if (typeof window !== 'undefined') {
      testConnection();
    }

    onAuthStateChanged(auth, async (fbUser) => {
      authReady = true;
      if (fbUser) {
        clearLocalSession();
        currentUser = fbUser;
        updateTopbarAccount(currentUser);
        setAuthMessage('', '');
        showGate(false, false);
        if (fbUser.emailVerified) {
          await syncUserProfile(fbUser);
        }
        emitAuthChanged();
        return;
      }

      // No Firebase Google user: preserve an active local User ID session if present
      const localUser = loadLocalSessionUser();
      if (localUser) {
        currentUser = localUser;
        updateTopbarAccount(currentUser);
        showGate(false, false);
        emitAuthChanged();
        return;
      }

      currentUser = null;
      updateTopbarAccount(null);
      setAuthMode('signin');
      showGate(true, true);
      emitAuthChanged();
    });
  } catch (err) {
    console.warn('Google sign-in unavailable; local User ID login remains active:', err);
    authReady = true;
    const localUser = loadLocalSessionUser();
    if (localUser) {
      currentUser = localUser;
      updateTopbarAccount(currentUser);
      showGate(false, false);
    } else {
      showGate(true, false);
    }
    emitAuthChanged();
  }
}

window.PhotoSheetAuth = {
  signInWithGoogle,
  signOut,
  getCurrentUser: () => currentUser,
  isReady: () => authReady,
  setLampOn: (v) => setLampState(v, false),
  setMode: setAuthMode,
};

function boot() {
  initLampInteraction();
  bindAuthUi();
  setAuthMode('signin');

  // Unlock instantly on reload if user already signed in with a local User ID
  const existingLocal = loadLocalSessionUser();
  if (existingLocal) {
    completeLocalLogin(existingLocal);
  } else {
    setLampState(false, false);
    startLampFx();
  }

  initFirebase();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
