import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ImagePlus, QrCode } from 'lucide-react';
import { AutoScrollController } from '../components/shared/AutoScrollController';
import { GuestUploadModal } from '../components/shared/GuestUploadModal';
import { ShareAndQrModal } from '../components/shared/ShareAndQrModal';
import { InvitationPlaybackProvider } from '../context/InvitationPlaybackContext';
import { listGuestUploads } from '../services/mediaUpload';
import {
  DEFAULT_PLATFORM_SETTINGS,
  getPublishedInvitationBySlug,
  submitPublicRsvp,
} from '../services/repository';
import { getThemeComponent } from '../themes/registry';
import type {
  ActiveLanguage,
  Invitation,
  PlatformSettings,
  RsvpDraftInput,
  ThemeId,
} from '../types/invitation';
import { SHOWCASE_INVITATIONS } from '../data/showcaseCatalog';
import type { GuestUploadItem } from '../utils/mediaValidation';
import { resolveEffectiveHeroMedia } from '../utils/mediaPlacement';
import { resolveEffectiveInvitation, resolveEffectiveMusic } from '../utils/hostingExpiry';
import { mergeApprovedUploadsIntoGallery } from '../utils/showcaseAssets';
import {
  buildAbsoluteInvitationUrl,
  buildInvitationJsonLd,
  buildInvitationPath,
  resolveSeoDescription,
  resolveSeoTitle,
  shouldUseCleanRootUrl,
} from '../utils/urlPaths';

interface PublicInvitationPageProps {
  slug: string;
  onNavigate: (path: string) => void;
}

