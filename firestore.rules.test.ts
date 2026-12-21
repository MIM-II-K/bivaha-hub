import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesText = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');

test('firestore.rules enforces global default deny and all blueprint collections', () => {
  assert.match(rulesText, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
  assert.match(rulesText, /match \/admins\/\{uid\} \{\s*allow read, write: if false;\s*\}/);
  assert.match(rulesText, /match \/siteSettings\/\{settingId\}/);
  assert.match(rulesText, /match \/invitations\/\{invitationId\}/);
  assert.match(rulesText, /match \/events\/\{eventId\}/);
  assert.match(rulesText, /match \/gallery\/\{itemId\}/);
  assert.match(rulesText, /match \/guestUploads\/\{uploadId\}/);
  assert.match(rulesText, /match \/rsvps\/\{rsvpId\}/);
});

test('firestore.rules locks admin access strictly to verified maeyrung@gmail.com and isolates RSVP PII', () => {
  assert.match(
    rulesText,
    /function isAdmin\(\) \{\s*return isVerifiedUser\(\) && request\.auth\.token\.email == 'maeyrung@gmail\.com';\s*\}/,
  );
  assert.doesNotMatch(rulesText, /exists\(\/databases\/\$\(database\)\/documents\/admins\//);
  assert.match(rulesText, /allow get: if isValidId\(invitationId\) && isValidId\(rsvpId\) && isAdmin\(\);/);
  assert.match(rulesText, /allow list: if isValidId\(invitationId\) && isAdmin\(\);/);
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesText, /isValidPlatformSettings\(incoming\(\), settingId\)/);
  assert.match(rulesText, /isValidGuestUpload\(incoming\(\), invitationId\)/);
});
