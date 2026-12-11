# Security Specification & Payload-First TDD (`security_spec.md`)

## 1. Data Invariants
1. **Default Deny**: All unmatched Firestore paths are denied by default (`match /{document=**} { allow read, write: if false; }`).
2. **Verified Identity**: Write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Admin Bootstrap & RBAC Isolation**: Only verified admin (`rdiswk3@gmail.com` or `/admins/{uid}`) holds administrative privilege. Self-registration in `/users/{userId}` strictly locks `role == 'Customer'` and prevents privilege escalation.
4. **PII Isolation**: User email, phone, and address are isolated in `/users/{userId}/private/{infoId}`, `/customers/{customerId}`, `/quotations/{quotationId}`, and `/projects/{projectId}`, readable only by `ownerUid == request.auth.uid` or `isAdmin()`.
5. **Relational & Atomic Integrity**: Quotations reference an existing `/customers/{customerId}` (`exists(...)` or `existsAfter(...)` for atomic batch creation). Subcollection `/projects/{projectId}/dailyReports/{reportId}` uses the Master Gate `get()` on `/projects/{projectId}`.
6. **Immutability & Terminal Locking**: `createdAt`, `ownerUid`, `id`, and `projectId` are immutable on update. Server timestamps (`request.time`) are strictly enforced. Approved/Rejected quotations and Completed projects are locked against non-admin updates.
7. **ID & Size Hardening**: Every document ID path variable is validated with `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `1..128` chars) and every string has explicit `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Write**: Creating `/quotations/QT-999` with `auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: Admin email `rdiswk3@gmail.com` with `email_verified: false` attempting admin write -> `PERMISSION_DENIED`.
3. **Privilege Escalation on Signup**: Creating `/users/u123` with `role: "Owner"` as a regular customer -> `PERMISSION_DENIED`.
4. **Shadow / Ghost Field Injection**: Creating `/quotations/QT-101` with extra undocumented field `isVerified: true` -> `PERMISSION_DENIED`.
5. **Identity Spoofing**: User A creating `/customers/CUST-1` with `ownerUid: "user_B"` -> `PERMISSION_DENIED`.
6. **Cross-Tenant PII Read**: User A reading User B's `/users/user_B/private/info` -> `PERMISSION_DENIED`.
7. **Blanket List Scraping**: Listing `/quotations` without `where('ownerUid', '==', uid)` as a non-admin -> `PERMISSION_DENIED`.
8. **ID Poisoning**: Creating `/projects/invalid$id*123` or >128 char ID -> `PERMISSION_DENIED`.
9. **Resource Exhaustion (1MB String)**: Creating `/quotations/QT-102` with `requirements` > 1000 chars -> `PERMISSION_DENIED`.
10. **Client Timestamp Forgery**: Creating `/customers/CUST-2` with backdated `createdAt` (`!= request.time`) -> `PERMISSION_DENIED`.
11. **Terminal State Tampering**: Non-admin updating `area` or `status` on an already `Approved` quotation -> `PERMISSION_DENIED`.
12. **Orphaned Subcollection Report**: Creating `/projects/NON_EXISTENT/dailyReports/REP-1` where parent project does not exist -> `PERMISSION_DENIED`.
