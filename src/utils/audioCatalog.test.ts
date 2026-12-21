import test from 'node:test';
import assert from 'node:assert/strict';
import type { GuestUploadItem } from './mediaValidation';
import {
  deriveAudioTitle,
  filterAudioUploads,
  isTrackActiveOnInvitation,
  isValidAudioUrlInput,
} from './audioCatalog';

test('deriveAudioTitle cleans extensions, dashes, and underscores', () => {
  assert.equal(deriveAudioTitle('mangal_dhun-2026.mp3'), 'mangal dhun 2026');
  assert.equal(deriveAudioTitle('', 'https://cdn.example.com/first-dance.m4a?v=1'), 'first dance');
  assert.equal(deriveAudioTitle('', ''), 'Wedding Song');
});

test('isValidAudioUrlInput allows /uploads and https URLs and rejects unsafe schemes', () => {
  assert.equal(isValidAudioUrlInput('/uploads/abc123.mp3'), true);
  assert.equal(isValidAudioUrlInput('https://example.com/song.wav'), true);
  assert.equal(isValidAudioUrlInput('javascript:alert(1)'), false);
  assert.equal(isValidAudioUrlInput('http://insecure.example.com/song.mp3'), false);
  assert.equal(isValidAudioUrlInput(''), false);
});

test('filterAudioUploads keeps only audio items sorted newest first', () => {
  const items: GuestUploadItem[] = [
    {
      id: 'img1',
      invitationId: 'inv-1',
      url: '/uploads/photo.jpg',
      mediaType: 'image',
      mimeType: 'image/jpeg',
      sizeBytes: 1000,
      uploaderName: 'Guest',
      caption: { en: '', ne: '' },
      status: 'approved',
      sortOrder: 1,
      createdAt: '2026-12-20T00:00:00.000Z',
      updatedAt: '2026-12-20T00:00:00.000Z',
    },
    {
      id: 'aud1',
      invitationId: 'inv-1',
      url: '/uploads/old.mp3',
      mediaType: 'file',
      mimeType: 'audio/mpeg',
      originalName: 'old.mp3',
      sizeBytes: 2000,
      uploaderName: 'A',
      caption: { en: 'Old', ne: '' },
      status: 'approved',
      sortOrder: 2,
      createdAt: '2026-12-10T00:00:00.000Z',
      updatedAt: '2026-12-10T00:00:00.000Z',
    },
    {
      id: 'aud2',
      invitationId: 'inv-1',
      url: '/uploads/new.wav',
      mediaType: 'file',
      mimeType: 'application/octet-stream',
      originalName: 'new.wav',
      sizeBytes: 3000,
      uploaderName: 'B',
      caption: { en: 'New', ne: '' },
      status: 'pending',
      sortOrder: 3,
      createdAt: '2026-12-21T00:00:00.000Z',
      updatedAt: '2026-12-21T00:00:00.000Z',
    },
  ];
  const filtered = filterAudioUploads(items);
  assert.deepEqual(filtered.map((i) => i.id), ['aud2', 'aud1']);
});

test('isTrackActiveOnInvitation checks mode and exact URL match', () => {
  assert.equal(
    isTrackActiveOnInvitation('/uploads/song.mp3', {
      mode: 'external-url',
      audioUrl: '/uploads/song.mp3',
    }),
    true,
  );
  assert.equal(
    isTrackActiveOnInvitation('/uploads/song.mp3', {
      mode: 'synthesized-chime',
      audioUrl: '/uploads/song.mp3',
    }),
    false,
  );
  assert.equal(
    isTrackActiveOnInvitation('/uploads/other.mp3', {
      mode: 'external-url',
      audioUrl: '/uploads/song.mp3',
    }),
    false,
  );
});
