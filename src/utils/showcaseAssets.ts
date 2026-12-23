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
 * Merge Firestore-persisted invitations with bundled showcase demos by id, slug, or alias.
 * Any Firestore document matching a showcase demo overrides it without leaving a duplicate
 * entry when the couple customizes their manual URL slug.
 */
export function mergeInvitationsWithShowcase(
  firestoreInvitations: Invitation[],
  showcaseInvitations: Invitation[],
): Invitation[] {
  const byId = new Map<string, Invitation>();
  const bySlug = new Map<string, Invitation>();
  const byAlias = new Map<string, Invitation>();

  for (const inv of firestoreInvitations) {
    byId.set(inv.id, inv);
    bySlug.set(inv.slug, inv);
    for (const alias of inv.urlAliases ?? []) {
      const normalized = alias.trim();
      if (normalized && !byAlias.has(normalized)) {
        byAlias.set(normalized, inv);
      }
    }
  }

  const ordered: Invitation[] = [];
  const includedIds = new Set<string>();
  const includedSlugs = new Set<string>();

  for (const demo of showcaseInvitations) {
    const override =
      byId.get(demo.id) ?? bySlug.get(demo.slug) ?? byAlias.get(demo.slug);
    const chosen = override ?? demo;

    if (!includedIds.has(chosen.id) && !includedSlugs.has(chosen.slug)) {
      ordered.push(chosen);
      includedIds.add(chosen.id);
      includedSlugs.add(chosen.slug);
    }
    includedIds.add(demo.id);
    includedSlugs.add(demo.slug);
  }

  for (const inv of firestoreInvitations) {
    if (!includedIds.has(inv.id) && !includedSlugs.has(inv.slug)) {
      ordered.push(inv);
      includedIds.add(inv.id);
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
    if (upload.placement === 'hero' || upload.placement === 'secondary') continue;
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