const JSON_LD_SCRIPT_ID = 'invitation-jsonld';

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string) {
  let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertJsonLdScript(data: Record<string, unknown>) {
  let script = document.getElementById(JSON_LD_SCRIPT_ID) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = JSON_LD_SCRIPT_ID;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

export function PublicInvitationPage({ slug, onNavigate }: PublicInvitationPageProps) {
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [guestUploads, setGuestUploads] = useState<GuestUploadItem[]>([]);
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [isFirestoreBacked, setIsFirestoreBacked] = useState(false);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeLanguage, setActiveLanguage] = useState<ActiveLanguage>('bilingual');
  const [qrOpen, setQrOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);

  const searchParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const guestNameParam = searchParams.get('guest') ?? undefined;
  const guestTokenParam = searchParams.get('invite') ?? undefined;
  const themeOverride = searchParams.get('theme') as ThemeId | null;
  const langParam = searchParams.get('lang') as ActiveLanguage | null;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setGuestUploads([]);

    getPublishedInvitationBySlug(slug)
      .then((res) => {
        if (!active) return;
        setInvitation(res.invitation);
        setSettings(res.settings);
        setIsFirestoreBacked(res.isFirestoreBacked);
        setIsPreviewMode(res.isAdminPreview);
        if (res.invitation) {
          const resolved = resolveEffectiveInvitation(res.invitation, SHOWCASE_INVITATIONS);
          const displayInv = resolved.invitation;
          setActiveLanguage(langParam || displayInv.primaryLanguage);

          // Personalized SEO, Open Graph, Twitter, canonical URL & Event JSON-LD
          const useCleanRoot = shouldUseCleanRootUrl(displayInv);
          const canonicalPath = buildInvitationPath(displayInv.slug, useCleanRoot);
          const canonicalUrl =
            typeof window !== 'undefined'
              ? buildAbsoluteInvitationUrl(window.location.origin, displayInv.slug, useCleanRoot)
              : canonicalPath;
          const title = resolveSeoTitle(displayInv);
          const desc = resolveSeoDescription(displayInv);
          const ogImage = displayInv.hero.heroImageUrl?.startsWith('http')
            ? displayInv.hero.heroImageUrl
            : '';

          document.title = title;
          upsertMetaTag('name', 'description', desc);
          upsertMetaTag('property', 'og:title', title);
          upsertMetaTag('property', 'og:description', desc);
          upsertMetaTag('property', 'og:url', canonicalUrl);
          upsertMetaTag('name', 'twitter:title', title);
          upsertMetaTag('name', 'twitter:description', desc);
          if (ogImage) {
            upsertMetaTag('property', 'og:image', ogImage);
            upsertMetaTag('name', 'twitter:image', ogImage);
          }
          upsertCanonicalLink(canonicalUrl);
          upsertJsonLdScript(buildInvitationJsonLd(displayInv, canonicalUrl));

          // If visited via a retired alias (e.g., old slug after rename), gently update the URL bar
          if (
            typeof window !== 'undefined' &&
            slug.toLowerCase() !== displayInv.slug.toLowerCase()
          ) {
            const nextUrl = `${canonicalPath}${window.location.search}${window.location.hash}`;
            window.history.replaceState({}, '', nextUrl);
          }

          // Only merge couple/guest uploads while within the active hosting window
          if (!resolved.wasResetToDefault) {
            listGuestUploads(res.invitation.id, false)
              .then((items) => {
                if (active) setGuestUploads(items);
              })
              .catch(() => {
                if (active) setGuestUploads([]);
              });
          }
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load invitation.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      document.getElementById(JSON_LD_SCRIPT_ID)?.remove();
    };
  }, [slug, langParam]);

  const effectiveInvitation = useMemo(() => {
    if (!invitation) return null;
    const { invitation: baseInv, wasResetToDefault } = resolveEffectiveInvitation(
      invitation,
      SHOWCASE_INVITATIONS,
    );
    if (wasResetToDefault) return baseInv;

    const mergedHero = resolveEffectiveHeroMedia(baseInv.hero, guestUploads);
    const mergedGallery = mergeApprovedUploadsIntoGallery(
      baseInv.gallery,
      guestUploads,
      baseInv.id,
    );
    const mergedMusic = resolveEffectiveMusic(baseInv.music, guestUploads);
    if (
      mergedHero === baseInv.hero &&
      mergedGallery === baseInv.gallery &&
      mergedMusic === baseInv.music
    ) {
      return baseInv;
    }
    return { ...baseInv, hero: mergedHero, gallery: mergedGallery, music: mergedMusic };
  }, [invitation, guestUploads]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F4] text-stone-700">
        <div className="text-center">
          <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-stone-300 border-t-stone-800" />
          <p className="mt-3 text-xs tracking-widest uppercase">Loading Invitation</p>
        </div>
      </div>
    );
  }

  if (error || !effectiveInvitation) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F4] px-6 text-stone-900">
        <div className="max-w-md rounded-xl border border-stone-200 bg-white p-8 text-center">
          <h1 className="font-cormorant text-3xl font-semibold">Invitation Not Found</h1>
          <p className="mt-2 text-sm text-stone-600">
            {error || `No published invitation was found at /${slug}.`}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-stone-900 px-5 py-2.5 text-xs font-medium text-white hover:bg-stone-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Platform</span>
          </button>
        </div>
      </div>
    );
  }

  const effectiveThemeId = themeOverride || effectiveInvitation.themeId;
  const ThemeComponent = getThemeComponent(effectiveThemeId);

  const matchedGuestLink = guestTokenParam
    ? effectiveInvitation.guestLinks.find((g) => g.token === guestTokenParam)
    : undefined;
  const resolvedGuestName = guestNameParam || matchedGuestLink?.guestName;

  const handleRsvp = (draft: RsvpDraftInput) =>
    submitPublicRsvp(effectiveInvitation, draft, isFirestoreBacked);

  return (
    <InvitationPlaybackProvider>
      <div className="relative pb-20 sm:pb-0">
        {isPreviewMode && (
          <div
            role="status"
            className="flex items-center justify-center bg-amber-900 px-4 py-2 text-center text-xs font-medium text-amber-50"
          >
            Preview mode — This invitation is currently {effectiveInvitation.status} and hidden from public guests.
          </div>
        )}

        <ThemeComponent
          invitation={effectiveInvitation}
          activeLanguage={activeLanguage}
          onChangeLanguage={setActiveLanguage}
          guestNameParam={resolvedGuestName}
          guestTokenParam={guestTokenParam}
          onSubmitRsvp={handleRsvp}
        />

        {/* Mobile: thumb-friendly bottom bar with safe area; Desktop: floating corner dock */}
        <div
          aria-label="Quick invitation actions"
          className="fixed bottom-0 inset-x-0 z-40 border-t border-stone-200/90 bg-white/92 backdrop-blur-md px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(28,25,23,0.06)] sm:bottom-4 sm:left-auto sm:right-4 sm:border-t-0 sm:bg-transparent sm:p-0 sm:shadow-none sm:backdrop-blur-none sm:pointer-events-none"
        >
          <div className="mx-auto grid max-w-md grid-cols-3 gap-2 sm:mx-0 sm:flex sm:max-w-none sm:items-center sm:justify-end sm:gap-2 sm:pointer-events-auto">
            <AutoScrollController
              musicEnabled={effectiveInvitation.music.enabled}
              suspended={uploadOpen || qrOpen}
            />

            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              aria-label="Upload photos or videos from your device"
              className="inline-flex min-h-[44px] sm:min-h-0 items-center justify-center gap-1.5 rounded-xl sm:rounded-full border border-[#7E1D1B]/30 bg-[#7E1D1B] px-3 sm:px-3.5 py-2 text-xs font-semibold sm:font-medium text-white shadow-sm sm:shadow-md transition hover:bg-[#641513] active:scale-[0.98] whitespace-nowrap"
            >
              <ImagePlus className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" />
              <span className="sm:hidden">Upload</span>
              <span className="hidden sm:inline">Upload Media</span>
            </button>

            {settings.allowPublicShareButton ? (
              <button
                type="button"
                onClick={() => setQrOpen(true)}
                aria-label="Share invitation and open QR code"
                className="inline-flex min-h-[44px] sm:min-h-0 items-center justify-center gap-1.5 rounded-xl sm:rounded-full border border-stone-300/90 bg-white px-3 sm:px-3.5 py-2 text-xs font-semibold sm:font-medium text-stone-900 shadow-sm sm:shadow-md transition hover:bg-stone-50 active:scale-[0.98] whitespace-nowrap"
              >
                <QrCode className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" />
                <span className="sm:hidden">Share &amp; QR</span>
                <span className="hidden sm:inline">QR &amp; Share</span>
              </button>
            ) : (
              <div className="sm:hidden" />
            )}
          </div>
        </div>

        <GuestUploadModal
          invitation={effectiveInvitation}
          open={uploadOpen}
          onClose={() => setUploadOpen(false)}
          onUploaded={(savedItem) => {
            setGuestUploads((prev) => [
              savedItem,
              ...prev.filter((u) => u.id !== savedItem.id),
            ]);
          }}
          defaultUploaderName={resolvedGuestName || ''}
          activeLanguage={activeLanguage}
        />

        {settings.allowPublicShareButton && (
          <ShareAndQrModal
            invitation={effectiveInvitation}
            open={qrOpen}
            onClose={() => setQrOpen(false)}
            initialGuestName={resolvedGuestName}
            initialGuestToken={guestTokenParam}
          />
        )}
      </div>
    </InvitationPlaybackProvider>
  );
}
