import assert from 'node:assert/strict';
import test from 'node:test';
import type { GalleryItem, Invitation } from '../types/invitation';
import type { GuestUploadItem } from './mediaValidation';
import {
  countCustomizedPages,
  countInvitationAiDefaultSlots,
  invitationUsesAiDefaults,
  isAiDefaultAsset,
  mergeApprovedUploadsIntoGallery,
  mergeInvitationsWithShowcase,
} from './showcaseAssets';

function makeInv(overrides: Partial<Invitation> & { id: string; slug: string }): Invitation {
  return {
    id: overrides.id,
    slug: overrides.slug,
    ownerId: overrides.ownerId ?? 'showcase',
    themeId: overrides.themeId ?? 'contemporary-nepali',
    status: overrides.status ?? 'published',
    primaryLanguage: 'bilingual',
    eventDateIso: '2026-11-20T10:00:00+05:45',
    timezone: 'Asia/Kathmandu',
    couple: {
      partner1: { en: 'A', ne: 'क' },
      partner2: { en: 'B', ne: 'ख' },
      parentsNote: { en: '', ne: '' },
    },
    hero: overrides.hero ?? {
      introEnabled: true,
      introTitle: { en: '', ne: '' },
      headline: { en: '', ne: '' },
      invitationWording: { en: '', ne: '' },
      dateDisplay: { en: '', ne: '' },
      heroImageUrl: '/src/assets/images/nepali_hero_couple_1797478756697.jpg',
      secondaryImageUrl: '/src/assets/images/nepali_patio_ceremony_1797478757197.jpg',
    },
    story: { enabled: false, title: { en: '', ne: '' }, chapters: [] },
    events: [],
    gallery: overrides.gallery ?? [
      {
        id: 'g1',
        invitationId: overrides.id,
        url: '/src/assets/images/nepali_hero_couple_1797478756697.jpg',
        mediaType: 'image',
        caption: { en: 'Hero', ne: '' },
        sortOrder: 1,
      },
    ],
    venue: {
      name: { en: '', ne: '' },
      address: { en: '', ne: '' },
      directions: { en: '', ne: '' },
      mapUrl: '',
      coordinatesLabel: '',
    },
    rsvpSettings: {
      enabled: true,
      deadlineIso: '2026-11-01',
      maxPartySize: 5,
      askMealPreference: false,
      mealOptions: [],
      customPrompt: { en: '', ne: '' },
    },
    closing: { title: { en: '', ne: '' }, message: { en: '', ne: '' }, signOff: { en: '', ne: '' } },
    music: { enabled: false, title: '', artist: '', mode: 'synthesized-chime', audioUrl: '' },
    guestLinks: [],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };
}

test('isAiDefaultAsset identifies bundled AI image paths only', () => {
  assert.equal(isAiDefaultAsset('/src/assets/images/nepali_hero_couple_1797478756697.jpg'), true);
  assert.equal(isAiDefaultAsset('/uploads/abc123.jpg'), false);
  assert.equal(isAiDefaultAsset('https://cdn.example.com/photo.jpg'), false);
  assert.equal(isAiDefaultAsset('data:image/jpeg;base64,/9j/4AAQ'), false);
  assert.equal(isAiDefaultAsset(''), false);
});

test('countInvitationAiDefaultSlots and countCustomizedPages track replacements accurately', () => {
  const aiInv = makeInv({ id: 'inv-1', slug: 'one' });
  assert.equal(invitationUsesAiDefaults(aiInv), true);
  assert.equal(countInvitationAiDefaultSlots(aiInv), 3);

  const customInv = makeInv({
    id: 'inv-2',
    slug: 'two',
    hero: {
      ...aiInv.hero,
      heroImageUrl: '/uploads/custom-hero.jpg',
      secondaryImageUrl: '/uploads/custom-venue.jpg',
    },
    gallery: [
      {
        id: 'g2',
        invitationId: 'inv-2',
        url: '/uploads/custom-1.jpg',
        mediaType: 'image',
        caption: { en: 'Real photo', ne: '' },
        sortOrder: 1,
      },
    ],
  });
  assert.equal(invitationUsesAiDefaults(customInv), false);
  assert.equal(countInvitationAiDefaultSlots(customInv), 0);
  assert.deepEqual(countCustomizedPages([aiInv, customInv]), { customized: 1, total: 2 });
});

