import { useState } from 'react';
import {
  Check,
  ExternalLink,
  Film,
  ImagePlus,
  Loader2,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { SHOWCASE_INVITATIONS, THEME_DESCRIPTORS } from '../../data/showcaseCatalog';
import { saveInvitationToFirestore } from '../../services/repository';
import { uploadMediaFile } from '../../services/mediaUpload';
import type { GalleryItem, Invitation } from '../../types/invitation';
import {
  countCustomizedPages,
  countInvitationAiDefaultSlots,
  invitationUsesAiDefaults,
  isAiDefaultAsset,
  mergeInvitationsWithShowcase,
} from '../../utils/showcaseAssets';
import { buildInvitationPath, shouldUseCleanRootUrl } from '../../utils/urlPaths';

interface SiteImagesManagerProps {
  invitations: Invitation[];
  currentUserUid: string;
  onInvitationSaved: (saved: Invitation) => void;
  onOpenPage: (slug: string) => void;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

type FilterMode = 'all' | 'ai-default' | 'custom';

function getThemeName(themeId: Invitation['themeId']): string {
  return THEME_DESCRIPTORS.find((t) => t.id === themeId)?.name ?? themeId;
}

function getShowcaseDefault(slug: string): Invitation | undefined {
  return SHOWCASE_INVITATIONS.find((item) => item.slug === slug);
}

export function SiteImagesManager({
  invitations,
  currentUserUid,
  onInvitationSaved,
  onOpenPage,
  onNotify,
  onError,
}: SiteImagesManagerProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [urlDrafts, setUrlDrafts] = useState<Record<string, string>>({});

  const mergedPages = mergeInvitationsWithShowcase(invitations, SHOWCASE_INVITATIONS);
  const { customized, total } = countCustomizedPages(mergedPages);
  const aiPageCount = total - customized;

  const visiblePages = mergedPages.filter((inv) => {
    const usesAi = invitationUsesAiDefaults(inv);
    if (filter === 'ai-default') return usesAi;
    if (filter === 'custom') return !usesAi;
    return true;
  });

  const persistInvitation = async (next: Invitation, successMessage: string) => {
    const toSave: Invitation = {
      ...next,
      ownerId: next.ownerId && next.ownerId !== 'showcase' ? next.ownerId : currentUserUid,
      updatedAt: new Date().toISOString(),
    };
    await saveInvitationToFirestore(toSave);
    onInvitationSaved(toSave);
    onNotify(successMessage);
  };

  const handleReplaceHeroOrSecondary = async (
    inv: Invitation,
    slot: 'hero' | 'secondary',
    file: File,
  ) => {
    const key = `${inv.id}-${slot}`;
    setBusyKey(key);
    try {
      const uploaded = await uploadMediaFile(file, {
        allowVideo: false,
        allowAnyFile: false,
        maxInlineChars: 95_000,
      });
      if (uploaded.mediaType !== 'image') {
        onError('Please choose an image file (JPG, PNG, WebP, GIF, AVIF, etc.) for this photo slot.');
        return;
      }
      const next: Invitation = {
        ...inv,
        hero:
          slot === 'hero'
            ? { ...inv.hero, heroImageUrl: uploaded.url }
            : { ...inv.hero, secondaryImageUrl: uploaded.url },
      };
      await persistInvitation(
        next,
        `Updated ${slot === 'hero' ? 'Hero' : 'Venue / Secondary'} photo for ${inv.couple.partner1.en} & ${inv.couple.partner2.en}. It is now live on both the homepage and ${buildInvitationPath(inv.slug, shouldUseCleanRootUrl(inv))}.`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not update photo.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleApplyUrlSlot = async (inv: Invitation, slot: 'hero' | 'secondary') => {
    const key = `${inv.id}-${slot}`;
    const value = (urlDrafts[key] ?? '').trim();
    if (!value) return;
    setBusyKey(key);
    try {
      const next: Invitation = {
        ...inv,
        hero:
          slot === 'hero'
            ? { ...inv.hero, heroImageUrl: value }
            : { ...inv.hero, secondaryImageUrl: value },
      };
      await persistInvitation(
        next,
        `Saved ${slot === 'hero' ? 'Hero' : 'Venue / Secondary'} photo URL for ${inv.couple.partner1.en} & ${inv.couple.partner2.en}.`,
      );
      setUrlDrafts((prev) => ({ ...prev, [key]: '' }));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not save photo URL.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleResetSlot = async (inv: Invitation, slot: 'hero' | 'secondary') => {
    const fallback = getShowcaseDefault(inv.slug);
    if (!fallback) return;
    const key = `${inv.id}-${slot}`;
    setBusyKey(key);
    try {
      const next: Invitation = {
        ...inv,
        hero:
          slot === 'hero'
            ? { ...inv.hero, heroImageUrl: fallback.hero.heroImageUrl }
            : { ...inv.hero, secondaryImageUrl: fallback.hero.secondaryImageUrl },
      };
      await persistInvitation(
        next,
        `Restored default ${slot === 'hero' ? 'Hero' : 'Venue'} image for ${inv.couple.partner1.en} & ${inv.couple.partner2.en}.`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not reset image.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleUploadGalleryFrame = async (
    inv: Invitation,
    file: File,
    replaceIndex?: number,
  ) => {
    const key =
      replaceIndex !== undefined ? `${inv.id}-gal-${replaceIndex}` : `${inv.id}-gal-add`;
    setBusyKey(key);
    try {
      const uploaded = await uploadMediaFile(file, {
        allowVideo: true,
        allowAnyFile: false,
        maxInlineChars: 360_000,
      });
      if (uploaded.mediaType === 'file') {
        onError('Gallery frames support photos and videos.');
        return;
      }
      const nextGallery = [...inv.gallery];
      if (replaceIndex !== undefined && nextGallery[replaceIndex]) {
        nextGallery[replaceIndex] = {
          ...nextGallery[replaceIndex],
          url: uploaded.url,
          mediaType: uploaded.mediaType,
        };
      } else {
        const created: GalleryItem = {
          id: `gal-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          invitationId: inv.id,
          url: uploaded.url,
          mediaType: uploaded.mediaType,
          caption: { en: file.name.replace(/\.[^.]+$/, ''), ne: '' },
          sortOrder: nextGallery.length + 1,
        };
        nextGallery.push(created);
      }
      await persistInvitation(
        { ...inv, gallery: nextGallery },
        replaceIndex !== undefined
          ? `Replaced gallery item on ${inv.couple.partner1.en} & ${inv.couple.partner2.en}.`
          : `Added new ${uploaded.mediaType} to ${inv.couple.partner1.en} & ${inv.couple.partner2.en}.`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gallery upload failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteGalleryFrame = async (inv: Invitation, itemId: string) => {
    const key = `${inv.id}-del-${itemId}`;
    setBusyKey(key);
    try {
      const nextGallery = inv.gallery
        .filter((g) => g.id !== itemId)
        .map((g, i) => ({ ...g, sortOrder: i + 1 }));
      await persistInvitation(
        { ...inv, gallery: nextGallery },
        `Removed gallery item from ${inv.couple.partner1.en} & ${inv.couple.partner2.en}.`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not delete gallery item.');
    } finally {
      setBusyKey(null);
    }
  };

  const progressPct = total > 0 ? Math.round((customized / total) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* Header Summary Card */}
      <div className="rounded-xl border border-stone-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="font-cormorant text-2xl font-semibold text-stone-900">
              Page Images &amp; AI Photo Replacement
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-stone-600">
              Upload your own photos directly into any page&apos;s Hero, Venue / Secondary, and Gallery
              slots. Every change auto-saves and immediately replaces the AI-generated placeholder
              images on both the homepage showcase and the live wedding page.
            </p>
          </div>
          <div className="min-w-[200px] rounded-lg border border-stone-200 bg-stone-50 px-4 py-3">
            <div className="flex items-center justify-between text-xs font-medium text-stone-700">
              <span>Pages Customized</span>
              <span className="font-mono-tabular font-semibold text-stone-900">
                {customized} / {total}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
              <div
                className="h-full rounded-full bg-[#7E1D1B] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-stone-100 pt-4">
          {(
            [
              { id: 'all', label: `All Pages (${total})` },
              { id: 'ai-default', label: `Using AI Defaults (${aiPageCount})` },
              { id: 'custom', label: `Fully Customized (${customized})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                filter === tab.id
                  ? 'bg-stone-900 text-white'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Page Cards */}
      {visiblePages.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-stone-600">
          No pages match this filter.
        </div>
      ) : (
        <div className="space-y-5">
          {visiblePages.map((inv) => {
            const aiSlotsRemaining = countInvitationAiDefaultSlots(inv);
            const fallback = getShowcaseDefault(inv.slug);
            const heroIsAi = isAiDefaultAsset(inv.hero.heroImageUrl);
            const secIsAi = isAiDefaultAsset(inv.hero.secondaryImageUrl);
            const heroBusy = busyKey === `${inv.id}-hero`;
            const secBusy = busyKey === `${inv.id}-secondary`;
            const addGalBusy = busyKey === `${inv.id}-gal-add`;

            return (
              <section
                key={inv.slug}
                className="rounded-xl border border-stone-200 bg-white p-5 shadow-2xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-cormorant text-xl font-semibold text-stone-900">
                        {inv.couple.partner1.en} &amp; {inv.couple.partner2.en}
                      </h3>
                      {aiSlotsRemaining > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-900">
                          <Sparkles className="h-3 w-3" />
                          {aiSlotsRemaining} AI {aiSlotsRemaining === 1 ? 'image' : 'images'} left
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                          <Check className="h-3 w-3" />
                          All Custom Photos
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-stone-500">
                      {getThemeName(inv.themeId)} ·{' '}
                      <span className="font-mono-tabular">
                        {buildInvitationPath(inv.slug, shouldUseCleanRootUrl(inv))}
                      </span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenPage(inv.slug)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                  >
                    <span>Open Live Page</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Primary Slots: Hero & Secondary/Venue */}
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {(
                    [
                      {
                        slot: 'hero' as const,
                        label: 'Hero Photograph',
                        url: inv.hero.heroImageUrl,
                        isAi: heroIsAi,
                        busy: heroBusy,
                      },
                      {
                        slot: 'secondary' as const,
                        label: 'Secondary / Venue Photograph',
                        url: inv.hero.secondaryImageUrl,
                        isAi: secIsAi,
                        busy: secBusy,
                      },
                    ] as const
                  ).map(({ slot, label, url, isAi, busy }) => {
                    const draftKey = `${inv.id}-${slot}`;
                    const canReset = Boolean(
                      fallback &&
                        url !==
                          (slot === 'hero'
                            ? fallback.hero.heroImageUrl
                            : fallback.hero.secondaryImageUrl),
                    );
                    return (
                      <div
                        key={slot}
                        className="flex flex-col gap-3 rounded-lg border border-stone-200 bg-stone-50/70 p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-stone-800">{label}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                              isAi
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-emerald-100 text-emerald-900'
                            }`}
                          >
                            {isAi ? 'AI Default' : 'Custom'}
                          </span>
                        </div>

                        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-md border border-stone-200 bg-stone-200">
                          {url ? (
                            <img
                              src={url}
                              alt={`${inv.couple.partner1.en} ${label}`}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-xs text-stone-500">
                              No image set
                            </div>
                          )}
                          {busy && (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-xs font-medium text-white">
                              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                              Uploading &amp; saving...
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#7E1D1B] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#641513]">
                            <Upload className="h-3.5 w-3.5" />
                            <span>Upload &amp; Replace</span>
                            <input
                              type="file"
                              accept="image/*"
                              disabled={busy}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleReplaceHeroOrSecondary(inv, slot, file);
                                e.target.value = '';
                              }}
                              className="sr-only"
                            />
                          </label>
                          {canReset && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleResetSlot(inv, slot)}
                              className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>Reset</span>
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <input
                            type="url"
                            value={urlDrafts[draftKey] ?? ''}
                            onChange={(e) =>
                              setUrlDrafts((prev) => ({ ...prev, [draftKey]: e.target.value }))
                            }
                            placeholder="Or paste image URL..."
                            className="flex-1 rounded-md border border-stone-300 bg-white px-2.5 py-1 text-xs"
                          />
                          <button
                            type="button"
                            disabled={busy || !(urlDrafts[draftKey] ?? '').trim()}
                            onClick={() => handleApplyUrlSlot(inv, slot)}
                            className="rounded-md border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-800 hover:bg-stone-100 disabled:opacity-50"
                          >
                            Apply
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Gallery Strip */}
                <div className="mt-5 border-t border-stone-100 pt-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-stone-800">
                      Gallery Photos &amp; Videos ({inv.gallery.length})
                    </span>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50">
                      {addGalBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ImagePlus className="h-3.5 w-3.5" />
                      )}
                      <span>Add Photo / Video</span>
                      <input
                        type="file"
                        accept="image/*,video/*"
                        disabled={addGalBusy}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleUploadGalleryFrame(inv, file);
                          e.target.value = '';
                        }}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  {inv.gallery.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-stone-300 py-5 text-center text-xs text-stone-500">
                      No gallery items yet. Upload a photo or video above.
                    </p>
                  ) : (
                    <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                      {inv.gallery.map((item, idx) => {
                        const isAi = isAiDefaultAsset(item.url);
                        const itemBusy =
                          busyKey === `${inv.id}-gal-${idx}` ||
                          busyKey === `${inv.id}-del-${item.id}`;
                        return (
                          <div
                            key={item.id}
                            className="flex flex-col gap-1.5 rounded-lg border border-stone-200 bg-stone-50 p-2"
                          >
                            <div className="relative aspect-[4/3] overflow-hidden rounded bg-stone-900">
                              {item.mediaType === 'video' ? (
                                <>
                                  <video
                                    src={item.url}
                                    muted
                                    playsInline
                                    preload="metadata"
                                    className="h-full w-full object-cover"
                                  />
                                  <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-0.5 rounded bg-black/70 px-1 py-0.5 text-[9px] text-white">
                                    <Film className="h-2.5 w-2.5" /> Video
                                  </span>
                                </>
                              ) : (
                                <img
                                  src={item.url}
                                  alt={item.caption.en || `Gallery item ${idx + 1}`}
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover"
                                />
                              )}
                              <span
                                className={`absolute right-1.5 top-1.5 rounded px-1 py-0.5 text-[9px] font-semibold ${
                                  isAi
                                    ? 'bg-amber-100/95 text-amber-950'
                                    : 'bg-emerald-100/95 text-emerald-950'
                                }`}
                              >
                                {isAi ? 'AI' : 'Custom'}
                              </span>
                              {itemBusy && (
                                <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-white">
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                </div>
                              )}
                            </div>

                            <div className="flex items-center justify-between gap-1">
                              <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded border border-stone-300 bg-white px-2 py-1 text-[10px] font-medium text-stone-700 hover:bg-stone-100">
                                <Upload className="h-2.5 w-2.5" />
                                <span>Replace</span>
                                <input
                                  type="file"
                                  accept="image/*,video/*"
                                  disabled={itemBusy}
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) handleUploadGalleryFrame(inv, file, idx);
                                    e.target.value = '';
                                  }}
                                  className="sr-only"
                                />
                              </label>
                              <button
                                type="button"
                                disabled={itemBusy}
                                onClick={() => handleDeleteGalleryFrame(inv, item.id)}
                                aria-label={`Delete gallery item ${idx + 1}`}
                                className="rounded border border-rose-200 bg-white p-1 text-rose-700 hover:bg-rose-50"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
