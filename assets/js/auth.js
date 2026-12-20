/**
 * PhotoSheet Pro — 3D Animated Pull-Chain Lamp Login Gate & Ultra-Fast Auth
 * Uses Firebase Authentication ONLY (zero Firestore, zero Storage, zero photo uploads):
 *   1. Create Account: Full Name, User ID, Password, Confirm Password.
 *   2. Sign In: User ID, Password.
 *   3. Continue with Google (signInWithPopup).
 *   4. Instant persistent sessions (browserLocalPersistence) & fast sign-out.
 *   5. No passwords stored in localStorage. No internal service names shown in UI.
 *   6. Preserves the complete 3D floor lamp with tilt, pendulum pull chain physics,
 *      volumetric light rays, floating golden dust motes, and warm-up flicker.
 */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  browserLocalPersistence,
  setPersistence,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  signInWithPopup,
  signOut as fbSignOut,
} from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-auth.js';

const INTERNAL_USER_DOMAIN = 'users.photosheetpro.app';
const USER_ID_RE = /^[a-zA-Z0-9._-]{3,32}$/;
const SAFE_PHOTO_URL_RE = /^https:\/\/.+/i;
const LEGACY_KEYS = [
  'photosheet_pro_email_for_signin',
  'photosheet_pro_local_accounts_v1',
  'photosheet_pro_local_session_v1',
];

let auth = null;
let googleProvider = null;
let currentUser = null;
let pendingDisplayName = '';
let authReady = false;
let lampOn = false;
let authMode = 'signup'; // 'signup' | 'signin'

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
   Helpers (User ID normalization, cleanup, audio)
   ========================================================================== */
function purgeLegacyStorage() {
  try {
    for (const key of LEGACY_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors
  }
}

function normalizeUserId(raw) {
  return String(raw || '').trim().toLowerCase();
}

function validateUserId(userId) {
  if (!USER_ID_RE.test(userId)) return false;
  if (userId.startsWith('.') || userId.endsWith('.') || userId.includes('..')) return false;
  return true;
}

function userIdToLoginKey(userId) {
  return `${userId}@${INTERNAL_USER_DOMAIN}`;
}

function extractUserIdFromUser(user) {
  if (!user || typeof user.email !== 'string') return '';
  const suffix = `@${INTERNAL_USER_DOMAIN}`;
  const lower = user.email.toLowerCase();
  return lower.endsWith(suffix) ? lower.slice(0, -suffix.length) : '';
}

function sanitizeDisplayName(raw) {
  return String(raw || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 120);
}

function getSafePhotoUrl(url) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim().slice(0, 512);
  return SAFE_PHOTO_URL_RE.test(trimmed) ? trimmed : '';
}

function getSafeDisplayName(user) {
  if (!user) return '';
  const userId = extractUserIdFromUser(user);
  const raw =
    pendingDisplayName ||
    user.displayName ||
    userId ||
    (user.email && !userId ? user.email.split('@')[0] : 'Account');
  return sanitizeDisplayName(raw) || 'Account';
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

/* ==========================================================================
   Auth UI State
   ========================================================================== */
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

function setAuthMode(nextMode) {
  authMode = nextMode === 'signin' ? 'signin' : 'signup';

  const tabUp = document.getElementById('auth-tab-signup');
  const tabIn = document.getElementById('auth-tab-signin');
  const formUp = document.getElementById('auth-form-signup');
  const formIn = document.getElementById('auth-form-signin');
  const titleEl = document.getElementById('auth-card-title');
  const subEl = document.getElementById('auth-card-subtitle');

  setAuthMessage('', '');

  if (formUp) formUp.classList.toggle('hidden', authMode !== 'signup');
  if (formIn) formIn.classList.toggle('hidden', authMode !== 'signin');

  if (tabUp) {
    tabUp.classList.toggle('active', authMode === 'signup');
    tabUp.setAttribute('aria-selected', authMode === 'signup' ? 'true' : 'false');
  }
  if (tabIn) {
    tabIn.classList.toggle('active', authMode === 'signin');
    tabIn.setAttribute('aria-selected', authMode === 'signin' ? 'true' : 'false');
  }

  if (authMode === 'signup') {
    if (titleEl) titleEl.textContent = 'Create Account';
    if (subEl) subEl.textContent = 'Enter your details to open your workspace instantly.';
  } else {
    if (titleEl) titleEl.textContent = 'Welcome Back';
    if (subEl) subEl.textContent = 'Sign in with your User ID and password, or continue with Google.';
  }
}

/* ==========================================================================
   3D Volumetric Light Motion, Floating Dust Motes & Pendulum Chain Physics
   ========================================================================== */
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
   Topbar User Account UI & Gate Lock/Unlock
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
  const internalUserId = extractUserIdFromUser(user);
  const safePhoto = getSafePhotoUrl(user.photoURL);
  if (nameEl) {
    nameEl.textContent = displayName || internalUserId || 'Account';
    nameEl.title = internalUserId ? `User ID: ${internalUserId}` : (user.email || displayName);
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
    }, 340);
  }
}

