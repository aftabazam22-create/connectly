# CONNECTLY — Firestore Database Schema & Phase 1–6 Documentation

## Phase 1 & Phase 2 (Active & Secured in `firestore.rules`)

| Collection | Purpose | Read Access | Create | Update | Delete |
|---|---|---|---|---|---|
| `users/{uid}` | Public profile (no PII) | Owner, admin, or verified users if public & active | Owner only, atomic with `/usernames` | Action-based owner updates, atomic follow/post counter updates, or admin moderation | Disabled (use lifecycle status) |
| `users/{uid}/private/info` | PII (email, birthday, private location) & privacy/notification prefs | Owner or verified admin only | Owner only | Owner allowlisted fields only | Disabled |
| `users/{uid}/followers/{followerUid}` | Follower edge list | Verified users | Follower only (atomic with counts) | Disabled | Follower or owner |
| `users/{uid}/following/{targetUid}` | Following edge list | Verified users | Owner only (atomic with counts) | Disabled | Owner |
| `usernames/{username}` | Unique lowercase handle index | Verified single `get` only | Verified owner, atomic with `users/{uid}` | Disabled | Owner during atomic rename |
| `admins/{uid}` | Trusted server/console-managed admin registry | Owner `get` only | Disabled on client | Disabled on client | Disabled on client |
| `accountRequests/{requestId}` | Deletion, data export, support, verification-interest requests | Request owner or verified admin | Verified owner (`status: 'open'`) | Verified admin (`status` only, non-terminal) | Disabled |
| `appConfig/adminInfo` | Public founder/admin profile (AY HEJAJ) | Public `get` (`adminInfo` only) | Verified admin | Verified admin | Disabled |
| `adminAuditLogs/{logId}` | Immutable audit trail of admin actions | Verified admin | Verified admin | Disabled | Disabled |
| `posts/{postId}` | Social feed posts & Reels (`isReel`) | Public posts (verified users), owner, or admin | Verified author (bounded text/media) | Author content/visibility edit, atomic counter increments (`likesCount`, `commentsCount`, `sharesCount`), or admin moderation | Author or verified admin |
| `posts/{postId}/likes/{uid}` | Per-user post like record | Verified users | Owner only (`uid == auth.uid`) | Disabled | Owner only |
| `posts/{postId}/comments/{commentId}` | Threaded comments & replies (`parentId`) | Verified users | Verified author | Author content edit | Author, post owner, or verified admin |
| `savedPosts/{uid}/items/{postId}` | Private bookmarked posts | Owner only | Owner only | Disabled | Owner only |
| `friendRequests/{requestId}` | Deterministic pair (`uidA_uidB`) friend requests | Sender or receiver | Sender only (`status: 'pending'`) | Receiver (`accept`/`decline`) or sender/receiver cancel | Sender or receiver |
| `stories/{storyId}` | 24-hour text/image/video stories | Verified users | Verified author | Author view count or allowed updates | Author or verified admin |
| `stories/{storyId}/viewers/{uid}` | Story viewer tracking | Story author or viewer | Viewer only | Disabled | Disabled |
| `conversations/{conversationId}` | Deterministic 1:1 chat thread metadata | Participants only | Participant only (2 participants) | Participant (`lastMessage*`, `updatedAt`) | Disabled |
| `conversations/{conversationId}/messages/{messageId}` | Direct messages (text & image attachment) | Conversation participants only | Sender participant only | Disabled | Sender only |
| `notifications/{notificationId}` | Real-time activity alerts | Recipient only | Verified actor (`actorUid == auth.uid`, not self) | Recipient (`read` status only) | Recipient only |
| `reports/{reportId}` | Content/user moderation reports | Reporter or verified admin | Verified reporter (`status: 'open'`) | Verified admin | Disabled |
| `appConfig/mediaSettings` | Admin-configurable video/image upload size limits (`maxVideoSizeMB`, `0` = Unlimited) | Verified users (`get`) | Verified admin | Verified admin | Disabled |
| `posts/{postId}/reactions/{uid}` | 7-type reaction records (`like, love, care, haha, wow, sad, angry`) | Verified users | Owner only | Owner only | Owner only |
| `posts/{postId}/pollVotes/{uid}` | Duplicate-proof poll voting records | Owner `get` only | Owner only | Owner only | Disabled |
| `users/{uid}/callSettings/prefs` | Calling privacy preferences (`allowedCallers`, `showOnlineStatus`) | Owner or admin | Owner only | Owner only | Disabled |
| `users/{uid}/callHistory/{entryId}` | Call history entries | Owner only | Trusted backend only | Disabled | Owner only |
| `users/{uid}/blockedUsers/{blockedUid}` | Blocked users list | Owner only | Owner only | Disabled | Owner only |
| `callSessions/{callId}` | 1:1 call signaling metadata | Participants only (`get`) | Trusted backend only | Trusted backend only | Disabled |

## Planned for Phases 4–6 (Not Yet Active in Client)

- **Phase 4 — Groups, Pages & Discovery**: `groups/{groupId}`, `groups/{groupId}/members/{uid}`, `pages/{pageId}`, `pages/{pageId}/admins/{uid}`
- **Phase 5 — Live Calling Provider & Marketplace**: Trusted Cloud Function token minting + LiveKit/Agora/Daily/Twilio WebRTC integration, `marketplaceListings/{listingId}`
- **Phase 6 — Automated Safety Pipelines**: Server-side media inspection (FFprobe audio-stream verification), scheduled signaling cleanup, moderation queues, and rate limiting

## Notes on Firebase Storage, Video Size Limits, Indexes & Backups

- Deploy the updated `storage.rules` in Firebase Storage to allow videos up to **10 GB (10,240 MB)** across common camera formats (`mp4`, `webm`, `mov`, `mkv`, `3gp`, `m4v`, `ogg`, `mpeg`) while preserving original audio tracks bit-for-bit. Firebase Storage natively supports objects up to **5 TB** via resumable uploads; if an admin chooses Unlimited (>10 GB), raise the byte cap in `storage.rules` accordingly.
- Deploy `firestore.indexes.json` via Firebase CLI as your dataset scales beyond initial client-sorted limits.
- Direct messages are protected by Firestore participant rules (in-transit TLS and at-rest encryption), not client-side end-to-end encryption.
- Voice and video calling is **not configured yet**; no fake connected call UI is rendered until a real-time provider and trusted backend token service are connected.
- Firestore backups, PITR (Point-in-Time Recovery), retention windows, and usage quotas depend on your Firebase project billing plan and configuration.


