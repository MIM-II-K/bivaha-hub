import type { GalleryItem, Invitation } from '../types/invitation';
import { isBrowserRenderableImageUrl, type GuestUploadItem } from './mediaValidation';

export const AI_DEFAULT_ASSET_PREFIX = '/src/assets/images/';

export function isAiDefaultAsset(url: string | undefined | null): boolean {
  if (!url) return false;
  return url.trim().startsWith(AI_DEFAULT_ASSET_PREFIX);
}

export function invitationUsesAiDefaults(inv: Invitation): boolean {
  if (isAiDefaultAsset(inv.hero.heroImageUrl)) return true;
  if (isAiDefaultAsset(inv.hero.secondaryImageUrl)) return true;
  return inv.gallery.some((g) => isAiDefaultAsset(g.url));
}

export function countInvitationAiDefaultSlots(inv: Invitation): number {
  let count = 0;
  if (isAiDefaultAsset(inv.hero.heroImageUrl)) count += 1;
  if (isAiDefaultAsset(inv.hero.secondaryImageUrl)) count += 1;
  count += inv.gallery.filter((g) => isAiDefaultAsset(g.url)).length;
  return count;
}

/**
 * Merge Firestore-persisted invitations with bundled showcase demos by slug.
 * Any Firestore document with the same slug overrides the showcase template.
 */
export function mergeInvitationsWithShowcase(
  firestoreInvitations: Invitation[],
  showcaseInvitations: Invitation[],
): Invitation[] {
  const bySlug = new Map<string, Invitation>();
  for (const inv of firestoreInvitations) {
    bySlug.set(inv.slug, inv);
  }

  const ordered: Invitation[] = [];
  const includedSlugs = new Set<string>();

  for (const demo of showcaseInvitations) {
    const override = bySlug.get(demo.slug);
    ordered.push(override ?? demo);
    includedSlugs.add(demo.slug);
  }

  for (const inv of firestoreInvitations) {
    if (!includedSlugs.has(inv.slug)) {
      ordered.push(inv);
      includedSlugs.add(inv.slug);
    }
  }

  return ordered;
}

export function countCustomizedPages(invitations: Invitation[]): {
  customized: number;
  total: number;
} {
  const customized = invitations.filter((inv) => !invitationUsesAiDefaults(inv)).length;
  return { customized, total: invitations.length };
}

/**
 * Merge approved, browser-renderable client/guest photo & video uploads directly into
 * the invitation page gallery, deduplicating by URL so promoted items never appear twice.
 */
export function mergeApprovedUploadsIntoGallery(
  gallery: GalleryItem[],
  uploads: GuestUploadItem[],
  invitationId: string,
): GalleryItem[] {
  if (!uploads.length) return gallery;

  const existingUrls = new Set(gallery.map((item) => item.url.trim()));
  const extras: GalleryItem[] = [];

  for (const upload of uploads) {
    if (upload.status !== 'approved') continue;
    const isPreviewableVideo = upload.mediaType === 'video';
    const isPreviewableImage =
      upload.mediaType === 'image' && isBrowserRenderableImageUrl(upload.url);
    if (!isPreviewableVideo && !isPreviewableImage) continue;

    const trimmedUrl = upload.url.trim();
    if (!trimmedUrl || existingUrls.has(trimmedUrl)) continue;
    existingUrls.add(trimmedUrl);

    const captionEn = [
      upload.caption.en || upload.originalName || '',
      upload.uploaderName ? `Shared by ${upload.uploaderName}` : '',
    ]
      .filter(Boolean)
      .join(' — ');

    extras.push({
      id: `guest-${upload.id}`,
      invitationId,
      url: upload.url,
      mediaType: isPreviewableVideo ? 'video' : 'image',
      caption: {
        en: captionEn || 'Shared wedding moment',
        ne: upload.caption.ne || '',
      },
      sortOrder: gallery.length + extras.length + 1,
    });
  }

  return extras.length ? [...gallery, ...extras] : gallery;
}