function emitAuthChanged() {
  const internalUserId = extractUserIdFromUser(currentUser);
  window.dispatchEvent(
    new CustomEvent('photosheet:auth-changed', {
      detail: {
        ready: authReady,
        user: currentUser
          ? {
              uid: currentUser.uid,
              userId: internalUserId,
              email: internalUserId ? '' : (currentUser.email || ''),
              displayName: getSafeDisplayName(currentUser),
            }
          : null,
      },
    })
  );
}

function unlockWorkspace(user) {
  currentUser = user;
  authReady = true;
  updateTopbarAccount(currentUser);
  setAuthMessage('', '');
  showGate(false, false);
  emitAuthChanged();
}

/* ==========================================================================
   Clean User-Facing Error Messages (No internal service names exposed)
   ========================================================================== */
function formatAuthError(err) {
  const code = (err && err.code) || '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'This User ID is already taken. Choose a different User ID or switch to Sign In.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect User ID or password. Please check and try again.';
    case 'auth/invalid-email':
      return 'User ID can use letters, numbers, dot, _, or - (3–32 chars, no leading/trailing dot).';
    case 'auth/weak-password':
      return 'Please choose a password with at least 6 characters.';
    case 'auth/user-disabled':
      return 'This account has been disabled.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in window closed. Click Continue with Google to try again.';
    case 'auth/popup-blocked':
      return 'Popup was blocked by your browser. Allow popups for this site and try again.';
    case 'auth/account-exists-with-different-credential':
      return 'This account already exists with a different sign-in method.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network connection error. Please check your internet and try again.';
    case 'auth/operation-not-allowed':
      return 'This sign-in option is currently unavailable. Try Continue with Google.';
    case 'auth/unauthorized-domain':
      return 'This site address is not yet allowed for Google sign-in.';
    default:
      return 'Could not complete sign-in. Please try again.';
  }
}

/* ==========================================================================
   Ultra-Fast Auth Actions (Create Account, Sign In, Google Sign-In, Sign Out)
   ========================================================================== */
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
  if (!validateUserId(userId)) {
    setAuthMessage('User ID must be 3–32 characters (letters, numbers, dot, _, -).', 'error');
    if (userEl) userEl.focus();
    return;
  }
  if (password.length < 6) {
    setAuthMessage('Password must be at least 6 characters.', 'error');
    if (pwEl) pwEl.focus();
    return;
  }
  if (password !== confirmPw) {
    setAuthMessage('Password and confirm password do not match.', 'error');
    if (confirmEl) confirmEl.focus();
    return;
  }
  if (!auth) {
    setAuthMessage('Still loading. Please try again in a moment.', 'error');
    return;
  }

  if (!lampOn) setLampState(true, true);
  setAuthMessage('', '');
  if (btn) btn.disabled = true;
  if (label) label.textContent = 'Creating…';

  try {
    pendingDisplayName = displayName;
    const cred = await createUserWithEmailAndPassword(auth, userIdToLoginKey(userId), password);
    if (pwEl) pwEl.value = '';
    if (confirmEl) confirmEl.value = '';
    // Unlock immediately without blocking on profile update network call
    unlockWorkspace(cred.user);
    updateProfile(cred.user, { displayName })
      .then(() => {
        pendingDisplayName = '';
        if (currentUser && currentUser.uid === cred.user.uid) {
          updateTopbarAccount(currentUser);
        }
      })
      .catch(() => {
        pendingDisplayName = '';
      });
  } catch (err) {
    pendingDisplayName = '';
    setAuthMessage(formatAuthError(err), 'error');
  } finally {
    if (btn) btn.disabled = false;
    if (label) label.textContent = 'Create Account';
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

  if (!validateUserId(userId)) {
    setAuthMessage('Please enter a valid User ID.', 'error');
    if (userEl) userEl.focus();
    return;
  }
  if (!password) {
    setAuthMessage('Please enter your password.', 'error');
    if (pwEl) pwEl.focus();
    return;
  }
  if (!auth) {
    setAuthMessage('Still loading. Please try again in a moment.', 'error');
    return;
  }

  if (!lampOn) setLampState(true, true);
  setAuthMessage('', '');
  if (btn) btn.disabled = true;
  if (label) label.textContent = 'Signing in…';

  try {
    pendingDisplayName = '';
    const cred = await signInWithEmailAndPassword(auth, userIdToLoginKey(userId), password);
    if (pwEl) pwEl.value = '';
    unlockWorkspace(cred.user);
  } catch (err) {
    setAuthMessage(formatAuthError(err), 'error');
  } finally {
    if (btn) btn.disabled = false;
    if (label) label.textContent = 'Sign In';
  }
}

