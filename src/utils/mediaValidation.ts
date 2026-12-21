export const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB

export const ALLOWED_IMAGE_MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export const ALLOWED_VIDEO_MIME_TO_EXT: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
};

export interface MediaValidationResult {
  valid: boolean;
  mediaType?: 'image' | 'video';
  ext?: string;
  error?: string;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function normalizeMimeType(rawMime: string | undefined, fileName?: string): string {
  const clean = (rawMime || '').split(';')[0].trim().toLowerCase();
  if (clean && (clean in ALLOWED_IMAGE_MIME_TO_EXT || clean in ALLOWED_VIDEO_MIME_TO_EXT)) {
    return clean === 'image/jpg' ? 'image/jpeg' : clean;
  }
  const ext = (fileName || '').split('.').pop()?.toLowerCase() || '';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'mp4' || ext === 'm4v') return 'video/mp4';
  if (ext === 'webm') return 'video/webm';
  if (ext === 'mov') return 'video/quicktime';
  return clean;
}

export function validateMediaFile(
  rawMime: string | undefined,
  sizeBytes: number,
  options?: { allowVideo?: boolean; fileName?: string },
): MediaValidationResult {
  const allowVideo = options?.allowVideo !== false;
  const mime = normalizeMimeType(rawMime, options?.fileName);

  if (mime in ALLOWED_IMAGE_MIME_TO_EXT) {
    if (sizeBytes <= 0) {
      return { valid: false, error: 'Selected image file is empty.' };
    }
    if (sizeBytes > MAX_IMAGE_BYTES) {
      return {
        valid: false,
        error: `Image is too large (${formatFileSize(sizeBytes)}). Maximum allowed size is ${formatFileSize(MAX_IMAGE_BYTES)}.`,
      };
    }
    return { valid: true, mediaType: 'image', ext: ALLOWED_IMAGE_MIME_TO_EXT[mime] };
  }

  if (mime in ALLOWED_VIDEO_MIME_TO_EXT) {
    if (!allowVideo) {
      return { valid: false, error: 'Only image files (JPG, PNG, WebP, GIF) are allowed here.' };
    }
    if (sizeBytes <= 0) {
      return { valid: false, error: 'Selected video file is empty.' };
    }
    if (sizeBytes > MAX_VIDEO_BYTES) {
      return {
        valid: false,
        error: `Video is too large (${formatFileSize(sizeBytes)}). Maximum allowed size is ${formatFileSize(MAX_VIDEO_BYTES)}.`,
      };
    }
    return { valid: true, mediaType: 'video', ext: ALLOWED_VIDEO_MIME_TO_EXT[mime] };
  }

  return {
    valid: false,
    error: allowVideo
      ? 'Unsupported format. Please upload JPG, PNG, WebP, GIF images or MP4, WebM, MOV videos.'
      : 'Unsupported format. Please upload JPG, PNG, WebP, or GIF images.',
  };
}

export function detectMagicMediaType(header: Uint8Array): { mediaType: 'image' | 'video'; ext: string } | null {
  if (header.length < 12) return null;

  // JPEG: FF D8 FF
  if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
    return { mediaType: 'image', ext: 'jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    header[0] === 0x89 &&
    header[1] === 0x50 &&
    header[2] === 0x4e &&
    header[3] === 0x47
  ) {
    return { mediaType: 'image', ext: 'png' };
  }

  // GIF: GIF87a / GIF89a
  if (
    header[0] === 0x47 &&
    header[1] === 0x49 &&
    header[2] === 0x46 &&
    header[3] === 0x38
  ) {
    return { mediaType: 'image', ext: 'gif' };
  }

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

  // WebM / Matroska: 1A 45 DF A3
  if (
    header[0] === 0x1a &&
    header[1] === 0x45 &&
    header[2] === 0xdf &&
    header[3] === 0xa3
  ) {
    return { mediaType: 'video', ext: 'webm' };
  }

  // MP4 / MOV: ....ftyp
  if (
    header[4] === 0x66 &&
    header[5] === 0x74 &&
    header[6] === 0x79 &&
    header[7] === 0x70
  ) {
    const brand = String.fromCharCode(header[8], header[9], header[10], header[11]);
    return { mediaType: 'video', ext: brand === 'qt  ' ? 'mov' : 'mp4' };
  }

  return null;
}

export interface GuestUploadItem {
  id: string;
  invitationId: string;
  url: string;
  mediaType: 'image' | 'video';
  mimeType: string;
  sizeBytes: number;
  uploaderName: string;
  caption: {
    en: string;
    ne: string;
  };
  status: 'approved' | 'pending' | 'hidden';
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}
