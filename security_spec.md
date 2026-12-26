# Formattix Security Specification (Activity Log & Zero Document Storage)

## 1. Data Invariants
- No uploaded `.docx` files, generated `.docx` binaries, manuscript text, or citations are ever persisted to Firestore or Storage.
- Every record in `/activity_logs/{logId}` must belong to the authenticated, email-verified user (`userId == request.auth.uid`, `userEmail == request.auth.token.email`).
- `createdAt` must equal Firestore `request.time` (no client-spoofed timestamps).
- `jobType`, `targetStyle`, and `paperMode` must belong to strict enums.
- Only verified admins (bootstrap owner in `firestore.rules` or listed in `/admins/{email}`) can `get`, `list`, or `delete` activity logs.
- All logs are immutable (`allow update: if false;`).
- Every non-admin upload/download operation requires either `/user_approvals/{uid}.status == 'approved'` or an `/allowed_emails/{email}.status == 'approved'` entry (unless explicitly `rejected` in `/user_approvals/{uid}`).
- Users may only create their own initial `pending` record (or `approved` if their email is in `/allowed_emails/{email}`) in `/user_approvals/{uid}` with `requestedAt == updatedAt == request.time`, no `updatedBy` or `note` fields, and read only their own document.
- Only verified admins can `list`, `update` (approve/reject/revoke/note), or `delete` records in `/user_approvals/{uid}`, or manage `/allowed_emails/{email}` and co-admins in `/admins/{email}`.
- Activity log entries other than `user_sign_in` require `isApprovedUser()` (and `admin_approval_change` requires `isAdmin()`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. Unauthenticated write to `/activity_logs/log1` → `PERMISSION_DENIED`.
2. Signed-in user with `email_verified: false` creating log → `PERMISSION_DENIED`.
3. Identity spoofing: `userId` set to another UID → `PERMISSION_DENIED`.
4. Email spoofing: `userEmail` set to `cjoy.socialm@gmail.com` when token email differs → `PERMISSION_DENIED`.
5. Shadow field attack: extra key `documentText` or `isAdmin: true` → `PERMISSION_DENIED` (`hasOnly` check).
6. Timestamp spoofing: `createdAt` set to a past client date → `PERMISSION_DENIED` (`== request.time`).
7. Invalid enum: `jobType: "arbitrary_exec"` → `PERMISSION_DENIED`.
8. Oversized payload: `detail` string > 160 chars → `PERMISSION_DENIED`.
9. ID poisoning: `logId` with >128 chars or special characters → `PERMISSION_DENIED`.
10. Non-admin `list` query on `/activity_logs` → `PERMISSION_DENIED`.
11. Non-admin `get` on another user's log document → `PERMISSION_DENIED`.
12. Any `update` attempt on an existing log entry → `PERMISSION_DENIED`.
13. Unapproved user creating `/user_approvals/{uid}` with `status: "approved"` → `PERMISSION_DENIED`.
14. Non-admin updating `/user_approvals/{uid}` to approve themselves → `PERMISSION_DENIED`.
15. Unapproved user creating `/activity_logs/{logId}` with `jobType: "download_template_docx"` → `PERMISSION_DENIED`.
16. Non-admin creating `/allowed_emails/{email}` or `/admins/{email}` → `PERMISSION_DENIED`.
17. Non-admin logging `jobType: "admin_approval_change"` → `PERMISSION_DENIED`.
