import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAbsoluteInvitationUrl,
  buildInvitationJsonLd,
  buildInvitationPath,
  extractSlugFromPathname,
  getCustomSlugValidationError,
  isReservedSlug,
  isSlugConflicting,
  isValidCustomSlug,
  mergeAliasOnSlugChange,
  resolveSeoDescription,
  resolveSeoTitle,
  suggestManualSlugs,
} from './urlPaths.ts';
import type { Invitation } from '../types/invitation.ts';

function makeMockInvitation(overrides: Partial<Invitation> = {}): Invitation {
  return {
    id: 'inv-1',
    slug: 'aarav-prisha-patan',
    themeId: 'contemporary-nepali',
    status: 'published',
    ownerId: 'owner-1',
    primaryLanguage: 'bilingual',
    eventDateIso: '2027-02-18T11:00:00+05:45',
    timezone: 'Asia/Kathmandu',
    couple: {
      partner1: { en: 'Aarav Shrestha', ne: 'आरव' },
      partner2: { en: 'Prisha Maharjan', ne: 'प्रिशा' },
      parentsNote: { en: '', ne: '' },
    },
    hero: {
      introEnabled: true,
      introTitle: { en: '', ne: '' },
      headline: { en: 'We are getting married', ne: '' },
      invitationWording: { en: 'Join us in Patan to celebrate our union.', ne: '' },
      dateDisplay: { en: '18 February 2027', ne: '' },
      heroImageUrl: 'https://example.com/hero.jpg',
      secondaryImageUrl: '',
    },
    story: { enabled: false, title: { en: '', ne: '' }, chapters: [] },
    venue: {
      name: { en: 'Swotha Heritage Courtyard', ne: '' },
      address: { en: 'Patan Durbar Square, Lalitpur', ne: '' },
      directions: { en: '', ne: '' },
      mapUrl: '',
      coordinatesLabel: '',
    },
    rsvpSettings: {
      enabled: true,
      deadlineIso: '',
      maxPartySize: 4,
      askMealPreference: false,
      mealOptions: [],
      customPrompt: { en: '', ne: '' },
    },
    closing: { title: { en: '', ne: '' }, message: { en: '', ne: '' }, signOff: { en: '', ne: '' } },
    music: { enabled: false, title: '', artist: '', mode: 'synthesized-chime' },
    guestLinks: [],
    events: [],
    gallery: [],
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

test('isReservedSlug blocks platform and crawler segments', () => {
  assert.equal(isReservedSlug('admin'), true);
  assert.equal(isReservedSlug('ADMIN'), true);
  assert.equal(isReservedSlug('api'), true);
  assert.equal(isReservedSlug('uploads'), true);
  assert.equal(isReservedSlug('assets'), true);
  assert.equal(isReservedSlug('robots'), true);
  assert.equal(isReservedSlug('sitemap'), true);
  assert.equal(isReservedSlug('i'), true);
  assert.equal(isReservedSlug('aarav-weds-prisha'), false);
});

test('isValidCustomSlug and getCustomSlugValidationError enforce format and reserved guard', () => {
  assert.equal(isValidCustomSlug('aarav-weds-prisha'), true);
  assert.equal(isValidCustomSlug('admin'), false);
  assert.equal(isValidCustomSlug('ab'), false);
  assert.equal(isValidCustomSlug('Aarav Weds Prisha'), false);

  assert.match(getCustomSlugValidationError('admin') ?? '', /reserved/i);
  assert.match(getCustomSlugValidationError('a') ?? '', /3 characters/i);
  assert.equal(getCustomSlugValidationError('aarav-prisha-2027'), null);
});

test('extractSlugFromPathname supports clean root URLs and legacy /i/ URLs while skipping assets/reserved', () => {
  assert.equal(extractSlugFromPathname('/'), null);
  assert.equal(extractSlugFromPathname('/admin'), null);
  assert.equal(extractSlugFromPathname('/admin?tab=audio'), null);
  assert.equal(extractSlugFromPathname('/api/uploads'), null);
  assert.equal(extractSlugFromPathname('/uploads/file.jpg'), null);
  assert.equal(extractSlugFromPathname('/assets/index.js'), null);
  assert.equal(extractSlugFromPathname('/favicon.ico'), null);
  assert.equal(extractSlugFromPathname('/robots.txt'), null);
  assert.equal(extractSlugFromPathname('/sitemap.xml'), null);
  assert.equal(extractSlugFromPathname('/nested/unknown/path'), null);

  assert.equal(extractSlugFromPathname('/aarav-weds-prisha'), 'aarav-weds-prisha');
  assert.equal(extractSlugFromPathname('/aarav-weds-prisha/'), 'aarav-weds-prisha');
  assert.equal(extractSlugFromPathname('/Aarav-Prisha?autostart=1'), 'aarav-prisha');
  assert.equal(extractSlugFromPathname('/i/aarav-prisha-patan'), 'aarav-prisha-patan');
  assert.equal(extractSlugFromPathname('/i/aarav-prisha-patan?guest=Shrestha'), 'aarav-prisha-patan');
});

test('buildInvitationPath and buildAbsoluteInvitationUrl handle clean root vs legacy mode', () => {
  assert.equal(buildInvitationPath('aarav-weds-prisha', true), '/aarav-weds-prisha');
  assert.equal(buildInvitationPath('aarav-weds-prisha', false), '/i/aarav-weds-prisha');
  assert.equal(
    buildAbsoluteInvitationUrl('https://bivaha-hub.vercel.app/', 'aarav-weds-prisha', true),
    'https://bivaha-hub.vercel.app/aarav-weds-prisha',
  );
  assert.equal(
    buildAbsoluteInvitationUrl('https://bivaha-hub.vercel.app', 'aarav-weds-prisha', false),
    'https://bivaha-hub.vercel.app/i/aarav-weds-prisha',
  );
});

test('suggestManualSlugs produces clean deduplicated SEO suggestions', () => {
  const inv = makeMockInvitation();
  const suggestions = suggestManualSlugs(inv);
  assert.equal(suggestions.length, 4);
  assert.ok(suggestions.includes('aarav-weds-prisha'));
  assert.ok(suggestions.includes('aarav-prisha-swotha'));
  assert.ok(suggestions.includes('aarav-prisha-2027'));
  assert.equal(new Set(suggestions).size, suggestions.length);
});

test('mergeAliasOnSlugChange preserves previous slug and avoids duplicates/self', () => {
  const merged = mergeAliasOnSlugChange(
    ['old-url', 'aarav-weds-prisha'],
    'aarav-prisha-patan',
    'aarav-weds-prisha',
  );
  assert.deepEqual(merged, ['old-url', 'aarav-prisha-patan']);
});

test('isSlugConflicting detects direct slug and alias collisions on other invitations', () => {
  const inv1 = makeMockInvitation({
    id: 'inv-1',
    slug: 'aarav-weds-prisha',
    urlAliases: ['aarav-prisha-old'],
  });
  const inv2 = makeMockInvitation({
    id: 'inv-2',
    slug: 'maya-rohan',
  });

  assert.equal(isSlugConflicting('aarav-weds-prisha', 'inv-1', [inv1, inv2]), null);
  assert.deepEqual(
    isSlugConflicting('aarav-weds-prisha', 'inv-2', [inv1, inv2])?.matchedVia,
    'slug',
  );
  assert.deepEqual(
    isSlugConflicting('aarav-prisha-old', 'inv-2', [inv1, inv2])?.matchedVia,
    'alias',
  );
  assert.equal(isSlugConflicting('fresh-custom-url', 'inv-2', [inv1, inv2]), null);
});

test('SEO helpers prefer custom seo title/description and build Event JSON-LD', () => {
  const inv = makeMockInvitation();
  assert.equal(
    resolveSeoTitle(inv),
    'Aarav Shrestha & Prisha Maharjan — Wedding Invitation | Swotha Heritage Courtyard',
  );
  assert.match(resolveSeoDescription(inv), /Join us in Patan/);

  const custom = makeMockInvitation({
    seo: { title: 'Aarav & Prisha 2027 Patan Wedding', description: 'Celebrate with us in Swotha.' },
  });
  assert.equal(resolveSeoTitle(custom), 'Aarav & Prisha 2027 Patan Wedding');
  assert.equal(resolveSeoDescription(custom), 'Celebrate with us in Swotha.');

  const ld = buildInvitationJsonLd(custom, 'https://bivaha-hub.vercel.app/aarav-weds-prisha');
  assert.equal(ld['@type'], 'Event');
  assert.equal(ld.url, 'https://bivaha-hub.vercel.app/aarav-weds-prisha');
  assert.deepEqual(ld.image, ['https://example.com/hero.jpg']);
});
