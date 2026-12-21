import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectMagicMediaType,
  formatFileSize,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
  validateMediaFile,
} from './mediaValidation';

test('validateMediaFile accepts valid images and videos within limits', () => {
  const img = validateMediaFile('image/jpeg', 2 * 1024 * 1024);
  assert.equal(img.valid, true);
  assert.equal(img.mediaType, 'image');
  assert.equal(img.ext, 'jpg');

  const vid = validateMediaFile('video/mp4', 10 * 1024 * 1024);
  assert.equal(vid.valid, true);
  assert.equal(vid.mediaType, 'video');
  assert.equal(vid.ext, 'mp4');
});

test('validateMediaFile rejects oversized files, disallowed types, and videos when disabled', () => {
  assert.equal(validateMediaFile('image/png', MAX_IMAGE_BYTES + 1).valid, false);
  assert.equal(validateMediaFile('video/mp4', MAX_VIDEO_BYTES + 1).valid, false);
  assert.equal(validateMediaFile('text/html', 120).valid, false);
  assert.equal(validateMediaFile('video/mp4', 1000, { allowVideo: false }).valid, false);
});

test('detectMagicMediaType verifies real binary headers and rejects spoofed content', () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const mp4 = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
  const html = new Uint8Array([0x3c, 0x68, 0x74, 0x6d, 0x6c, 0x3e, 0, 0, 0, 0, 0, 0]);

  assert.deepEqual(detectMagicMediaType(jpeg), { mediaType: 'image', ext: 'jpg' });
  assert.deepEqual(detectMagicMediaType(png), { mediaType: 'image', ext: 'png' });
  assert.deepEqual(detectMagicMediaType(mp4), { mediaType: 'video', ext: 'mp4' });
  assert.equal(detectMagicMediaType(html), null);
});

test('formatFileSize formats human-readable units', () => {
  assert.equal(formatFileSize(500), '500 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(5 * 1024 * 1024), '5.0 MB');
});
