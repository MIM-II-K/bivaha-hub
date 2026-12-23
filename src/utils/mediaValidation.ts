export const MAX_IMAGE_BYTES = 25 * 1024 * 1024; // 25 MB
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_FILE_BYTES = 50 * 1024 * 1024; // 50 MB

export type MediaKind = 'image' | 'video' | 'file';

export const ALLOWED_IMAGE_MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'image/avif': 'avif',
  'image/bmp': 'bmp',
  'image/x-ms-bmp': 'bmp',
  'image/tiff': 'tiff',
  'image/svg+xml': 'svg',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
};

export const ALLOWED_VIDEO_MIME_TO_EXT: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/x-m4v': 'm4v',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'video/x-matroska': 'mkv',
  'video/x-msvideo': 'avi',
  'video/avi': 'avi',
  'video/3gpp': '3gp',
  'video/3gpp2': '3g2',
  'video/ogg': 'ogv',
  'video/mpeg': 'mpeg',
  'video/x-ms-wmv': 'wmv',
};

const EXT_TO_IMAGE_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  jfif: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  heif: 'image/heif',
  avif: 'image/avif',
  bmp: 'image/bmp',
  tif: 'image/tiff',
  tiff: 'image/tiff',
  svg: 'image/svg+xml',
  ico: 'image/x-icon',
};

const EXT_TO_VIDEO_MIME: Record<string, string> = {
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  qt: 'video/quicktime',
  mkv: 'video/x-matroska',
  avi: 'video/x-msvideo',
  '3gp': 'video/3gpp',
  '3g2': 'video/3gpp2',
  ogv: 'video/ogg',
  mpeg: 'video/mpeg',
  mpg: 'video/mpeg',
  wmv: 'video/x-ms-wmv',
};

export const EXT_TO_AUDIO_MIME: Record<string, string> = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  ogg: 'audio/ogg',
  opus: 'audio/ogg',
  aac: 'audio/aac',
  flac: 'audio/flac',
  weba: 'audio/webm',
};

// Only passive, browser-safe raster images, standard video, and audio formats are served inline.
// All other file types (including HTML, SVG, JS, XML, PDFs, docs, archives) are forced to download.
export const INLINE_SAFE_EXTENSIONS = new Set<string>([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'avif',
  'bmp',
  'mp4',
  'm4v',
  'webm',
  'mov',
  'ogv',
  'mp3',
  'wav',
  'm4a',
  'ogg',
  'aac',
  'flac',
  'weba',
]);

// Raster formats that browsers can safely render inside <img>
export const BROWSER_IMAGE_EXTENSIONS = new Set<string>([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'avif',
  'bmp',
]);

export const BROWSER_AUDIO_EXTENSIONS = new Set<string>([
  'mp3',
  'wav',
  'm4a',
  'ogg',
  'opus',
  'aac',
  'flac',
  'weba',
]);

