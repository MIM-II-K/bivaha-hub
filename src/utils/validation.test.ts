import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidCustomDomain, isValidSlug, normalizeSlug, sanitizeExternalUrl, validateRsvpDraft } from './validation';

test('normalizeSlug produces valid lowercase hyphenated slugs', () => {
  assert.equal(normalizeSlug('  Aarav & Prisha — Patan 2027! '), 'aarav-prisha-patan-2027');
  assert.equal(isValidSlug('aarav-prisha-patan'), true);
  assert.equal(isValidSlug('ab'), false);
  assert.equal(isValidSlug('Invalid Slug'), false);
});

test('sanitizeExternalUrl blocks javascript: and allows https and local asset images', () => {
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('https://maps.google.com/?q=Patan'), 'https://maps.google.com/?q=Patan');
  assert.equal(sanitizeExternalUrl('/src/assets/images/nepali_hero_couple_1797478756697.jpg'), '/src/assets/images/nepali_hero_couple_1797478756697.jpg');
});

test('isValidCustomDomain validates hostnames accurately', () => {
  assert.equal(isValidCustomDomain(''), true);
  assert.equal(isValidCustomDomain('aaravandprisha.wedding'), true);
  assert.equal(isValidCustomDomain('not a domain'), false);
});

test('validateRsvpDraft catches empty required fields and oversized party count', () => {
  const invalid = validateRsvpDraft({
    guestName: '   ',
    email: 'bad-email',
    phone: '',
    attendance: 'attending',
    guestCount: 15,
    attendingEvents: [],
    mealPreference: '',
    message: '',
  }, 6);

  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.guestName);
  assert.ok(invalid.errors.email);
  assert.ok(invalid.errors.guestCount);

  const valid = validateRsvpDraft({
    guestName: 'Sita Shrestha',
    email: 'sita@example.com',
    phone: '+977 9841000000',
    attendance: 'attending',
    guestCount: 2,
    attendingEvents: ['vivaha'],
    mealPreference: 'Vegetarian',
    message: 'Warmest blessings!',
  }, 6);

  assert.equal(valid.valid, true);
});
