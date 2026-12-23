import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCoupleEditUrl,
  isAuthorizedCoupleEmail,
  isValidEmail,
  normalizeEmail,
  sanitizeCoupleEmails,
  shouldShowCoupleModePrompt,
} from './coupleAccess';

describe('coupleAccess helpers', () => {
  it('normalizes and validates email addresses accurately', () => {
    assert.equal(normalizeEmail('  Aarav@Example.COM '), 'aarav@example.com');
    assert.equal(isValidEmail('aarav@example.com'), true);
    assert.equal(isValidEmail('not-an-email'), false);
    assert.equal(isValidEmail(''), false);
  });

  it('deduplicates, normalizes, filters invalid emails, and caps at 10', () => {
    const raw = [
      'Aarav@gmail.com',
      ' aarav@gmail.com ',
      'invalid',
      'prisha@gmail.com',
      ...Array.from({ length: 12 }, (_, i) => `guest${i}@example.com`),
    ];
    const clean = sanitizeCoupleEmails(raw);
    assert.equal(clean.length, 10);
    assert.equal(clean[0], 'aarav@gmail.com');
    assert.equal(clean[1], 'prisha@gmail.com');
    assert.equal(clean.includes('invalid'), false);
  });

  it('grants access only to verified admin or enabled authorized couple emails', () => {
    const allowed = ['aarav@gmail.com', 'prisha@gmail.com'];
    assert.equal(
      isAuthorizedCoupleEmail('aarav@gmail.com', true, allowed, 'maeyrung@gmail.com', true),
      true,
    );
    assert.equal(
      isAuthorizedCoupleEmail('PRISHA@gmail.com', true, allowed, 'maeyrung@gmail.com', true),
      true,
    );
    assert.equal(
      isAuthorizedCoupleEmail('aarav@gmail.com', false, allowed, 'maeyrung@gmail.com', true),
      false,
    );
    assert.equal(
      isAuthorizedCoupleEmail('aarav@gmail.com', true, allowed, 'maeyrung@gmail.com', false),
      false,
    );
    assert.equal(
      isAuthorizedCoupleEmail('maeyrung@gmail.com', true, allowed, 'maeyrung@gmail.com', false),
      true,
    );
    assert.equal(
      isAuthorizedCoupleEmail('guest@gmail.com', true, allowed, 'maeyrung@gmail.com', true),
      false,
    );
  });

  it('builds private couple edit URLs cleanly and detects ?couple=1 mode', () => {
    assert.equal(
      buildCoupleEditUrl('https://example.com/aarav-prisha-patan'),
      'https://example.com/aarav-prisha-patan?couple=1',
    );
    assert.equal(
      buildCoupleEditUrl('https://example.com/aarav-prisha-patan?lang=ne#top'),
      'https://example.com/aarav-prisha-patan?lang=ne&couple=1#top',
    );
    assert.equal(shouldShowCoupleModePrompt('?couple=1'), true);
    assert.equal(shouldShowCoupleModePrompt('?guest=Shrestha&invite=abc'), false);
  });
});
