import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ImagePlus, Images, QrCode, ShieldAlert } from 'lucide-react';
import { GuestUploadModal } from '../components/shared/GuestUploadModal';
import { ShareAndQrModal } from '../components/shared/ShareAndQrModal';
import { listGuestUploads } from '../services/mediaUpload';
import {
  checkIsCurrentUserAdmin,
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
import type { GuestUploadItem } from '../utils/mediaValidation';
import { mergeApprovedUploadsIntoGallery } from '../utils/showcaseAssets';

interface PublicInvitationPageProps {
  slug: string;
  onNavigate: (path: string) => void;
}

function updateMetaTag(selector: string, content: string) {
  const el = document.querySelector(selector);
  if (el) {
    el.setAttribute('content', content);
  }
}

export function PublicInvitationPage({ slug, onNavigate }: PublicInvitationPageProps) {
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [guestUploads, setGuestUploads] = useState<GuestUploadItem[]>([]);
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [isFirestoreBacked, setIsFirestoreBacked] = useState(false);
  const [isAdminPreview, setIsAdminPreview] = useState(false);
  const [isSignedInAdmin, setIsSignedInAdmin] = useState(false);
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
        setIsAdminPreview(res.isAdminPreview);
        if (res.invitation) {
          setActiveLanguage(langParam || res.invitation.primaryLanguage);

          // Personalized Open Graph & page metadata
          const title = `${res.invitation.couple.partner1.en} & ${res.invitation.couple.partner2.en} — Wedding Invitation`;
          const desc = res.invitation.hero.invitationWording.en || res.invitation.hero.headline.en;
          document.title = title;
          updateMetaTag('meta[name="description"]', desc);
          updateMetaTag('meta[property="og:title"]', title);
          updateMetaTag('meta[property="og:description"]', desc);

          // Load approved guest/client photo & video uploads to show live in the page gallery
          listGuestUploads(res.invitation.id, false)
            .then((items) => {
              if (active) setGuestUploads(items);
            })
            .catch(() => {
              if (active) setGuestUploads([]);
            });

          checkIsCurrentUserAdmin()
            .then((flag) => {
              if (active) setIsSignedInAdmin(flag);
            })
            .catch(() => {
              if (active) setIsSignedInAdmin(false);
            });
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
    };
  }, [slug, langParam]);

  const effectiveInvitation = useMemo(() => {
    if (!invitation) return null;
    const mergedGallery = mergeApprovedUploadsIntoGallery(
      invitation.gallery,
      guestUploads,
      invitation.id,
    );
    if (mergedGallery === invitation.gallery) return invitation;
    return { ...invitation, gallery: mergedGallery };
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
            {error || `No published invitation was found at /i/${slug}.`}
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
    <div className="relative">
      {isAdminPreview && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-center gap-3 bg-amber-900 px-4 py-2 text-xs text-amber-50"
        >
          <span className="inline-flex items-center gap-1.5 font-medium">
            <ShieldAlert className="h-3.5 w-3.5" />
            Admin Preview — This invitation is currently {effectiveInvitation.status} and hidden from public guests.
          </span>
          <button
            type="button"
            onClick={() => onNavigate('/admin?tab=images')}
            className="rounded border border-amber-200/50 px-2.5 py-0.5 text-[11px] font-semibold hover:bg-amber-800"
          >
            Edit Page Photos
          </button>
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

      <div className="fixed bottom-4 right-4 z-40 flex flex-wrap items-center justify-end gap-2">
        {isSignedInAdmin && (
          <button
            type="button"
            onClick={() => onNavigate('/admin?tab=images')}
            aria-label="Edit hero, venue, and gallery images in Admin Studio"
            className="inline-flex items-center gap-1.5 rounded-full border border-stone-300/80 bg-stone-900/90 px-3.5 py-2 text-xs font-medium text-white shadow-md backdrop-blur-sm transition hover:bg-stone-950 hover:shadow-lg"
          >
            <Images className="h-3.5 w-3.5" />
            <span>Edit Photos</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          aria-label="Upload photos or videos from your device"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#7E1D1B]/30 bg-[#7E1D1B] px-3.5 py-2 text-xs font-medium text-white shadow-md transition hover:bg-[#641513] hover:shadow-lg"
        >
          <ImagePlus className="h-3.5 w-3.5" />
          <span>Upload Media</span>
        </button>

        {settings.allowPublicShareButton && (
          <button
            type="button"
            onClick={() => setQrOpen(true)}
            aria-label="Share invitation and open QR code"
            className="inline-flex items-center gap-1.5 rounded-full border border-stone-300/80 bg-white/95 px-3.5 py-2 text-xs font-medium text-stone-900 shadow-md backdrop-blur-sm transition hover:bg-white hover:shadow-lg"
          >
            <QrCode className="h-3.5 w-3.5" />
            <span>QR &amp; Share</span>
          </button>
        )}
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
  );
}
