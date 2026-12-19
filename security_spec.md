# Security Specification — PhotoSheet Pro Firestore Rules

## Data Invariants
1. **Default Deny**: Any path not explicitly matched under `/databases/{database}/documents` is denied for all reads and writes.
2. **Owner-Only PII Isolation**: A user's `/users/{userId}` document (which contains `email`) may only be read (`get`), created, updated, or deleted by the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`). Collection listing (`allow list`) is explicitly denied to prevent enumeration.
3. **Identity & Immutability**: `uid` must equal `request.auth.uid` and `userId`. `email` must match `request.auth.token.email`. Both `uid` and `createdAt` are immutable after creation.
4. **Strict Schema & Bounds**: Incoming writes must contain only blueprint keys (`uid`, `email`, `displayName`, `photoURL`, `createdAt`, `lastLoginAt`), enforce string `.size()` limits, validate `photoURL` uses `https://` when non-empty, and validate `createdAt`/`lastLoginAt` against `request.time`.

## The Dirty Dozen Adversarial Payloads
1. **Cross-user read**: Signed-in user `alice` tries `get /users/bob` → DENIED.
2. **Collection dump**: Signed-in user tries `list /users` → DENIED.
3. **Unauthenticated write**: Anonymous caller tries `set /users/alice` → DENIED.
4. **Unverified email write**: User with `email_verified: false` tries `set /users/alice` → DENIED.
5. **UID spoofing**: User `alice` writes `uid: "bob"` under `/users/alice` → DENIED.
6. **Email spoofing**: User `alice@gmail.com` writes `email: "admin@example.com"` → DENIED.
7. **Shadow/ghost field injection**: Write includes `isAdmin: true` or `role: "admin"` → DENIED by `hasOnly`.
8. **Invalid ID poisoning**: Document ID contains spaces or exceeds 128 chars → DENIED by `isValidId`.
9. **Oversized displayName**: `displayName` exceeds 120 chars → DENIED by `.size() <= 120`.
10. **Unsafe photoURL scheme**: `photoURL` set to `javascript:alert(1)` or `http://...` → DENIED by `https://` regex.
11. **Client-forged timestamp**: `createdAt` or `lastLoginAt` does not equal `request.time` → DENIED.
12. **Immutable field tampering**: Update changes `uid` or `createdAt` → DENIED by `affectedKeys().hasOnly(...)` and equality guard.
