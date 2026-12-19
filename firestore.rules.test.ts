/**
 * PhotoSheet Pro — Firestore Rules Security Test Spec
 * Documents the 12 adversarial payloads tested against firestore.rules.
 */
export interface DirtyPayloadCase {
  name: string;
  op: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid?: string; email?: string; email_verified?: boolean } | null;
  data?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
}

export const DIRTY_DOZEN_CASES: DirtyPayloadCase[] = [
  { name: 'Cross-user profile read', op: 'get', path: 'users/bob', auth: { uid: 'alice', email: 'alice@gmail.com', email_verified: true }, expected: 'PERMISSION_DENIED' },
  { name: 'Collection list dump', op: 'list', path: 'users', auth: { uid: 'alice', email: 'alice@gmail.com', email_verified: true }, expected: 'PERMISSION_DENIED' },
  { name: 'Unauthenticated create', op: 'create', path: 'users/alice', auth: null, data: { uid: 'alice', email: 'alice@gmail.com', displayName: 'Alice' }, expected: 'PERMISSION_DENIED' },
  { name: 'Unverified email create', op: 'create', path: 'users/alice', auth: { uid: 'alice', email: 'alice@gmail.com', email_verified: false }, expected: 'PERMISSION_DENIED' },
  { name: 'UID spoofing', op: 'create', path: 'users/alice', auth: { uid: 'alice', email: 'alice@gmail.com', email_verified: true }, data: { uid: 'bob', email: 'alice@gmail.com', displayName: 'Alice' }, expected: 'PERMISSION_DENIED' },
  { name: 'Email spoofing', op: 'create', path: 'users/alice', auth: { uid: 'alice', email: 'alice@gmail.com', email_verified: true }, data: { uid: 'alice', email: 'admin@example.com', displayName: 'Alice' }, expected: 'PERMISSION_DENIED' },
  { name: 'Shadow admin field', op: 'create', path: 'users/alice', auth: { uid: 'alice', email: 'alice@gmail.com', email_verified: true }, data: { uid: 'alice', email: 'alice@gmail.com', displayName: 'Alice', isAdmin: true }, expected: 'PERMISSION_DENIED' },
  { name: 'Invalid document ID', op: 'create', path: 'users/bad id!', auth: { uid: 'bad id!', email: 'alice@gmail.com', email_verified: true }, expected: 'PERMISSION_DENIED' },
  { name: 'Oversized displayName', op: 'create', path: 'users/alice', auth: { uid: 'alice', email: 'alice@gmail.com', email_verified: true }, data: { uid: 'alice', email: 'alice@gmail.com', displayName: 'A'.repeat(121) }, expected: 'PERMISSION_DENIED' },
  { name: 'JavaScript photoURL', op: 'create', path: 'users/alice', auth: { uid: 'alice', email: 'alice@gmail.com', email_verified: true }, data: { uid: 'alice', email: 'alice@gmail.com', displayName: 'Alice', photoURL: 'javascript:alert(1)' }, expected: 'PERMISSION_DENIED' },
  { name: 'Forged client timestamp', op: 'create', path: 'users/alice', auth: { uid: 'alice', email: 'alice@gmail.com', email_verified: true }, data: { uid: 'alice', email: 'alice@gmail.com', displayName: 'Alice', createdAt: '2020-01-01T00:00:00Z', lastLoginAt: '2020-01-01T00:00:00Z' }, expected: 'PERMISSION_DENIED' },
  { name: 'Tamper immutable uid', op: 'update', path: 'users/alice', auth: { uid: 'alice', email: 'alice@gmail.com', email_verified: true }, data: { uid: 'mallory' }, expected: 'PERMISSION_DENIED' },
];
