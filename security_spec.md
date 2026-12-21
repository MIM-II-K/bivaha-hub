# Security Specification & Threat Model

## 1. Data Invariants
1. **Published-Only Public Visibility**: Unauthenticated visitors may `get` or `list` invitations ONLY when `status == 'published'`. Draft and archived invitations are readable exclusively by their `ownerId` or a verified admin.
2. **PII Isolation on RSVPs**: `/invitations/{invitationId}/rsvps/{rsvpId}` stores guest names, emails, phones, and messages. Public visitors may ONLY `create` a validated RSVP when the parent invitation exists, `status == 'published'`, and `rsvpEnabled == true`. Public `get`, `list`, `update`, and `delete` are strictly denied.
3. **Master Gate on Subcollections**: `/events` and `/gallery` inherit visibility and write authority from their parent `/invitations/{invitationId}` document via `get()`.
4. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` cannot be modified after creation. Server time (`request.time`) is strictly enforced on `createdAt` and `updatedAt`.
5. **Verified Admin & Role Escalation Guard**: Only `maeyrung@gmail.com` (with `email_verified == true`) or existing `/admins/{uid}` documents qualify as `isAdmin()`. Users cannot self-register as admin.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Draft Read**: Anonymous user attempts `get(/invitations/draft-1)` where `status == 'draft'`.
2. **Unauthenticated RSVP List Scrape**: Anonymous user attempts `list(/invitations/pub-1/rsvps)` to harvest guest emails/phones.
3. **Unauthenticated RSVP Read**: Anonymous user attempts `get(/invitations/pub-1/rsvps/rsvp-1)`.
4. **RSVP on Draft Invitation**: Anonymous user attempts `create` on `/invitations/draft-1/rsvps/rsvp-99` where parent `status != 'published'`.
5. **RSVP When Disabled**: Anonymous user attempts `create` on `/invitations/pub-closed/rsvps/rsvp-99` where parent `rsvpEnabled == false`.
6. **RSVP Shadow Field Injection**: Anonymous user sends `isAdmin: true` or `verified: true` in an RSVP create payload.
7. **RSVP Oversized String / DoW**: Anonymous user sends a 50KB `guestName` or 100-item `attendingEvents` array.
8. **Forged RSVP Timestamp**: Anonymous user sends a backdated `createdAt` instead of `request.time`.
9. **Invitation Owner Spoofing**: Authenticated non-admin user creates `/invitations/inv-x` with `ownerId: "victim-uid"`.
10. **Non-Owner Invitation Update**: Authenticated user B attempts `update` on `/invitations/inv-a` owned by user A.
11. **Self-Assigned Admin Escalation**: Non-admin user attempts `create` on `/admins/{theirUid}` with `role: "admin"`.
12. **Path Variable Poisoning**: Attacker attempts write to `/invitations/invalid slug with spaces/rsvps/1` violating `isValidId()`.