export interface MediaValidationResult {
  valid: boolean;
  mediaType?: MediaKind;
  ext?: string;
  error?: string;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function extractSafeExtension(fileName?: string, fallbackExt = 'bin'): string {
  const cleanName = (fileName || '').trim();
  const dotIdx = cleanName.lastIndexOf('.');
  if (dotIdx !== -1 && dotIdx < cleanName.length - 1) {
    const rawExt = cleanName
      .slice(dotIdx + 1)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    if (rawExt.length >= 1 && rawExt.length <= 10) {
      return rawExt === 'jpeg' ? 'jpg' : rawExt;
    }
  }
  const safeFallback = fallbackExt.toLowerCase().replace(/[^a-z0-9]/g, '');
  return safeFallback.length >= 1 && safeFallback.length <= 10 ? safeFallback : 'bin';
}

export function isInlineSafeExtension(ext: string): boolean {
  return INLINE_SAFE_EXTENSIONS.has(ext.toLowerCase().replace(/^\./, ''));
}

export function isBrowserRenderableImageUrl(url: string): boolean {
  const clean = url.split(/[?#]/)[0];
  const ext = clean.split('.').pop()?.toLowerCase() || '';
  if (clean.startsWith('/uploads/')) {
    return BROWSER_IMAGE_EXTENSIONS.has(ext);
  }
  return true;
}

export function getInlineAudioMime(ext: string): string | null {
  const clean = ext.toLowerCase().replace(/^\./, '');
  return clean in EXT_TO_AUDIO_MIME ? EXT_TO_AUDIO_MIME[clean] : null;
}

export function isAudioUpload(
  mimeType?: string,
  url?: string,
  fileName?: string,
): boolean {
  const cleanMime = (mimeType || '').split(';')[0].trim().toLowerCase();
  if (cleanMime.startsWith('audio/')) return true;
  const fromName = extractSafeExtension(fileName, '');
  if (BROWSER_AUDIO_EXTENSIONS.has(fromName)) return true;
  if (url) {
    const cleanUrl = url.split(/[?#]/)[0];
    const fromUrl = extractSafeExtension(cleanUrl, '');
    if (BROWSER_AUDIO_EXTENSIONS.has(fromUrl)) return true;
  }
  return false;
}

export function normalizeMimeType(rawMime: string | undefined, fileName?: string): string {
  const clean = (rawMime || '').split(';')[0].trim().toLowerCase();
  if (clean && clean !== 'application/octet-stream') {
    if (clean === 'image/jpg') return 'image/jpeg';
    if (clean === 'audio/x-m4a' || clean === 'audio/m4a') return 'audio/mp4';
    if (clean === 'audio/mp3') return 'audio/mpeg';
    return clean;
  }
  const ext = extractSafeExtension(fileName, '');
  if (ext in EXT_TO_IMAGE_MIME) return EXT_TO_IMAGE_MIME[ext];
  if (ext in EXT_TO_VIDEO_MIME) return EXT_TO_VIDEO_MIME[ext];
  if (ext in EXT_TO_AUDIO_MIME) return EXT_TO_AUDIO_MIME[ext];
  if (ext === 'pdf') return 'application/pdf';
  if (ext === 'txt') return 'text/plain';
  if (ext === 'csv') return 'text/csv';
  if (ext === 'json') return 'application/json';
  if (ext === 'zip') return 'application/zip';
  return clean || 'application/octet-stream';
}

export function classifyMediaType(rawMime: string | undefined, fileName?: string): MediaKind {
  const mime = normalizeMimeType(rawMime, fileName);
  const ext = extractSafeExtension(fileName, '');
  if (mime.startsWith('image/') || ext in EXT_TO_IMAGE_MIME) {
    // Serve SVG as downloadable file to prevent active script execution
    if (mime === 'image/svg+xml' || ext === 'svg') return 'file';
    return 'image';
  }
  if (mime.startsWith('video/') || ext in EXT_TO_VIDEO_MIME) return 'video';
  return 'file';
}

export function validateMediaFile(
  rawMime: string | undefined,
  sizeBytes: number,
  options?: { allowVideo?: boolean; allowAnyFile?: boolean; fileName?: string },
): MediaValidationResult {
  const allowVideo = options?.allowVideo !== false;
  const allowAnyFile = options?.allowAnyFile === true;
  const mime = normalizeMimeType(rawMime, options?.fileName);
  const rawExt = extractSafeExtension(options?.fileName, '');

  if (sizeBytes <= 0) {
    return { valid: false, error: 'Selected file is empty.' };
  }

  // Known image formats
  if (mime in ALLOWED_IMAGE_MIME_TO_EXT || rawExt in EXT_TO_IMAGE_MIME) {
    const ext = ALLOWED_IMAGE_MIME_TO_EXT[mime] || (rawExt === 'jpeg' ? 'jpg' : rawExt);
    const limit = allowAnyFile ? MAX_FILE_BYTES : MAX_IMAGE_BYTES;
    if (sizeBytes > limit) {
      return {
        valid: false,
        error: `Image is too large (${formatFileSize(sizeBytes)}). Maximum allowed size is ${formatFileSize(limit)}.`,
      };
    }
    if (ext === 'svg' && !allowAnyFile) {
      return { valid: false, error: 'SVG files are only supported when all-file uploads are enabled.' };
    }
    return { valid: true, mediaType: ext === 'svg' ? 'file' : 'image', ext };
  }

  // Known video formats
  if (mime in ALLOWED_VIDEO_MIME_TO_EXT || rawExt in EXT_TO_VIDEO_MIME) {
    if (!allowVideo && !allowAnyFile) {
      return { valid: false, error: 'Only image files are allowed here.' };
    }
    if (sizeBytes > MAX_VIDEO_BYTES) {
      return {
        valid: false,
        error: `Video is too large (${formatFileSize(sizeBytes)}). Maximum allowed size is ${formatFileSize(MAX_VIDEO_BYTES)}.`,
      };
    }
    const ext = ALLOWED_VIDEO_MIME_TO_EXT[mime] || rawExt;
    return { valid: true, mediaType: 'video', ext };
  }

  // Any other file type when allowAnyFile is enabled
  if (allowAnyFile) {
    if (sizeBytes > MAX_FILE_BYTES) {
      return {
        valid: false,
        error: `File is too large (${formatFileSize(sizeBytes)}). Maximum allowed size is ${formatFileSize(MAX_FILE_BYTES)}.`,
      };
    }
    const ext = extractSafeExtension(options?.fileName, 'bin');
    const mediaType = classifyMediaType(mime, options?.fileName);
    return { valid: true, mediaType, ext };
  }

  return {
    valid: false,
    error: allowVideo
      ? 'Unsupported format. Please upload an image, video, or supported file.'
      : 'Unsupported format. Please upload an image file.',
  };
}

export function detectMagicMediaType(header: Uint8Array): { mediaType: MediaKind; ext: string } | null {
  if (header.length < 4) return null;

  // JPEG: FF D8 FF
  if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
    return { mediaType: 'image', ext: 'jpg' };
  }

  // PNG: 89 50 4E 47
  if (
    header[0] === 0x89 &&
    header[1] === 0x50 &&
    header[2] === 0x4e &&
    header[3] === 0x47
  ) {
    return { mediaType: 'image', ext: 'png' };
  }

  // GIF: GIF8
  if (
    header[0] === 0x47 &&
    header[1] === 0x49 &&
    header[2] === 0x46 &&
    header[3] === 0x38
  ) {
    return { mediaType: 'image', ext: 'gif' };
  }

  // BMP: BM
  if (header[0] === 0x42 && header[1] === 0x4d) {
    return { mediaType: 'image', ext: 'bmp' };
  }

  // TIFF: II*\0 or MM\0*
  if (
    (header[0] === 0x49 && header[1] === 0x49 && header[2] === 0x2a && header[3] === 0x00) ||
    (header[0] === 0x4d && header[1] === 0x4d && header[2] === 0x00 && header[3] === 0x2a)
  ) {
    return { mediaType: 'image', ext: 'tiff' };
  }

  // PDF: %PDF
  if (
    header[0] === 0x25 &&
    header[1] === 0x50 &&
    header[2] === 0x44 &&
    header[3] === 0x46
  ) {
    return { mediaType: 'file', ext: 'pdf' };
  }

  // WebM / Matroska: 1A 45 DF A3
  if (
    header[0] === 0x1a &&
    header[1] === 0x45 &&
    header[2] === 0xdf &&
    header[3] === 0xa3
  ) {
    return { mediaType: 'video', ext: 'webm' };
  }

  // OGG: OggS
  if (
    header[0] === 0x4f &&
    header[1] === 0x67 &&
    header[2] === 0x67 &&
    header[3] === 0x53
  ) {
    return { mediaType: 'video', ext: 'ogv' };
  }

  if (header.length < 12) return null;

  // WebP: RIFF....WEBP
  if (
    header[0] === 0x52 &&
    header[1] === 0x49 &&
    header[2] === 0x46 &&
    header[3] === 0x46 &&
    header[8] === 0x57 &&
    header[9] === 0x45 &&
    header[10] === 0x42 &&
    header[11] === 0x50
  ) {
    return { mediaType: 'image', ext: 'webp' };
  }

  // AVI: RIFF....AVI 
  if (
    header[0] === 0x52 &&
    header[1] === 0x49 &&
    header[2] === 0x46 &&
    header[3] === 0x46 &&
    header[8] === 0x41 &&
    header[9] === 0x56 &&
    header[10] === 0x49 &&
    header[11] === 0x20
  ) {
    return { mediaType: 'video', ext: 'avi' };
  }

  // ISO BMFF (MP4 / MOV / M4V / 3GP / HEIC / HEIF / AVIF): ....ftyp<brand>
  if (
    header[4] === 0x66 &&
    header[5] === 0x74 &&
    header[6] === 0x79 &&
    header[7] === 0x70
  ) {
    const brand = String.fromCharCode(header[8], header[9], header[10], header[11]).toLowerCase();
    if (brand === 'avif' || brand === 'avis') {
      return { mediaType: 'image', ext: 'avif' };
    }
    if (
      brand === 'heic' ||
      brand === 'heix' ||
      brand === 'hevc' ||
      brand === 'hevx' ||
      brand === 'mif1' ||
      brand === 'msf1'
    ) {
      return { mediaType: 'image', ext: 'heic' };
    }
    if (brand === 'qt  ') {
      return { mediaType: 'video', ext: 'mov' };
    }
    if (brand.startsWith('3g')) {
      return { mediaType: 'video', ext: '3gp' };
    }
    return { mediaType: 'video', ext: 'mp4' };
  }

  return null;
}

export type UploadPlacement =
  | 'hero'
  | 'secondary'
  | 'gallery'
  | 'story'
  | 'events'
  | 'music'
  | 'file';

export interface GuestUploadItem {
  id: string;
  invitationId: string;
  url: string;
  mediaType: MediaKind;
  mimeType: string;
  originalName?: string;
  sizeBytes: number;
  uploaderName: string;
  caption: {
    en: string;
    ne: string;
  };
  placement?: UploadPlacement;
  status: 'approved' | 'pending' | 'hidden';
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}
