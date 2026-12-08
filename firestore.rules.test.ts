/**
 * Security Rule Verification Matrix for Hoora Technologies Task Tracker
 * Matches the 12 "Dirty Dozen" attack payloads in security_spec.md.
 */
export const DIRTY_DOZEN_TESTS = [
  { id: 1, name: 'Unauthenticated read/write on /tasks', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified email_verified=false write on /tasks', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Resource self-assigning role: admin in /userLinks', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Resource creating task with source: allotted', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Resource creating task assigned to another member', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Resource modifying tatDeadlineMs on Admin-allotted task', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Resource mutating createdByUid or createdAt on update', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Non-owner reading another member PII in /memberContacts', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Shadow update injecting ghost field isVerified: true', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Resource deleting an Admin-allotted task', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Resource injecting >200 char title or >128 char ID', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Unlinked user listing /tasks without membership', expected: 'PERMISSION_DENIED' },
];
