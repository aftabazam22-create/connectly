# CONNECTLY Phase 1 Security Specification

## 1. Data Invariants

1. **Identity Binding**: A `users/{uid}` or `users/{uid}/private/info` document may only be created by the authenticated, email-verified user whose `request.auth.uid == uid`.
2. **PII Isolation**: Email addresses, birthdays, private locations, and notification/privacy preferences live exclusively in `/users/{uid}/private/info`, readable and writable only by `uid` or a verified admin.
3. **Zero Self-Assigned Privilege**: Clients cannot set `role` to `'admin'` or `'moderator'`, cannot set `isVerified: true`, and cannot alter `followersCount`, `followingCount`, or `postsCount`.
4. **Atomic Username Uniqueness**: Creating a `users/{uid}` profile requires a matching `/usernames/{username}` reservation written in the same atomic batch/transaction (`existsAfter` + `getAfter`), and creating `/usernames/{username}` requires matching `users/{uid}.username`.
5. **Verified Admin Governance**: Only verified admins (`request.auth.token.email_verified == true` matching bootstrap admin email or `/admins/{uid}`) may update `/appConfig/adminInfo`, review `/accountRequests/{requestId}`, or append/read `/adminAuditLogs/{logId}`.
6. **Immutable Audit Trail**: `/adminAuditLogs/{logId}` entries cannot be updated or deleted once created.
7. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` on creation, and `updatedAt` must equal `request.time` on updates; `createdAt` is immutable after creation.
8. **Size & Type Boundaries**: Every string and array enforces explicit `.size()` constraints mirrored verbatim from `firebase-blueprint.json`.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Target Path | Attack | Expected Result |
|---|-------------|--------|-----------------|
| 1 | `/users/victim` | Cross-user profile creation with `uid: "attacker"` | `PERMISSION_DENIED` |
| 2 | `/users/attacker` | Self-assigned privilege (`role: "admin"`, `isVerified: true`) | `PERMISSION_DENIED` |
| 3 | `/users/attacker` | Shadow field injection (`shadowFlag: true`) | `PERMISSION_DENIED` |
| 4 | `/users/attacker` | Unverified email write (`email_verified: false`) | `PERMISSION_DENIED` |
| 5 | `/users/attacker` | Counter tampering (`followersCount: 999999`) | `PERMISSION_DENIED` |
| 6 | `/users/attacker` | Client-forged `createdAt` timestamp | `PERMISSION_DENIED` |
| 7 | `/users/victim/private/info` | Non-owner read of private PII document | `PERMISSION_DENIED` |
| 8 | `/usernames/taken_handle` | Overwriting or claiming username without matching atomic user doc | `PERMISSION_DENIED` |
| 9 | `/appConfig/adminInfo` | Non-admin attempt to overwrite AY HEJAJ founder info | `PERMISSION_DENIED` |
| 10 | `/appConfig/adminInfo` | Spoofed email (`email == admin`, `email_verified: false`) | `PERMISSION_DENIED` |
| 11 | `/users/attacker` | Oversized ID or bio (`bio.size() > 300`, `username` with uppercase/spaces) | `PERMISSION_DENIED` |
| 12 | `/adminAuditLogs/log1` | Attempt to update or delete an immutable audit record | `PERMISSION_DENIED` |

## 3. Master Source of Truth & Relationship Map

- `users/{uid}` is the canonical public identity anchor keyed by Firebase Auth UID.
- `users/{uid}/private/info` inherits ownership strictly from its parent `{uid}` path wildcard.
- `usernames/{username}` locks uniqueness 1:1 with `users/{uid}.username`.
- `accountRequests/{requestId}` binds `userId` to the submitting verified user.
- `appConfig/adminInfo` is publicly readable and writable only by verified admins.
- `adminAuditLogs/{logId}` records administrative mutations and is strictly admin-scoped and append-only.
