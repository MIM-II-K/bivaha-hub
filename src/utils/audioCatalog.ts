import { isAudioUpload, type GuestUploadItem } from './mediaValidation';

export function deriveAudioTitle(originalName?: string, url?: string): string {
  const source = (originalName || '').trim() || (url || '').split(/[?#]/)[0].split('/').pop() || '';
  const stripped = source.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
  return stripped || 'Wedding Song';
}

export function isValidAudioUrlInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (/^\/uploads\/[a-zA-Z0-9._-]+$/.test(trimmed)) return true;
  if (/^https:\/\//i.test(trimmed)) return true;
  return false;
}

export function filterAudioUploads(items: GuestUploadItem[]): GuestUploadItem[] {
  return items
    .filter((item) => isAudioUpload(item.mimeType, item.url, item.originalName))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export function isTrackActiveOnInvitation(
  itemUrl: string,
  music: { mode: 'synthesized-chime' | 'external-url'; audioUrl?: string },
): boolean {
  if (music.mode !== 'external-url') return false;
  const activeUrl = (music.audioUrl || '').trim();
  return Boolean(activeUrl && activeUrl === itemUrl.trim());
}
