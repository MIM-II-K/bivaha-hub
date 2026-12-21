import test from 'node:test';
import assert from 'node:assert/strict';
import type { Invitation } from '../types/invitation';
import type { GuestUploadItem } from './mediaValidation';
import {
  addDaysIso,
  applyDefaultReset,
  DEFAULT_HOSTING_DAYS,
  resolveEffectiveInvitation,
  resolveEffectiveMusic,
  resolveHostingStatus,
} from './hostingExpiry';

function makeInv(overrides: Partial<Invitation> = {}): Invitation {
  return {
    id: 'inv-1',
    slug: 'sample-slug',
    themeId: 'contemporary-nepali',
    status: 'published',
    ownerId: 'uid-admin',
    primaryLanguage: 'bilingual',
    eventDateIso: '2027-02-15T10:00:00.000Z',
    timezone: 'Asia/Kathmandu',
    couple: {
      partner1: { en: 'Default A', ne: 'क' },
      partner2: { en: 'Default B', ne: 'ख' },
      parentsNote: { en: 'Default parents', ne: '' },
    },
    hero: {
      introEnabled: true,
      introTitle: { en: 'Default Intro', ne: '' },
      headline: { en: 'Default Headline', ne: '' },
      invitationWording: { en: 'Default wording', ne: '' },
      dateDisplay: { en: 'Default date', ne: '' },
      heroImageUrl: 'https://example.com/default-hero.jpg',
      secondaryImageUrl: 'https://example.com/default-venue.jpg',
    },
    story: { enabled: true, title: { en: 'Story', ne: '' }, chapters: [] },
    venue: {
      name: { en: 'Default Hall', ne: '' },
      address: { en: 'Patan', ne: '' },
      directions: { en: 'South gate', ne: '' },
      mapUrl: '',
      coordinatesLabel: '',
    },
    rsvpSettings: {
      enabled: true,
      deadlineIso: '2027-02-01',
      maxPartySize: 6,
      askMealPreference: true,
      mealOptions: ['Veg'],
      customPrompt: { en: 'RSVP', ne: '' },
    },
    closing: {
      title: { en: 'Thanks', ne: '' },
      message: { en: 'See you', ne: '' },
      signOff: { en: 'Love', ne: '' },
    },
    music: {
      enabled: true,
      title: 'Ambient Chime',
      artist: 'Atelier',
      mode: 'synthesized-chime',
    },
    guestLinks: [],
    events: [],
    gallery: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

test('showcase invitations never expire', () => {
  const showcase = makeInv({ ownerId: 'showcase', createdAt: '2020-01-01T00:00:00.000Z' });
  const status = resolveHostingStatus(showcase, Date.parse('2026-12-21T00:00:00.000Z'));
  assert.equal(status.isManaged, false);
  assert.equal(status.isExpired, false);
  assert.equal(status.daysRemaining, DEFAULT_HOSTING_DAYS);
});

test('managed invitation stays active within 45 days and resets to defaults after expiry', () => {
  const template = makeInv({ ownerId: 'showcase' });
  const clientInv = makeInv({
    ownerId: 'uid-admin',
    createdAt: '2026-11-01T00:00:00.000Z',
    couple: {
      partner1: { en: 'Rohan', ne: 'रोहन' },
      partner2: { en: 'Sita', ne: 'सीता' },
      parentsNote: { en: 'Custom parents', ne: '' },
    },
  });

  // Day 10: still active with custom names
  const day10 = resolveEffectiveInvitation(
    clientInv,
    [template],
    Date.parse(addDaysIso('2026-11-01T00:00:00.000Z', 10)),
  );
  assert.equal(day10.wasResetToDefault, false);
  assert.equal(day10.hosting.daysRemaining, 35);
  assert.equal(day10.invitation.couple.partner1.en, 'Rohan');

  // Day 46: expired, reverted automatically to template defaults
  const day46 = resolveEffectiveInvitation(
    clientInv,
    [template],
    Date.parse(addDaysIso('2026-11-01T00:00:00.000Z', 46)),
  );
  assert.equal(day46.wasResetToDefault, true);
  assert.equal(day46.hosting.isExpired, true);
  assert.equal(day46.hosting.daysRemaining, 0);
  assert.equal(day46.invitation.couple.partner1.en, 'Default A');
  assert.equal(day46.invitation.couple.partner2.en, 'Default B');
  assert.equal(day46.invitation.id, clientInv.id);
  assert.equal(day46.invitation.ownerId, clientInv.ownerId);
});

test('disabling autoResetEnabled keeps custom names live even after 45 days', () => {
  const template = makeInv({ ownerId: 'showcase' });
  const clientInv = makeInv({
    ownerId: 'uid-admin',
    createdAt: '2026-01-01T00:00:00.000Z',
    hosting: {
      hostedAtIso: '2026-01-01T00:00:00.000Z',
      durationDays: 45,
      expiresAtIso: addDaysIso('2026-01-01T00:00:00.000Z', 45),
      autoResetEnabled: false,
    },
    couple: {
      partner1: { en: 'Kept Live', ne: '' },
      partner2: { en: 'Couple', ne: '' },
      parentsNote: { en: '', ne: '' },
    },
  });

  const res = resolveEffectiveInvitation(
    clientInv,
    [template],
    Date.parse('2026-12-01T00:00:00.000Z'),
  );
  assert.equal(res.wasResetToDefault, false);
  assert.equal(res.hosting.isExpired, false);
  assert.equal(res.invitation.couple.partner1.en, 'Kept Live');
});

test('applyDefaultReset records lastResetAtIso and keeps slug/id', () => {
  const template = makeInv({ ownerId: 'showcase' });
  const custom = makeInv({
    id: 'inv-custom',
    slug: 'sample-slug',
    ownerId: 'uid-admin',
    couple: {
      partner1: { en: 'Custom1', ne: '' },
      partner2: { en: 'Custom2', ne: '' },
      parentsNote: { en: '', ne: '' },
    },
  });
  const reset = applyDefaultReset(custom, [template], '2026-12-21T00:00:00.000Z');
  assert.equal(reset.id, 'inv-custom');
  assert.equal(reset.slug, 'sample-slug');
  assert.equal(reset.couple.partner1.en, 'Default A');
  assert.equal(reset.hosting?.lastResetAtIso, '2026-12-21T00:00:00.000Z');
});

test('resolveEffectiveMusic activates latest approved client audio unless admin overrides', () => {
  const baseChime = {
    enabled: true,
    title: 'Ambient Chime',
    artist: 'Atelier',
    mode: 'synthesized-chime' as const,
  };
  const uploads: GuestUploadItem[] = [
    {
      id: 'u1',
      invitationId: 'inv-1',
      url: '/uploads/old-song.mp3',
      mediaType: 'file',
      mimeType: 'audio/mpeg',
      originalName: 'old-song.mp3',
      sizeBytes: 1000,
      uploaderName: 'Client Old',
      caption: { en: 'Old Song', ne: '' },
      status: 'approved',
      sortOrder: 1,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    },
    {
      id: 'u2',
      invitationId: 'inv-1',
      url: '/uploads/new-song.wav',
      mediaType: 'file',
      mimeType: 'audio/wav',
      originalName: 'our_first_dance.wav',
      sizeBytes: 2000,
      uploaderName: 'Aarav & Prisha',
      caption: { en: 'Our First Dance', ne: '' },
      status: 'approved',
      sortOrder: 2,
      createdAt: '2026-12-10T00:00:00.000Z',
      updatedAt: '2026-12-10T00:00:00.000Z',
    },
    {
      id: 'u3',
      invitationId: 'inv-1',
      url: '/uploads/hidden.mp3',
      mediaType: 'file',
      mimeType: 'audio/mpeg',
      originalName: 'hidden.mp3',
      sizeBytes: 1000,
      uploaderName: 'Guest',
      caption: { en: 'Hidden Track', ne: '' },
      status: 'hidden',
      sortOrder: 3,
      createdAt: '2026-12-15T00:00:00.000Z',
      updatedAt: '2026-12-15T00:00:00.000Z',
    },
  ];

  const resolved = resolveEffectiveMusic(baseChime, uploads);
  assert.equal(resolved.mode, 'external-url');
  assert.equal(resolved.audioUrl, '/uploads/new-song.wav');
  assert.equal(resolved.title, 'Our First Dance');
  assert.equal(resolved.artist, 'Aarav & Prisha');

  const adminOverride = {
    enabled: true,
    title: 'Admin Official Song',
    artist: 'Studio',
    mode: 'external-url' as const,
    audioUrl: 'https://cdn.example.com/official.mp3',
  };
  assert.deepEqual(resolveEffectiveMusic(adminOverride, uploads), adminOverride);
});
