/**
 * SpeakMate AI — Security Rules TDD Specification (Dirty Dozen Adversarial Suite)
 * Verifies identity integrity, non-self-upgrade planTier lock, timestamp enforcement, and RBAC.
 */

export const dirtyDozenCases = [
  { name: 'Self-upgrade planTier=PREMIUM on create', path: 'users/userA', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Self-upgrade planTier=PREMIUM on update', path: 'users/userA', op: 'update', expected: 'PERMISSION_DENIED' },
  { name: 'Ghost field injection isAdmin=true', path: 'users/userA', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-tenant profile write', path: 'users/userB', op: 'update', expected: 'PERMISSION_DENIED' },
  { name: 'Backdated client timestamp injection', path: 'users/userA', op: 'update', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified admin email spoofing', path: 'lessons/l1', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Learner writing curriculum lesson', path: 'lessons/l1', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Learner deleting vocabulary entry', path: 'vocabulary/v1', op: 'delete', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized favoriteWords array (>100)', path: 'users/userA', op: 'update', expected: 'PERMISSION_DENIED' },
  { name: 'Invalid ID path traversal', path: 'users/../evil', op: 'get', expected: 'PERMISSION_DENIED' },
  { name: 'Forging APPROVED subscription request', path: 'subscription_requests/r1', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Self-unban / writing quiz while BANNED', path: 'users/userA', op: 'update', expected: 'PERMISSION_DENIED' },
  { name: 'Non-primary admin escalation via admins collection', path: 'admins/userA', op: 'create', expected: 'PERMISSION_DENIED' },
];
