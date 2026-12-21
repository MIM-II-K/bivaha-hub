import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyMediaType,
  detectMagicMediaType,
  extractSafeExtension,
  formatFileSize,
  getInlineAudioMime,
  isAudioUpload,
  isInlineSafeExtension,
  MAX_FILE_BYTES,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
  validateMediaFile,
} from './mediaValidation';

test('validateMediaFile accepts valid images, videos, and arbitrary files when allowAnyFile is enabled', () => {
  const img = validateMediaFile('image/jpeg', 2 * 1024 * 1024);
  assert.equal(img.valid, true);
  assert.equal(img.mediaType, 'image');
  assert.equal(img.ext, 'jpg');

  const heic = validateMediaFile('image/heic', 3 * 1024 * 1024, {
    fileName: 'IMG_1024.HEIC',
    allowAnyFile: true,
  });
  assert.equal(heic.valid, true);
  assert.equal(heic.mediaType, 'image');
  assert.equal(heic.ext, 'heic');

  const vid = validateMediaFile('video/mp4', 10 * 1024 * 1024);
  assert.equal(vid.valid, true);
  assert.equal(vid.mediaType, 'video');
  assert.equal(vid.ext, 'mp4');

  const pdf = validateMediaFile('application/pdf', 2 * 1024 * 1024, {
    fileName: 'schedule.pdf',
    allowAnyFile: true,
  });
  assert.equal(pdf.valid, true);
  assert.equal(pdf.mediaType, 'file');
  assert.equal(pdf.ext, 'pdf');

  const custom = validateMediaFile('application/octet-stream', 500, {
    fileName: 'notes.customdoc',
    allowAnyFile: true,
  });
  assert.equal(custom.valid, true);
  assert.equal(custom.mediaType, 'file');
  assert.equal(custom.ext, 'customdoc');

  const svg = validateMediaFile('image/svg+xml', 1024, {
    fileName: 'monogram.svg',
    allowAnyFile: true,
  });
  assert.equal(svg.valid, true);
  assert.equal(svg.mediaType, 'file');
});

test('validateMediaFile rejects empty or oversized files and respects strict mode', () => {
  assert.equal(validateMediaFile('image/png', 0, { allowAnyFile: true }).valid, false);
  assert.equal(validateMediaFile('application/pdf', MAX_FILE_BYTES + 1, { allowAnyFile: true }).valid, false);
  assert.equal(validateMediaFile('image/png', MAX_IMAGE_BYTES + 1, { allowAnyFile: false }).valid, false);
  assert.equal(validateMediaFile('video/mp4', MAX_VIDEO_BYTES + 1).valid, false);
  assert.equal(validateMediaFile('text/html', 120, { allowAnyFile: false }).valid, false);
  assert.equal(validateMediaFile('video/mp4', 1000, { allowVideo: false, allowAnyFile: false }).valid, false);
});

test('detectMagicMediaType recognizes image, video, HEIC, AVIF, and PDF headers', () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const mp4 = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
  const heic = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63]);
  const avif = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66]);
  const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
  const plainText = new Uint8Array([0x48, 0x65, 0x6c, 0x6c, 0x6f, 0x20, 0x77, 0x6f, 0x72, 0x6c, 0x64, 0x21]);

  assert.deepEqual(detectMagicMediaType(jpeg), { mediaType: 'image', ext: 'jpg' });
  assert.deepEqual(detectMagicMediaType(png), { mediaType: 'image', ext: 'png' });
  assert.deepEqual(detectMagicMediaType(mp4), { mediaType: 'video', ext: 'mp4' });
  assert.deepEqual(detectMagicMediaType(heic), { mediaType: 'image', ext: 'heic' });
  assert.deepEqual(detectMagicMediaType(avif), { mediaType: 'image', ext: 'avif' });
  assert.deepEqual(detectMagicMediaType(pdf), { mediaType: 'file', ext: 'pdf' });
  assert.equal(detectMagicMediaType(plainText), null);
});

test('inline safety policy serves passive images, video, and audio inline only', () => {
  assert.equal(isInlineSafeExtension('jpg'), true);
  assert.equal(isInlineSafeExtension('png'), true);
  assert.equal(isInlineSafeExtension('webp'), true);
  assert.equal(isInlineSafeExtension('mp4'), true);
  assert.equal(isInlineSafeExtension('mp3'), true);
  assert.equal(isInlineSafeExtension('wav'), true);
  assert.equal(isInlineSafeExtension('m4a'), true);
  assert.equal(isInlineSafeExtension('ogg'), true);
  assert.equal(isInlineSafeExtension('aac'), true);
  assert.equal(isInlineSafeExtension('flac'), true);
  assert.equal(isInlineSafeExtension('weba'), true);
  assert.equal(isInlineSafeExtension('html'), false);
  assert.equal(isInlineSafeExtension('svg'), false);
  assert.equal(isInlineSafeExtension('js'), false);
  assert.equal(isInlineSafeExtension('pdf'), false);
  assert.equal(isInlineSafeExtension('zip'), false);

  assert.equal(getInlineAudioMime('mp3'), 'audio/mpeg');
  assert.equal(getInlineAudioMime('m4a'), 'audio/mp4');
  assert.equal(getInlineAudioMime('wav'), 'audio/wav');
  assert.equal(getInlineAudioMime('pdf'), null);

  assert.equal(isAudioUpload('audio/mpeg', '/uploads/song.bin', 'song.bin'), true);
  assert.equal(isAudioUpload('application/octet-stream', '/uploads/track.mp3', 'track.mp3'), true);
  assert.equal(isAudioUpload('application/octet-stream', '/uploads/track.bin', 'wedding.wav'), true);
  assert.equal(isAudioUpload('image/jpeg', '/uploads/photo.jpg', 'photo.jpg'), false);

  assert.equal(classifyMediaType('image/svg+xml', 'icon.svg'), 'file');
  assert.equal(extractSafeExtension('../evil.JPEG'), 'jpg');
  assert.equal(extractSafeExtension('noext'), 'bin');
});

test('formatFileSize formats human-readable units', () => {
  assert.equal(formatFileSize(500), '500 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(5 * 1024 * 1024), '5.0 MB');
});
