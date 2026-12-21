import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesText = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');

test('firestore.rules enforces global default deny and all blueprint collections', () => {
  assert.match(rulesText, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
  assert.match(rulesText, /match \/admins\/\{uid\}/);
  assert.match(rulesText, /match \/siteSettings\/\{settingId\}/);
  assert.match(rulesText, /match \/invitations\/\{invitationId\}/);
  assert.match(rulesText, /match \/events\/\{eventId\}/);
  assert.match(rulesText, /match \/gallery\/\{itemId\}/);
  assert.match(rulesText, /match \/guestUploads\/\{uploadId\}/);
  assert.match(rulesText, /match \/rsvps\/\{rsvpId\}/);
});

test('firestore.rules enforces PII isolation on rsvps and email_verified on admin/owner writes', () => {
  assert.match(rulesText, /allow get: if isValidId\(invitationId\) && isValidId\(rsvpId\) && isParentOwnerOrAdmin\(invitationId\)/);
  assert.match(rulesText, /allow list: if isValidId\(invitationId\) && isParentOwnerOrAdmin\(invitationId\)/);
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesText, /isValidPlatformSettings\(incoming\(\), settingId\)/);
  assert.match(rulesText, /isValidGuestUpload\(incoming\(\), invitationId\)/);
  assert.match(rulesText, /isValidAdminUser\(incoming\(\), uid\)/);
});
