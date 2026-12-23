import type { Invitation } from '../types/invitation';
import {
  isBrowserRenderableImageUrl,
  type GuestUploadItem,
  type UploadPlacement,
} from './mediaValidation';

export interface UploadPlacementOption {
  id: Exclude<UploadPlacement, 'music' | 'file'>;
  label: string;
  shortLabel: string;
  description: string;
}

export const VISUAL_PLACEMENT_OPTIONS: UploadPlacementOption[] = [
  {
    id: 'hero',
    label: 'Hero Cover',
    shortLabel: 'Hero',
    description: 'Main opening photo or looping video',
  },
  {
    id: 'secondary',
    label: 'Venue / Feature',
    shortLabel: 'Venue',
    description: 'Secondary spotlight photo or clip',
  },
  {
    id: 'gallery',
    label: 'Gallery',
    shortLabel: 'Gallery',
    description: 'Shared photo & video gallery grid',
  },
  {
    id: 'story',
    label: 'Our Story',
    shortLabel: 'Story',
    description: 'Love story & milestone moments',
  },
  {
    id: 'events',
    label: 'Ceremonies',
    shortLabel: 'Events',
    description: 'Events & celebration highlights',
  },
];

export const UPLOAD_PLACEMENT_LABELS: Record<UploadPlacement, string> = {
  hero: 'Hero Cover',
  secondary: 'Venue / Feature',
  gallery: 'Gallery',
  story: 'Our Story',
  events: 'Ceremonies',
  music: 'Page Music',
  file: 'File',
};

const VALID_PLACEMENTS = new Set<UploadPlacement>([
  'hero',
  'secondary',
  'gallery',
  'story',
  'events',
  'music',
  'file',
]);

const VIDEO_URL_EXTS = new Set(['mp4', 'm4v', 'webm', 'mov', 'ogv']);

export function isValidUploadPlacement(value: unknown): value is UploadPlacement {
  return typeof value === 'string' && VALID_PLACEMENTS.has(value as UploadPlacement);
}

export function normalizeUploadPlacement(
  value: unknown,
  fallback: UploadPlacement = 'gallery',
): UploadPlacement {
  return isValidUploadPlacement(value) ? value : fallback;
}

export function isVideoMediaUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (/^data:video\//i.test(trimmed)) return true;
  const clean = trimmed.split(/[?#]/)[0];
  const dotIdx = clean.lastIndexOf('.');
  if (dotIdx === -1) return false;
  const ext = clean.slice(dotIdx + 1).toLowerCase();
  return VIDEO_URL_EXTS.has(ext);
}

function isPreviewableUpload(item: GuestUploadItem): boolean {
  return (
    item.status === 'approved' &&
    (item.mediaType === 'video' ||
      (item.mediaType === 'image' && isBrowserRenderableImageUrl(item.url)))
  );
}

/**
 * Resolves live hero & secondary/venue media overrides from approved uploads that
 * users explicitly assigned to `hero` or `secondary`.
 */
export function resolveEffectiveHeroMedia(
  baseHero: Invitation['hero'],
  guestUploads: GuestUploadItem[],
): Invitation['hero'] {
  if (!guestUploads.length) return baseHero;

  const eligible = guestUploads
    .filter(isPreviewableUpload)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  const heroOverride = eligible.find((u) => u.placement === 'hero');
  const secondaryOverride = eligible.find((u) => u.placement === 'secondary');

  if (!heroOverride && !secondaryOverride) return baseHero;

  return {
    ...baseHero,
    ...(heroOverride ? { heroImageUrl: heroOverride.url } : {}),
    ...(secondaryOverride ? { secondaryImageUrl: secondaryOverride.url } : {}),
  };
}
