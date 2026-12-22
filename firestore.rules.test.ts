/**
 * CONNECTLY Phase 1 — Security Rules Test Spec ("Dirty Dozen" Matrix)
 *
 * Run against the Firebase Emulator Suite once installed:
 *   npm i -D @firebase/rules-unit-testing vitest
 *   firebase emulators:exec --only firestore "npx vitest run firestore.rules.test.ts"
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Cross-user profile creation spoofing UID',
    operation: 'create',
    path: 'users/victim_uid',
    auth: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    payload: { uid: 'attacker_uid', displayName: 'Fake', username: 'fake_user' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Self-assigned admin role and verified badge on signup',
    operation: 'create',
    path: 'users/attacker_uid',
    auth: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    payload: { uid: 'attacker_uid', role: 'admin', isVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow field injection in user profile',
    operation: 'update',
    path: 'users/attacker_uid',
    auth: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    payload: { displayName: 'Legit', shadowFlag: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Unverified email attempting profile creation',
    operation: 'create',
    path: 'users/unverified_uid',
    auth: { uid: 'unverified_uid', email: 'user@example.com', email_verified: false },
    payload: { uid: 'unverified_uid', displayName: 'Unverified' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Client tampering with follower counter',
    operation: 'update',
    path: 'users/attacker_uid',
    auth: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    payload: { followersCount: 999999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Forged client timestamp on create',
    operation: 'create',
    path: 'accountRequests/req_1',
    auth: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    payload: { userId: 'attacker_uid', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Non-owner reading private PII info doc',
    operation: 'get',
    path: 'users/victim_uid/private/info',
    auth: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Claiming username without matching atomic user profile',
    operation: 'create',
    path: 'usernames/stolen_handle',
    auth: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    payload: { uid: 'attacker_uid', username: 'stolen_handle' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Non-admin modifying founder adminInfo document',
    operation: 'update',
    path: 'appConfig/adminInfo',
    auth: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    payload: { fullName: 'Hijacked' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Email spoofing attack with email_verified=false matching admin email',
    operation: 'update',
    path: 'appConfig/adminInfo',
    auth: { uid: 'spoof_uid', email: 'aftab.azam22@gmail.com', email_verified: false },
    payload: { fullName: 'Spoofed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Invalid username format or oversized bio payload',
    operation: 'update',
    path: 'users/attacker_uid',
    auth: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    payload: { username: 'BAD USER!!', bio: 'x'.repeat(500) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Attempting to delete immutable admin audit log',
    operation: 'delete',
    path: 'adminAuditLogs/log_1',
    auth: { uid: 'admin_uid', email: 'aftab.azam22@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