test('mergeInvitationsWithShowcase prefers Firestore overrides by slug and appends extras', () => {
  const demo1 = makeInv({ id: 'demo-1', slug: 'alpha' });
  const demo2 = makeInv({ id: 'demo-2', slug: 'beta' });
  const fsOverride = makeInv({
    id: 'demo-1',
    slug: 'alpha',
    ownerId: 'uid-admin',
    hero: {
      ...demo1.hero,
      heroImageUrl: '/uploads/real-alpha.jpg',
    },
  });
  const fsExtra = makeInv({ id: 'custom-3', slug: 'gamma', ownerId: 'uid-admin' });

  const merged = mergeInvitationsWithShowcase([fsOverride, fsExtra], [demo1, demo2]);
  assert.equal(merged.length, 3);
  assert.equal(merged[0].hero.heroImageUrl, '/uploads/real-alpha.jpg');
  assert.equal(merged[1].slug, 'beta');
  assert.equal(merged[2].slug, 'gamma');
});

test('mergeInvitationsWithShowcase deduplicates by id and alias when custom slug is renamed', () => {
  const demoRoyal = makeInv({ id: 'inv-royal-heritage', slug: 'advait-meera-udaipur' });
  const demoNepali = makeInv({ id: 'inv-nepali-demo', slug: 'aarav-prisha-patan' });
  const renamedRoyal = makeInv({
    id: 'inv-royal-heritage',
    slug: 'advait-meera-wedding',
    urlAliases: ['advait-meera-udaipur'],
    ownerId: 'uid-admin',
  });

  const merged = mergeInvitationsWithShowcase([renamedRoyal], [demoNepali, demoRoyal]);
  assert.equal(merged.length, 2);
  const ids = merged.map((m) => m.id);
  assert.deepEqual(ids, ['inv-nepali-demo', 'inv-royal-heritage']);
  assert.equal(merged[1].slug, 'advait-meera-wedding');
});

test('mergeApprovedUploadsIntoGallery appends approved photos/videos, skips files/pending, and deduplicates', () => {
  const baseGallery: GalleryItem[] = [
    {
      id: 'g1',
      invitationId: 'inv-1',
      url: '/uploads/already.jpg',
      mediaType: 'image',
      caption: { en: 'Existing', ne: '' },
      sortOrder: 1,
    },
  ];
  const uploads: GuestUploadItem[] = [
    {
      id: 'u-dup',
      invitationId: 'inv-1',
      url: '/uploads/already.jpg',
      mediaType: 'image',
      mimeType: 'image/jpeg',
      sizeBytes: 1000,
      uploaderName: 'Guest A',
      caption: { en: 'Duplicate', ne: '' },
      status: 'approved',
      sortOrder: 1,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'u-new',
      invitationId: 'inv-1',
      url: '/uploads/new-photo.jpg',
      mediaType: 'image',
      mimeType: 'image/jpeg',
      sizeBytes: 2000,
      uploaderName: 'Maya',
      caption: { en: 'Mandap smile', ne: '' },
      status: 'approved',
      sortOrder: 2,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'u-video',
      invitationId: 'inv-1',
      url: '/uploads/dance.mp4',
      mediaType: 'video',
      mimeType: 'video/mp4',
      sizeBytes: 5000,
      uploaderName: 'Rohan',
      caption: { en: 'Sangeet clip', ne: '' },
      status: 'approved',
      sortOrder: 3,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'u-pdf',
      invitationId: 'inv-1',
      url: '/uploads/program.pdf',
      mediaType: 'file',
      mimeType: 'application/pdf',
      sizeBytes: 3000,
      uploaderName: 'Admin',
      caption: { en: 'PDF', ne: '' },
      status: 'approved',
      sortOrder: 4,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'u-pending',
      invitationId: 'inv-1',
      url: '/uploads/pending.jpg',
      mediaType: 'image',
      mimeType: 'image/jpeg',
      sizeBytes: 1500,
      uploaderName: 'Guest B',
      caption: { en: 'Unapproved', ne: '' },
      status: 'pending',
      sortOrder: 5,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
  ];

  const merged = mergeApprovedUploadsIntoGallery(baseGallery, uploads, 'inv-1');
  assert.equal(merged.length, 3);
  assert.equal(merged[1].url, '/uploads/new-photo.jpg');
  assert.equal(merged[1].caption.en, 'Mandap smile — Shared by Maya');
  assert.equal(merged[2].mediaType, 'video');
  assert.equal(merged[2].url, '/uploads/dance.mp4');
});
