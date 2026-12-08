# Hoora Technologies Task Tracker — Firestore Security Specification

## 1. Data Invariants
1. All documents belong to `workspaceId == 'hoora-tech'` and use valid alphanumeric/dash/underscore IDs (`isValidId`).
2. Admin privileges are strictly derived from verified email (`md.irshad@hoora.me` or `irshad.hoora@gmail.com`) or a server-trusted `/userLinks/{uid}` doc with `role == 'admin'` (which non-admins can never self-assign).
3. Only Admin can create tasks with `source == 'allotted'` or assign tasks to another team member.
4. Verified Resources can only create tasks assigned to themselves (`assigneeId == myMemberId`) with `source` in `['direct_team', 'self_initiative']`.
5. Resources can only update `status`, `updateNote`, `delayReason`, `improvementNote`, `completedAtMs`, and `updatedAt` on tasks assigned to them (and can update `tatLabel`/`tatDeadlineMs` only on their self-added tasks, never on Admin-allotted tasks).
6. All `email` PII resides exclusively in `/memberContacts/{memberId}`, readable only by Admin or the linked owner.
7. `createdAt` and `updatedAt` must equal `request.time`; `createdAt` and `createdByUid` are immutable on update.

## 2. Dirty Dozen Attack Payloads (All Must Yield PERMISSION_DENIED)
1. Unauthenticated read or write on `/tasks/{id}`.
2. Unverified email (`email_verified == false`) attempting to write `/tasks/{id}` even with Admin email.
3. Resource attempting to self-assign `role: 'admin'` in `/userLinks/{uid}`.
4. Resource attempting to create a task with `source: 'allotted'` for another member.
5. Resource attempting to create a task for another `assigneeId`.
6. Resource attempting to edit `tatDeadlineMs` on an Admin-allotted task.
7. Resource attempting to change `createdByUid` or `createdAt` on update.
8. Non-owner resource attempting to read `/memberContacts/{otherId}` (PII leak).
9. Any client attempting a Shadow Update with an unexpected ghost field (`isVerified: true`).
10. Resource attempting to delete an Admin-allotted task.
11. Resource attempting to inject a >1KB `title` or `id` string (resource poisoning).
12. Unlinked user attempting `list` on `/tasks` without matching `workspaceId == 'hoora-tech'`.