async function signInWithGoogle() {
  if (!auth || !googleProvider) {
    setAuthMessage('Still loading. Please try again in a moment.', 'error');
    return null;
  }

  const btn = document.getElementById('google-signin-btn');
  const label = document.getElementById('google-signin-label');

  if (!lampOn) setLampState(true, true);
  setAuthMessage('', '');
  if (btn) btn.disabled = true;
  if (label) label.textContent = 'Opening Google…';

  try {
    pendingDisplayName = '';
    const result = await signInWithPopup(auth, googleProvider);
    unlockWorkspace(result.user);
    return result.user;
  } catch (err) {
    setAuthMessage(formatAuthError(err), 'error');
    return null;
  } finally {
    if (btn) btn.disabled = false;
    if (label) label.textContent = 'Continue with Google';
  }
}

async function signOut() {
  pendingDisplayName = '';
  currentUser = null;
  updateTopbarAccount(null);
  setAuthMode('signup');
  showGate(true, true);
  emitAuthChanged();

  if (auth && auth.currentUser) {
    try {
      await fbSignOut(auth);
    } catch {
      // Already locked locally
    }
  }
}

function bindAuthUi() {
  const tabUp = document.getElementById('auth-tab-signup');
  const tabIn = document.getElementById('auth-tab-signin');
  const formUp = document.getElementById('auth-form-signup');
  const formIn = document.getElementById('auth-form-signin');
  const googleBtn = document.getElementById('google-signin-btn');
  const signOutBtn = document.getElementById('sign-out-btn');

  if (tabUp) tabUp.addEventListener('click', () => setAuthMode('signup'));
  if (tabIn) tabIn.addEventListener('click', () => setAuthMode('signin'));
  if (formUp) formUp.addEventListener('submit', handleSignUpSubmit);
  if (formIn) formIn.addEventListener('submit', handleSignInSubmit);
  if (googleBtn) googleBtn.addEventListener('click', signInWithGoogle);
  if (signOutBtn) signOutBtn.addEventListener('click', signOut);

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

/* ==========================================================================
   Fast Auth Initialization (Zero Database, Zero Storage)
   ========================================================================== */
async function initAuth() {
  try {
    const res = await fetch('./firebase-applet-config.json', { cache: 'force-cache' });
    if (!res.ok) throw new Error('Config unavailable');
    const cfg = await res.json();
    if (!cfg || !cfg.apiKey || !cfg.authDomain || !cfg.projectId) {
      throw new Error('Incomplete config');
    }

    const app = initializeApp({
      apiKey: cfg.apiKey,
      authDomain: cfg.authDomain,
      projectId: cfg.projectId,
      appId: cfg.appId,
      messagingSenderId: cfg.messagingSenderId,
    });

    auth = getAuth(app);
    setPersistence(auth, browserLocalPersistence).catch(() => {});

    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: 'select_account' });

    onAuthStateChanged(auth, (fbUser) => {
      authReady = true;
      if (fbUser) {
        unlockWorkspace(fbUser);
        return;
      }
      currentUser = null;
      updateTopbarAccount(null);
      showGate(true, !lampOn);
      emitAuthChanged();
    });
  } catch {
    authReady = true;
    currentUser = null;
    updateTopbarAccount(null);
    showGate(true, false);
    if (!lampOn) setLampState(true, false);
    setAuthMessage('Could not load sign-in service. Check your internet connection and reload.', 'error');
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
  purgeLegacyStorage();
  initLampInteraction();
  bindAuthUi();
  setAuthMode('signup');
  setLampState(false, false);
  startLampFx();
  initAuth();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
