# Canopy K–5 Security Specification

## 1. Data Invariants
1. **Strict Educator Ownership & PII Isolation**:
   - `/users/{userId}` holds PII (`email`, `displayName`, `photoUrl`). Only the authenticated user with `request.auth.uid == userId` may `get`, `create`, or `update` their own profile. Blanket `list` on `/users` is forbidden.
   - `role` on `/users/{userId}` is locked to `'teacher'` at creation and immutable thereafter (prevents privilege escalation).
2. **Verified Email Requirement**:
   - Every write (`create`, `update`, `delete`) requires `request.auth != null` and `request.auth.token.email_verified == true`.
3. **Master Gate Relational Integrity**:
   - An `AcademicDataset` at `/users/{userId}/datasets/{datasetId}` must have `ownerUid == userId == request.auth.uid` and `datasetId == datasetId`.
   - A `StudentRecordDoc` at `/users/{userId}/datasets/{datasetId}/students/{studentDocId}` cannot be created without its parent `/users/{userId}/datasets/{datasetId}` existing (or atomically created in the same batch via `getAfter()`) with `ownerUid == request.auth.uid` and `status == 'active'`.
   - Updates/deletes on `StudentRecordDoc` verify the live parent dataset via `get()` belongs to `request.auth.uid` and is not `'archived'`.
4. **Immutable Ownership & Temporal Integrity**:
   - `createdAt`, `ownerUid`, `uid`, `datasetId`, and `studentDocId` are immutable once created.
   - `createdAt` must equal `request.time` on `create`; `updatedAt` must equal `request.time` on both `create` and `update`.
5. **Terminal State Locking**:
   - Once an `AcademicDataset` transitions to `status == 'archived'`, no further updates are permitted (only `delete` by the owner).
6. **Bounded Arrays & String Lengths**:
   - All document IDs (`userId`, `datasetId`, `studentDocId`) must match `^[a-zA-Z0-9_\-]+$` and `.size() <= 128`.
   - All string fields enforce explicit min/max `.size()` bounds.
   - `records` on `StudentRecordDoc` is strictly bounded to `1 <= records.size() <= 12` and validates `records[0] is map` plus key/type invariants on `records[0]`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing (Profile Hijack)**: Creating `/users/victim_uid` while signed in as `attacker_uid` (`uid: "victim_uid"`). -> `PERMISSION_DENIED`.
2. **Self-Assigned Privilege Escalation**: Creating `/users/attacker_uid` with `role: "admin"` instead of `"teacher"`. -> `PERMISSION_DENIED`.
3. **Unverified Email Bypass**: Attempting to create an `AcademicDataset` when `request.auth.token.email_verified == false`. -> `PERMISSION_DENIED`.
4. **Shadow / Ghost Field Injection**: Creating an `AcademicDataset` with an extra unlisted key `isVerified: true` or `adminOverride: true`. -> `PERMISSION_DENIED`.
5. **Orphaned Subcollection Write**: Creating `/users/uid/datasets/missing_ds/students/stu_1` when parent dataset `missing_ds` does not exist. -> `PERMISSION_DENIED`.
6. **Cross-Tenant Dataset Spoofing**: Creating `/users/attacker_uid/datasets/ds_1/students/stu_1` with `ownerUid: "victim_uid"`. -> `PERMISSION_DENIED`.
7. **ID Poisoning (1MB / Invalid Path ID)**: Attempting to write to `/users/uid/datasets/ds..$bad!` or a 300-character document ID. -> `PERMISSION_DENIED`.
8. **Denial-of-Wallet String Exhaustion**: Setting `title` on `AcademicDataset` or `name` on `StudentRecordDoc` to a 5,000-character string. -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Creating or updating a dataset with a backdated `createdAt` or `updatedAt` timestamp instead of `request.time`. -> `PERMISSION_DENIED`.
10. **Immutable Field Mutation**: Updating `AcademicDataset` to change `ownerUid` or `createdAt`, or updating `UserProfile` to mutate `role`. -> `PERMISSION_DENIED`.
11. **Terminal State Bypass**: Updating an `AcademicDataset` whose existing `status` is `'archived'` to change `title` or revert `status` to `'active'`. -> `PERMISSION_DENIED`.
12. **Unbounded / Malformed Array Injection**: Writing `StudentRecordDoc` with `records: []` (empty), `records` length > 12, or `records: ["not-a-map"]`. -> `PERMISSION_DENIED`.
