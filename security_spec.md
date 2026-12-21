# Formattix Security Specification (Activity Log & Zero Document Storage)

## 1. Data Invariants
- No uploaded `.docx` files, generated `.docx` binaries, manuscript text, or citations are ever persisted to Firestore or Storage.
- Every record in `/activity_logs/{logId}` must belong to the authenticated, email-verified user (`userId == request.auth.uid`, `userEmail == request.auth.token.email`).
- `createdAt` must equal Firestore `request.time` (no client-spoofed timestamps).
- `jobType`, `targetStyle`, and `paperMode` must belong to strict enums.
- Only verified admin `cjoy.socialm@gmail.com` (`request.auth.token.email_verified == true`) can `get`, `list`, or `delete` activity logs.
- All logs are immutable (`allow update: if false;`).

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
