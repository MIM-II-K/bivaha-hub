import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Invitation } from '../types/invitation';
import type { GuestUploadItem } from './mediaValidation';
import {
  isValidUploadPlacement,
  isVideoMediaUrl,
  normalizeUploadPlacement,
  resolveEffectiveHeroMedia,
} from './mediaPlacement';

function makeUpload(overrides: Partial<GuestUploadItem>): GuestUploadItem {
  return {
    id: 'gu-1',
    invitationId: 'inv-1',
    url: '/uploads/sample.jpg',
    mediaType: 'image',
    mimeType: 'image/jpeg',
    sizeBytes: 12000,
    uploaderName: 'Couple',
    caption: { en: '', ne: '' },
    status: 'approved',
    sortOrder: 1,
    createdAt: '2026-12-20T10:00:00.000Z',
    updatedAt: '2026-12-20T10:00:00.000Z',
    ...overrides,
  };
}

const baseHero: Invitation['hero'] = {
  introEnabled: true,
  introTitle: { en: 'Invite', ne: '' },
  headline: { en: 'Join Us', ne: '' },
  invitationWording: { en: 'Welcome', ne: '' },
  dateDisplay: { en: 'May 1, 2027', ne: '' },
  heroImageUrl: '/default-hero.jpg',
  secondaryImageUrl: '/default-secondary.jpg',
};

describe('mediaPlacement helpers', () => {
  it('validates and normalizes upload placement values safely', () => {
    assert.equal(isValidUploadPlacement('hero'), true);
    assert.equal(isValidUploadPlacement('secondary'), true);
    assert.equal(isValidUploadPlacement('gallery'), true);
    assert.equal(isValidUploadPlacement('story'), true);
    assert.equal(isValidUploadPlacement('events'), true);
    assert.equal(isValidUploadPlacement('music'), true);
    assert.equal(isValidUploadPlacement('file'), true);
    assert.equal(isValidUploadPlacement('unknown'), false);
    assert.equal(normalizeUploadPlacement('hero'), 'hero');
    assert.equal(normalizeUploadPlacement('bogus', 'gallery'), 'gallery');
  });

  it('detects video URLs cleanly across extensions, query strings, and data URLs', () => {
    assert.equal(isVideoMediaUrl('/uploads/clip.mp4'), true);
    assert.equal(isVideoMediaUrl('https://cdn.example.com/reel.MOV?token=abc#t=1'), true);
    assert.equal(isVideoMediaUrl('https://cdn.example.com/loop.webm'), true);
    assert.equal(isVideoMediaUrl('data:video/mp4;base64,AAAA'), true);
    assert.equal(isVideoMediaUrl('/uploads/photo.jpg'), false);
    assert.equal(isVideoMediaUrl(''), false);
  });

  it('overrides hero and secondary media using the latest approved placement uploads', () => {
    const uploads = [
      makeUpload({
        id: 'old-hero',
        placement: 'hero',
        url: '/uploads/old-hero.jpg',
        createdAt: '2026-12-20T09:00:00.000Z',
      }),
      makeUpload({
        id: 'new-hero',
        placement: 'hero',
        url: '/uploads/new-hero.mp4',
        mediaType: 'video',
        mimeType: 'video/mp4',
        createdAt: '2026-12-20T12:00:00.000Z',
      }),
      makeUpload({
        id: 'hidden-secondary',
        placement: 'secondary',
        status: 'hidden',
        url: '/uploads/hidden.jpg',
        createdAt: '2026-12-20T13:00:00.000Z',
      }),
      makeUpload({
        id: 'live-secondary',
        placement: 'secondary',
        url: '/uploads/venue.jpg',
        createdAt: '2026-12-20T11:00:00.000Z',
      }),
    ];

    const resolved = resolveEffectiveHeroMedia(baseHero, uploads);
    assert.equal(resolved.heroImageUrl, '/uploads/new-hero.mp4');
    assert.equal(resolved.secondaryImageUrl, '/uploads/venue.jpg');
  });

  it('returns baseHero reference unchanged when no hero or secondary uploads exist', () => {
    const resolved = resolveEffectiveHeroMedia(baseHero, [
      makeUpload({ placement: 'gallery', url: '/uploads/gallery.jpg' }),
    ]);
    assert.equal(resolved, baseHero);
  });
});
