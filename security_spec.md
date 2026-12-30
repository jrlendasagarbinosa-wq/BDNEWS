# Security Specification — বাংলাদেশের ক্রাইম ম্যাপ (Bangladesh Crime Map)

## Data Invariants
1. Every document in `citizen_reports/{reportId}` must have `id == reportId`, `authorId == request.auth.uid`, `origin == 'citizen'`, `status == 'submitted'` on creation, and `createdAt == request.time`, `updatedAt == request.time`.
2. Zero PII (no email, phone, address, or full legal name) is permitted inside `citizen_reports`. Only `authorId` (Firebase UID) is stored for ownership validation.
3. All coordinates must stay within Bangladesh geographic bounds (`20.0 <= lat <= 27.0`, `87.0 <= lng <= 93.0`).
4. Optional `sourceUrl` must be a valid `http://` or `https://` string up to 500 chars.
5. `citizen_reports` list access requires either `resource.data.isPublic == true`, `resource.data.authorId == request.auth.uid`, or verified admin access.
6. `users/{userId}/saved_incidents/{incidentId}` is strictly private to `request.auth.uid == userId`.
7. `admins/{userId}` is read-only to the matching UID and never writable from client SDKs.

## Dirty Dozen Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Identity Spoofing (Create)**: Authenticated user A creates `citizen_reports/rep-1` with `authorId: "userB"`.
2. **Unverified Admin Email Spoof**: Caller sets token `email: "jrlendasagarbinosa@gmail.com"` with `email_verified: false` attempting to moderate a report.
3. **Shadow Field Injection**: Create payload adds extra field `"isVerified": true` or `"role": "admin"`.
4. **Origin Escalation**: Citizen report creation passes `origin: "curated"` or `origin: "crawled"`.
5. **Status Shortcutting**: Citizen report creation passes `status: "verified"`.
6. **Client Timestamp Tampering**: Create payload passes hardcoded past timestamp `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
7. **ID Poisoning**: Creating `citizen_reports/../../admins/abc` or a 200-character document ID.
8. **Out-of-Bounds / Type Poisoning**: Updating `severity: "high"` or `severity: 99`, or `summary` length > 140, or `lat: 55.0`.
9. **Terminal State Violation**: Owner attempts to modify a report whose existing `status` is `'archived'`.
10. **Cross-User Deletion**: User B attempts to delete `citizen_reports/rep-owned-by-A`.
11. **Private Bookmark Snooping**: User B attempts `get` or `list` on `users/userA/saved_incidents`.
12. **Self-Admin Escalation**: Authenticated user writes `{ enabled: true }` to `admins/{ownUid}`.
