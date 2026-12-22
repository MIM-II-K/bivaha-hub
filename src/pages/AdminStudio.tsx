import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  Download,
  ExternalLink,
  Images,
  LogOut,
  Music,
  Plus,
  QrCode,
  RefreshCw,
  Save,
  Settings,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { SHOWCASE_INVITATIONS, THEME_DESCRIPTORS } from '../data/showcaseCatalog';
import { auth, signInAdminWithGoogle, signOutAdmin } from '../lib/firebase';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  checkIsCurrentUserAdmin,
  createAdminRsvp,
  DEFAULT_PLATFORM_SETTINGS,
  deleteInvitationFromFirestore,
  deleteRsvpFromFirestore,
  fetchPlatformSettings,
  listAdminInvitations,
  listAllRsvpsForAdmin,
  listRsvpsForInvitation,
  saveInvitationToFirestore,
  savePlatformSettings,
  syncShowcaseDemosToFirestore,
  updateRsvpInFirestore,
} from '../services/repository';
import { ShareAndQrModal } from '../components/shared/ShareAndQrModal';
import { MediaDropzone } from '../components/shared/MediaDropzone';
import { ShareGuestsPanel } from '../components/admin/ShareGuestsPanel';
import { PlatformControlPanel } from '../components/admin/PlatformControlPanel';
import { AllRsvpsPanel, type MasterRsvpRow } from '../components/admin/AllRsvpsPanel';
import { StoryTabPanel } from '../components/admin/StoryTabPanel';
import { VenueSettingsTabPanel } from '../components/admin/VenueSettingsTabPanel';
import { GuestUploadsManager } from '../components/admin/GuestUploadsManager';
import { SiteAudioManager } from '../components/admin/SiteAudioManager';
import { SiteImagesManager } from '../components/admin/SiteImagesManager';
import { CustomUrlSeoCard } from '../components/admin/CustomUrlSeoCard';
import {
  createGuestUploadRecord,
  ensureCompactImageUrl,
  uploadMediaFile,
} from '../services/mediaUpload';
import { applyDefaultReset, resolveHostingStatus } from '../utils/hostingExpiry';
import {
  buildInvitationPath,
  getCustomSlugValidationError,
  isSlugConflicting,
  mergeAliasOnSlugChange,
  shouldUseCleanRootUrl,
} from '../utils/urlPaths';
import { getThemeComponent } from '../themes/registry';
import type {
  ActiveLanguage,
  AttendanceStatus,
  GalleryItem,
  GuestLinkEntry,
  Invitation,
  InvitationStatus,
  PlatformSettings,
  RsvpSubmission,
  ThemeId,
  WeddingEvent,
} from '../types/invitation';
import { serializeRsvpsToCsv } from '../utils/csv';
import { isValidCustomDomain, normalizeSlug } from '../utils/validation';

interface AdminStudioProps {
  onNavigate: (path: string) => void;
}

type StudioSection = 'invitations' | 'images' | 'audio' | 'all-rsvps' | 'platform';
type EditorTab = 'content' | 'story' | 'events' | 'gallery' | 'venue' | 'share' | 'rsvps' | 'preview';

const NEPALI_EVENT_PRESETS: Array<{ titleEn: string; titleNe: string; dressCode: string }> = [
  { titleEn: 'Mehendi & Sangeet', titleNe: 'मेहेन्दी तथा सङ्गीत', dressCode: 'Earthy greens & gold' },
  { titleEn: 'Swayambar & Vivaha', titleNe: 'स्वयम्बर तथा शुभ विवाह', dressCode: 'Nepali formal / Sari / Daura Suruwal' },
  { titleEn: 'Janti Procession', titleNe: 'जन्ती प्रस्थान', dressCode: 'Traditional formal' },
  { titleEn: 'Priti Bhoj (Reception)', titleNe: 'प्रीति भोज (स्वागत समारोह)', dressCode: 'Evening formal' },
];

function createBlankInvitation(ownerId: string): Invitation {
  const base = structuredClone(SHOWCASE_INVITATIONS[0]);
  const suffix = Math.random().toString(36).slice(2, 6);
  return {
    ...base,
    id: `inv-${Date.now()}-${suffix}`,
    slug: `celebration-${suffix}`,
    status: 'draft',
    ownerId,
    couple: {
      partner1: { en: 'Partner One', ne: 'वर' },
      partner2: { en: 'Partner Two', ne: 'वधू' },
      parentsNote: { en: 'With the blessings of both families', ne: 'दुवै परिवारको हार्दिक निमन्त्रणा' },
    },
    events: base.events.map((ev, i) => ({
      ...ev,
      id: `ev-${Date.now()}-${i}`,
    })),
    gallery: base.gallery.map((g, i) => ({
      ...g,
      id: `gal-${Date.now()}-${i}`,
    })),
    guestLinks: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 1280;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function AdminStudio({ onNavigate }: AdminStudioProps) {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [studioSection, setStudioSection] = useState<StudioSection>(() => {
    if (typeof window === 'undefined') return 'invitations';
    const tab = new URLSearchParams(window.location.search).get('tab');
    if (tab === 'images' || tab === 'audio' || tab === 'all-rsvps' || tab === 'platform') return tab;
    return 'invitations';
  });
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [invSearch, setInvSearch] = useState('');
  const [invStatusFilter, setInvStatusFilter] = useState<'all' | InvitationStatus>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Invitation | null>(null);
  const [activeTab, setActiveTab] = useState<EditorTab>('content');
  const [previewLang, setPreviewLang] = useState<ActiveLanguage>('bilingual');

  const [rsvps, setRsvps] = useState<RsvpSubmission[]>([]);
  const [rsvpFilter, setRsvpFilter] = useState<'all' | AttendanceStatus>('all');
  const [rsvpSearch, setRsvpSearch] = useState('');
  const [manualGuestName, setManualGuestName] = useState('');
  const [manualGuestEmail, setManualGuestEmail] = useState('');
  const [manualGuestCount, setManualGuestCount] = useState(1);
  const [manualAttendance, setManualAttendance] = useState<AttendanceStatus>('attending');

  const [allRsvps, setAllRsvps] = useState<MasterRsvpRow[]>([]);
  const [loadingAllRsvps, setLoadingAllRsvps] = useState(false);

  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [savingSettings, setSavingSettings] = useState(false);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [qrTarget, setQrTarget] = useState<{
    invitation: Invitation;
    guestName?: string;
    guestToken?: string;
  } | null>(null);
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [newGalleryType, setNewGalleryType] = useState<'image' | 'video'>('image');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadWorkspace = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const adminFlag = await checkIsCurrentUserAdmin();
      setIsAdmin(adminFlag);
      if (!adminFlag) {
        setInvitations([]);
        setDraft(null);
        setSelectedId(null);
        return;
      }
      const [list, settings] = await Promise.all([
        listAdminInvitations(),
        fetchPlatformSettings(),
      ]);
      setInvitations(list);
      setPlatformSettings(settings);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].id);
        setDraft(structuredClone(list[0]));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load workspace.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authReady && user) {
      loadWorkspace();
    } else if (authReady && !user) {
      setIsAdmin(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user]);

  useEffect(() => {
    if (!draft || !user || activeTab !== 'rsvps') return;
    listRsvpsForInvitation(draft.id)
      .then(setRsvps)
      .catch((err) => setErrorMsg(err instanceof Error ? err.message : 'Could not load RSVPs.'));
  }, [draft?.id, user, activeTab]);

  const loadAllRsvps = async () => {
    if (!user) return;
    setLoadingAllRsvps(true);
    try {
      const rows = await listAllRsvpsForAdmin(invitations);
      setAllRsvps(rows);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load all RSVPs.');
    } finally {
      setLoadingAllRsvps(false);
    }
  };

  useEffect(() => {
    if (studioSection === 'all-rsvps' && user) {
      loadAllRsvps();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studioSection, user, invitations.length]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInAdminWithGoogle();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sign-in failed.';
      if (message.includes('unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setAuthError(
          `UNAUTHORIZED_DOMAIN:${host}`,
        );
      } else if (message.includes('popup-blocked')) {
        setAuthError('Popup was blocked by the browser. Allow popups for this site and try again.');
      } else {
        setAuthError(message);
      }
    }
  };

  const handleSelectInvitation = (inv: Invitation) => {
    setSelectedId(inv.id);
    setDraft(structuredClone(inv));
    setStudioSection('invitations');
    setNotice(null);
    setErrorMsg(null);
  };

  const handleCreateNew = async () => {
    if (!user) return;
    const created = createBlankInvitation(user.uid);
    setSaving(true);
    setErrorMsg(null);
    try {
      await saveInvitationToFirestore(created);
      setInvitations((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setDraft(created);
      setStudioSection('invitations');
      setNotice('New draft invitation created.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not create invitation.');
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicate = async (source: Invitation) => {
    if (!user) return;
    const suffix = Math.random().toString(36).slice(2, 6);
    const cloned: Invitation = {
      ...structuredClone(source),
      id: `inv-${Date.now()}-${suffix}`,
      slug: normalizeSlug(`${source.slug}-copy-${suffix}`),
      status: 'draft',
      ownerId: user.uid,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setSaving(true);
    setErrorMsg(null);
    try {
      await saveInvitationToFirestore(cloned);
      setInvitations((prev) => [cloned, ...prev]);
      setSelectedId(cloned.id);
      setDraft(cloned);
      setNotice(`Duplicated as draft ${buildInvitationPath(cloned.slug, shouldUseCleanRootUrl(cloned))}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not duplicate invitation.');
    } finally {
      setSaving(false);
    }
  };

  const handleSyncShowcase = async () => {
    if (!user) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const count = await syncShowcaseDemosToFirestore();
      await loadWorkspace();
      setNotice(`Synced ${count} theme showcase invitations into your Firestore studio.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sync failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!draft) return;
    setErrorMsg(null);
    setNotice(null);

    const normalized = normalizeSlug(draft.slug);
    const slugErr = getCustomSlugValidationError(draft.slug);
    if (slugErr) {
      setErrorMsg(slugErr);
      return;
    }
    const conflict = isSlugConflicting(normalized, draft.id, invitations);
    if (conflict) {
      setErrorMsg(
        `Custom URL "/${normalized}" is already used by ${conflict.conflictingInvitation.couple.partner1.en} & ${conflict.conflictingInvitation.couple.partner2.en}.`,
      );
      return;
    }
    if (draft.customDomain && !isValidCustomDomain(draft.customDomain)) {
      setErrorMsg('Custom domain must be a valid hostname (e.g., couple.wedding).');
      return;
    }

    const previousSaved = invitations.find((i) => i.id === draft.id);
    const mergedAliases =
      previousSaved && normalizeSlug(previousSaved.slug) !== normalized
        ? mergeAliasOnSlugChange(draft.urlAliases, previousSaved.slug, normalized)
        : draft.urlAliases;

    const updatedDraft: Invitation = {
      ...draft,
      slug: normalized,
      ...(mergedAliases && mergedAliases.length > 0 ? { urlAliases: mergedAliases } : {}),
      seo: draft.seo
        ? {
            ...draft.seo,
            ...(draft.seo.title?.trim() ? { title: draft.seo.title.trim() } : { title: undefined }),
            ...(draft.seo.description?.trim()
              ? { description: draft.seo.description.trim() }
              : { description: undefined }),
          }
        : undefined,
      updatedAt: new Date().toISOString(),
    };

    setSaving(true);
    try {
      await saveInvitationToFirestore(updatedDraft);
      setDraft(updatedDraft);
      setInvitations((prev) => {
        const exists = prev.some((i) => i.id === updatedDraft.id);
        return exists
          ? prev.map((i) => (i.id === updatedDraft.id ? updatedDraft : i))
          : [updatedDraft, ...prev];
      });
      setNotice(
        previousSaved && normalizeSlug(previousSaved.slug) !== normalized
          ? `Saved! New URL /${normalized} is live and /${previousSaved.slug} stays active as an alias.`
          : 'Invitation saved to Firestore.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const syncShowcaseVisibilityForSlug = async (slug: string, nextStatus: InvitationStatus) => {
    if (!isAdmin) return;
    const isDemoSlug = SHOWCASE_INVITATIONS.some((d) => d.slug === slug);
    if (!isDemoSlug) return;
    const hidden = new Set(platformSettings.hiddenShowcaseSlugs);
    if (nextStatus === 'published') {
      hidden.delete(slug);
    } else {
      hidden.add(slug);
    }
    const nextSettings = await savePlatformSettings({
      ...platformSettings,
      hiddenShowcaseSlugs: Array.from(hidden),
    });
    setPlatformSettings(nextSettings);
  };

  const handleStatusChange = async (nextStatus: InvitationStatus) => {
    if (!draft) return;
    const next = { ...draft, status: nextStatus, updatedAt: new Date().toISOString() };
    setDraft(next);
    setSaving(true);
    setErrorMsg(null);
    try {
      await saveInvitationToFirestore(next);
      await syncShowcaseVisibilityForSlug(next.slug, nextStatus);
      setInvitations((prev) => prev.map((i) => (i.id === next.id ? next : i)));
      if (qrTarget?.invitation.id === next.id) {
        setQrTarget({ ...qrTarget, invitation: next });
      }
      setNotice(`Invitation status set to ${nextStatus}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteInvitation = async (inv: Invitation) => {
    setSaving(true);
    setErrorMsg(null);
    try {
      await deleteInvitationFromFirestore(inv.id);
      if (isAdmin && SHOWCASE_INVITATIONS.some((d) => d.slug === inv.slug)) {
        const nextHidden = Array.from(new Set([...platformSettings.hiddenShowcaseSlugs, inv.slug]));
        const nextSettings = await savePlatformSettings({
          ...platformSettings,
          hiddenShowcaseSlugs: nextHidden,
        });
        setPlatformSettings(nextSettings);
      }
      const remaining = invitations.filter((i) => i.id !== inv.id);
      setInvitations(remaining);
      setSelectedId(remaining[0]?.id ?? null);
      setDraft(remaining[0] ? structuredClone(remaining[0]) : null);
      setNotice('Invitation and its events, gallery, and RSVPs were deleted.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePlatformSettings = async () => {
    setSavingSettings(true);
    setErrorMsg(null);
    try {
      const saved = await savePlatformSettings(platformSettings);
      setPlatformSettings(saved);
      setNotice('Platform settings saved and live on the public homepage.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save platform settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddEvent = (preset?: { titleEn: string; titleNe: string; dressCode: string }) => {
    if (!draft) return;
    const ev: WeddingEvent = {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      invitationId: draft.id,
      title: {
        en: preset?.titleEn || 'New Ceremony',
        ne: preset?.titleNe || '',
      },
      dateTimeIso: draft.eventDateIso,
      venueName: draft.venue.name.en,
      venueAddress: draft.venue.address.en,
      dressCode: preset?.dressCode || '',
      description: { en: '', ne: '' },
      sortOrder: draft.events.length + 1,
    };
    setDraft({ ...draft, events: [...draft.events, ev] });
  };

  const handleMoveEvent = (index: number, dir: -1 | 1) => {
    if (!draft) return;
    const target = index + dir;
    if (target < 0 || target >= draft.events.length) return;
    const copy = [...draft.events];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setDraft({
      ...draft,
      events: copy.map((e, i) => ({ ...e, sortOrder: i + 1 })),
    });
  };

  const handleAddGalleryUrl = () => {
    if (!draft || !newGalleryUrl.trim()) return;
    const item: GalleryItem = {
      id: `gal-${Date.now()}`,
      invitationId: draft.id,
      url: newGalleryUrl.trim(),
      mediaType: newGalleryType,
      caption: { en: '', ne: '' },
      sortOrder: draft.gallery.length + 1,
    };
    setDraft({ ...draft, gallery: [...draft.gallery, item] });
    setNewGalleryUrl('');
  };

  const handleUploadImage = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'gallery' | 'hero' | 'secondary',
    replaceGalleryIndex?: number,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !draft) return;
    setErrorMsg(null);
    try {
      const uploaded = await uploadMediaFile(file, {
        allowVideo: target === 'gallery',
        allowAnyFile: true,
        maxInlineChars: target === 'hero' || target === 'secondary' ? 95_000 : 360_000,
      });
      if (target === 'hero') {
        if (uploaded.mediaType !== 'image') {
          await createGuestUploadRecord(draft.id, {
            url: uploaded.url,
            mediaType: uploaded.mediaType,
            mimeType: uploaded.mimeType,
            originalName: uploaded.originalName,
            sizeBytes: uploaded.sizeBytes,
            uploaderName: 'Admin',
            captionEn: uploaded.originalName,
          });
          setNotice('File saved under Client & Guest Uploads (Hero slot expects a photo).');
          return;
        }
        setDraft({ ...draft, hero: { ...draft.hero, heroImageUrl: uploaded.url } });
      } else if (target === 'secondary') {
        if (uploaded.mediaType !== 'image') {
          await createGuestUploadRecord(draft.id, {
            url: uploaded.url,
            mediaType: uploaded.mediaType,
            mimeType: uploaded.mimeType,
            originalName: uploaded.originalName,
            sizeBytes: uploaded.sizeBytes,
            uploaderName: 'Admin',
            captionEn: uploaded.originalName,
          });
          setNotice('File saved under Client & Guest Uploads (Secondary slot expects a photo).');
          return;
        }
        setDraft({ ...draft, hero: { ...draft.hero, secondaryImageUrl: uploaded.url } });
      } else if (replaceGalleryIndex !== undefined) {
        if (uploaded.mediaType === 'file') {
          await createGuestUploadRecord(draft.id, {
            url: uploaded.url,
            mediaType: uploaded.mediaType,
            mimeType: uploaded.mimeType,
            originalName: uploaded.originalName,
            sizeBytes: uploaded.sizeBytes,
            uploaderName: 'Admin',
            captionEn: uploaded.originalName,
          });
          setNotice('Non-media file saved under Client & Guest Uploads below.');
          return;
        }
        const next = [...draft.gallery];
        next[replaceGalleryIndex] = {
          ...next[replaceGalleryIndex],
          url: uploaded.url,
          mediaType: uploaded.mediaType,
        };
        setDraft({ ...draft, gallery: next });
      } else if (uploaded.mediaType === 'file') {
        await createGuestUploadRecord(draft.id, {
          url: uploaded.url,
          mediaType: uploaded.mediaType,
          mimeType: uploaded.mimeType,
          originalName: uploaded.originalName,
          sizeBytes: uploaded.sizeBytes,
          uploaderName: 'Admin',
          captionEn: uploaded.originalName,
        });
        setNotice('File saved under Client & Guest Uploads below.');
        return;
      } else {
        const item: GalleryItem = {
          id: `gal-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          invitationId: draft.id,
          url: uploaded.url,
          mediaType: uploaded.mediaType,
          caption: { en: file.name.replace(/\.[^.]+$/, ''), ne: '' },
          sortOrder: draft.gallery.length + 1,
        };
        setDraft({ ...draft, gallery: [...draft.gallery, item] });
      }
      setNotice('Media uploaded from device. Click Save Changes to persist it.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'File upload failed.');
    }
  };

  const handleMoveGallery = (index: number, dir: -1 | 1) => {
    if (!draft) return;
    const target = index + dir;
    if (target < 0 || target >= draft.gallery.length) return;
    const copy = [...draft.gallery];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setDraft({
      ...draft,
      gallery: copy.map((g, i) => ({ ...g, sortOrder: i + 1 })),
    });
  };

  const handleAddManualRsvp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || !manualGuestName.trim()) return;
    setErrorMsg(null);
    try {
      const created = await createAdminRsvp(draft.id, {
        guestName: manualGuestName.trim(),
        email: manualGuestEmail.trim(),
        phone: '',
        attendance: manualAttendance,
        guestCount: manualAttendance === 'attending' ? Math.max(1, manualGuestCount) : 1,
        attendingEvents: [],
        mealPreference: '',
        message: 'Added by admin',
      });
      setRsvps((prev) => [created, ...prev]);
      setManualGuestName('');
      setManualGuestEmail('');
      setManualGuestCount(1);
      setNotice(`Added RSVP for ${created.guestName}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not add RSVP.');
    }
  };

  const handleExportCsv = () => {
    if (!draft) return;
    const csv = serializeRsvpsToCsv(rsvps);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${draft.slug}-rsvps.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-50 text-stone-700">
        <p className="text-xs uppercase tracking-widest">Checking session...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF8F4] px-6 text-stone-900">
        <div className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-8 shadow-sm">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 text-xs text-stone-500 hover:text-stone-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Showcase</span>
          </button>

          <h1 className="mt-6 font-cormorant text-3xl font-semibold">Admin Invitation Studio</h1>
          <p className="mt-2 text-sm leading-relaxed text-stone-600">
            Sign in with Google to control every invitation, theme, bilingual story, event, gallery,
            personalized QR link, private RSVP dashboard, and global platform setting.
          </p>

          {authError && authError.startsWith('UNAUTHORIZED_DOMAIN:') ? (
            <div role="alert" className="mt-4 space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
              <p className="font-semibold">This domain needs to be authorized in Firebase Auth.</p>
              <p className="leading-relaxed">
                Add this hostname under <strong>Authentication → Settings → Authorized domains</strong> in your Firebase Console:
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 truncate rounded bg-white px-2 py-1 font-mono-tabular text-[11px] border border-amber-200">
                  {authError.replace('UNAUTHORIZED_DOMAIN:', '')}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    const host = authError.replace('UNAUTHORIZED_DOMAIN:', '');
                    navigator.clipboard?.writeText(host).catch(() => {});
                  }}
                  className="shrink-0 rounded border border-amber-300 bg-white px-2 py-1 text-[11px] font-medium hover:bg-amber-100"
                >
                  Copy
                </button>
              </div>
              <a
                href="https://console.firebase.google.com/project/gen-lang-client-0362739042/authentication/settings"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#7E1D1B] underline underline-offset-2"
              >
                Open Firebase Authentication Settings
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          ) : authError ? (
            <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-800">
              {authError}
            </p>
          ) : null}

          <button
            type="button"
            onClick={handleSignIn}
            className="mt-6 min-h-[48px] w-full rounded-xl sm:rounded-lg bg-[#7E1D1B] px-5 py-3 text-xs font-semibold tracking-wider uppercase text-white hover:bg-[#641513] active:scale-[0.99]"
          >
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  const isAuthorizedAdmin =
    Boolean(user.emailVerified) && (user.email ?? '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;

  if (!isAuthorizedAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF8F4] px-6 text-stone-900">
        <div className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-8 shadow-sm">
          <h1 className="font-cormorant text-3xl font-semibold">Access Restricted</h1>
          <p className="mt-2 text-sm leading-relaxed text-stone-600">
            This account (<span className="font-medium text-stone-900">{user.email}</span>) is not
            authorized to access the studio. Please sign out and sign in with the authorized owner account.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={signOutAdmin}
              className="rounded-lg bg-[#7E1D1B] px-5 py-2.5 text-xs font-semibold tracking-wider uppercase text-white hover:bg-[#641513]"
            >
              Sign Out
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="rounded-lg border border-stone-300 px-4 py-2.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              Back to Site
            </button>
          </div>
        </div>
      </div>
    );
  }

  const filteredInvitations = invitations.filter((inv) => {
    if (invStatusFilter !== 'all' && inv.status !== invStatusFilter) return false;
    if (invSearch.trim()) {
      const q = invSearch.toLowerCase();
      return (
        inv.couple.partner1.en.toLowerCase().includes(q) ||
        inv.couple.partner2.en.toLowerCase().includes(q) ||
        inv.slug.toLowerCase().includes(q) ||
        inv.themeId.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredRsvps = rsvps.filter((r) => {
    if (rsvpFilter !== 'all' && r.attendance !== rsvpFilter) return false;
    if (rsvpSearch.trim()) {
      const q = rsvpSearch.toLowerCase();
      return (
        r.guestName.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const attendingTotal = rsvps
    .filter((r) => r.attendance === 'attending')
    .reduce((sum, r) => sum + r.guestCount, 0);

  const PreviewThemeComponent = draft ? getThemeComponent(draft.themeId) : null;

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 font-sans-ui">
      {/* Top Studio Bar */}
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 hover:text-stone-950"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Site</span>
            </button>
            <span className="text-stone-300">/</span>
            <h1 className="font-cormorant text-xl font-semibold">Admin Studio</h1>

            <nav
              aria-label="Studio sections"
              className="flex w-full md:w-auto md:ml-2 items-center gap-1 overflow-x-auto no-scrollbar rounded-lg bg-stone-100 p-1 order-3 md:order-2"
            >
              <button
                type="button"
                onClick={() => setStudioSection('invitations')}
                className={`min-h-[36px] md:min-h-0 shrink-0 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition ${
                  studioSection === 'invitations' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Invitations
              </button>
              <button
                type="button"
                onClick={() => setStudioSection('images')}
                className={`inline-flex min-h-[36px] md:min-h-0 shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition ${
                  studioSection === 'images' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Images className="h-3 w-3" />
                <span>Page Images</span>
              </button>
              <button
                type="button"
                onClick={() => setStudioSection('audio')}
                className={`inline-flex min-h-[36px] md:min-h-0 shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition ${
                  studioSection === 'audio' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Music className="h-3 w-3" />
                <span>Audio &amp; Music</span>
              </button>
              <button
                type="button"
                onClick={() => setStudioSection('all-rsvps')}
                className={`inline-flex min-h-[36px] md:min-h-0 shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition ${
                  studioSection === 'all-rsvps' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Users className="h-3 w-3" />
                <span>All RSVPs</span>
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setStudioSection('platform')}
                  className={`inline-flex min-h-[36px] md:min-h-0 shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition ${
                    studioSection === 'platform' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <Settings className="h-3 w-3" />
                  <span>Platform Control</span>
                </button>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const target = draft ?? SHOWCASE_INVITATIONS[0];
                setQrTarget({ invitation: target });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-2 text-xs font-medium hover:bg-stone-50 whitespace-nowrap"
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>Share &amp; QR</span>
            </button>
            {studioSection === 'invitations' && draft && (
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#7E1D1B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#641513] disabled:opacity-60 whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? 'Saving...' : 'Save Changes'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={signOutAdmin}
              aria-label="Sign out"
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-2 text-xs text-stone-600 hover:bg-stone-100 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{user.email}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-6 space-y-4">
        {notice && (
          <div role="status" className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
            <Check className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
        {errorMsg && (
          <div role="alert" className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs text-rose-900">
            {errorMsg}
          </div>
        )}

        {studioSection === 'platform' && isAdmin && (
          <PlatformControlPanel
            settings={platformSettings}
            onChangeSettings={setPlatformSettings}
            onSaveSettings={handleSavePlatformSettings}
            savingSettings={savingSettings}
            invitations={invitations}
            currentUserEmail={user.email}
          />
        )}

        {studioSection === 'images' && (
          <SiteImagesManager
            invitations={invitations}
            currentUserUid={user.uid}
            onInvitationSaved={(saved) => {
              setInvitations((prev) => {
                const exists = prev.some((i) => i.id === saved.id || i.slug === saved.slug);
                return exists
                  ? prev.map((i) => (i.id === saved.id || i.slug === saved.slug ? saved : i))
                  : [saved, ...prev];
              });
              if (draft && (draft.id === saved.id || draft.slug === saved.slug)) {
                setDraft(saved);
              }
            }}
            onOpenPage={(slug) => onNavigate(buildInvitationPath(slug, true))}
            onNotify={(msg) => setNotice(msg)}
            onError={(msg) => setErrorMsg(msg)}
          />
        )}

        {studioSection === 'audio' && (
          <SiteAudioManager
            invitations={invitations}
            currentUserUid={user.uid}
            onInvitationSaved={(saved) => {
              setInvitations((prev) => {
                const exists = prev.some((i) => i.id === saved.id || i.slug === saved.slug);
                return exists
                  ? prev.map((i) => (i.id === saved.id || i.slug === saved.slug ? saved : i))
                  : [saved, ...prev];
              });
              if (draft && (draft.id === saved.id || draft.slug === saved.slug)) {
                setDraft(saved);
              }
            }}
            onOpenPage={(slug) => onNavigate(buildInvitationPath(slug, true))}
            onNotify={(msg) => setNotice(msg)}
            onError={(msg) => setErrorMsg(msg)}
          />
        )}

        {studioSection === 'all-rsvps' && (
          <AllRsvpsPanel
            rows={allRsvps}
            invitations={invitations}
            loading={loadingAllRsvps}
            onRefresh={loadAllRsvps}
            onUpdateStatus={async (invitationId, rsvpId, attendance) => {
              await updateRsvpInFirestore(invitationId, rsvpId, { attendance });
              setAllRsvps((prev) =>
                prev.map((r) =>
                  r.invitationId === invitationId && r.id === rsvpId ? { ...r, attendance } : r,
                ),
              );
              setNotice('RSVP status updated.');
            }}
            onDelete={async (invitationId, rsvpId) => {
              await deleteRsvpFromFirestore(invitationId, rsvpId);
              setAllRsvps((prev) =>
                prev.filter((r) => !(r.invitationId === invitationId && r.id === rsvpId)),
              );
              setNotice('RSVP removed.');
            }}
          />
        )}

        {studioSection === 'invitations' && (
          <div className="grid gap-6 lg:grid-cols-[290px_1fr]">
            {/* Sidebar: Invitations List */}
            <aside className="space-y-4">
              <div className="rounded-xl border border-stone-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                    Invitations ({filteredInvitations.length}/{invitations.length})
                  </h2>
                  <button
                    type="button"
                    onClick={handleCreateNew}
                    className="inline-flex items-center gap-1 rounded-md bg-stone-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-stone-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>New</span>
                  </button>
                </div>

                {invitations.length > 0 && (
                  <div className="mt-3 space-y-2">
                    <input
                      value={invSearch}
                      onChange={(e) => setInvSearch(e.target.value)}
                      placeholder="Filter by couple or slug..."
                      className="w-full rounded-md border border-stone-200 px-2.5 py-1.5 text-xs"
                    />
                    <div className="flex gap-1">
                      {(['all', 'published', 'draft', 'archived'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setInvStatusFilter(st)}
                          className={`flex-1 rounded px-1.5 py-1 text-[10px] font-medium capitalize ${
                            invStatusFilter === st
                              ? 'bg-stone-900 text-white'
                              : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {invitations.length === 0 && !loading ? (
                  <div className="mt-4 rounded-lg border border-dashed border-stone-300 p-4 text-center">
                    <p className="text-xs text-stone-600">
                      No invitations in your Firestore workspace yet.
                    </p>
                    <button
                      type="button"
                      onClick={handleSyncShowcase}
                      disabled={saving}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-[#7E1D1B] px-3 py-2 text-xs font-medium text-white hover:bg-[#641513]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Load 8 Theme Templates</span>
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 space-y-2">
                    {filteredInvitations.map((inv) => {
                      const invHosting = resolveHostingStatus(inv);
                      return (
                      <div
                        key={inv.id}
                        className={`rounded-lg border p-3 transition-colors ${
                          selectedId === inv.id
                            ? 'border-[#7E1D1B] bg-[#FAF3EB]'
                            : 'border-stone-200 bg-white hover:bg-stone-50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectInvitation(inv)}
                          className="w-full text-left"
                        >
                          <p className="text-sm font-semibold text-stone-900 truncate">
                            {inv.couple.partner1.en} &amp; {inv.couple.partner2.en}
                          </p>
                          <div className="mt-0.5 flex items-center justify-between text-[11px] text-stone-500">
                            <span className="truncate">/{inv.slug}</span>
                            <span className="capitalize font-medium shrink-0 ml-2">{inv.status}</span>
                          </div>
                          {invHosting.isManaged && (
                            <div className="mt-1">
                              <span
                                className={`inline-block rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                  invHosting.isExpired
                                    ? 'bg-rose-100 text-rose-800'
                                    : invHosting.daysRemaining <= 7
                                      ? 'bg-amber-100 text-amber-900'
                                      : 'bg-emerald-50 text-emerald-800'
                                }`}
                              >
                                {invHosting.isExpired
                                  ? 'Expired · Defaults'
                                  : `${invHosting.daysRemaining}d left`}
                              </span>
                            </div>
                          )}
                        </button>
                        <div className="mt-2 flex items-center justify-end gap-1.5 border-t border-stone-200/70 pt-2">
                          <button
                            type="button"
                            onClick={() => setQrTarget({ invitation: inv })}
                            aria-label={`QR code for ${inv.couple.partner1.en} and ${inv.couple.partner2.en}`}
                            className="inline-flex items-center gap-1 rounded border border-stone-200 bg-white px-2 py-0.5 text-[10px] font-medium text-stone-700 hover:bg-stone-100"
                          >
                            <QrCode className="h-3 w-3" />
                            <span>QR</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicate(inv)}
                            aria-label={`Duplicate ${inv.couple.partner1.en} and ${inv.couple.partner2.en}`}
                            className="inline-flex items-center gap-1 rounded border border-stone-200 bg-white px-2 py-0.5 text-[10px] font-medium text-stone-700 hover:bg-stone-100"
                          >
                            <Copy className="h-3 w-3" />
                            <span>Clone</span>
                          </button>
                        </div>
                      </div>
                      );
                    })}
                    <button
                      type="button"
                      onClick={handleSyncShowcase}
                      disabled={saving}
                      className="mt-2 w-full rounded-lg border border-stone-200 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50"
                    >
                      Sync All 8 Showcase Templates
                    </button>
                  </div>
                )}
              </div>
            </aside>

            {/* Main Editor Workspace */}
            <main className="min-w-0">
              {!draft ? (
                <div className="rounded-xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-600">
                  Create a new invitation or load the 8 showcase templates from the sidebar to begin editing.
                </div>
              ) : (
                <div className="rounded-xl border border-stone-200 bg-white">
                  {/* Invitation Status & Tab Strip */}
                  <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3 border-b border-stone-200 px-4 sm:px-5 py-3.5">
                    <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1">
                      {(
                        [
                          { id: 'content', label: 'Couple & Copy' },
                          { id: 'story', label: `Story (${draft.story.chapters.length})` },
                          { id: 'events', label: `Events (${draft.events.length})` },
                          { id: 'gallery', label: `Gallery (${draft.gallery.length})` },
                          { id: 'venue', label: 'Venue & Settings' },
                          { id: 'share', label: 'Share & QR' },
                          { id: 'rsvps', label: 'RSVPs' },
                          { id: 'preview', label: 'Preview' },
                        ] as { id: EditorTab; label: string }[]
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setActiveTab(tab.id)}
                          className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            activeTab === tab.id
                              ? 'bg-stone-900 text-white'
                              : 'text-stone-600 hover:bg-stone-100'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        aria-label="Invitation publication status"
                        value={draft.status}
                        onChange={(e) => handleStatusChange(e.target.value as InvitationStatus)}
                        className="rounded-md border border-stone-300 px-2.5 py-1.5 text-xs font-medium"
                      >
                        <option value="draft">Draft</option>
                        <option value="published">Published</option>
                        <option value="archived">Archived</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(
                            buildInvitationPath(draft.slug, shouldUseCleanRootUrl(draft)),
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-stone-300 px-2.5 py-1.5 text-xs font-medium hover:bg-stone-50"
                      >
                        <span>Open</span>
                        <ExternalLink className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteInvitation(draft)}
                        aria-label="Delete invitation"
                        className="inline-flex items-center justify-center rounded-md border border-rose-200 p-1.5 text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Tab 1: Couple, Theme & Bilingual Content */}
                  {activeTab === 'content' && (
                    <div className="space-y-6 p-6">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-medium text-stone-700">Theme</label>
                          <select
                            value={draft.themeId}
                            onChange={(e) => setDraft({ ...draft, themeId: e.target.value as ThemeId })}
                            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                          >
                            {THEME_DESCRIPTORS.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-stone-700">Primary Language</label>
                          <select
                            value={draft.primaryLanguage}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                primaryLanguage: e.target.value as Invitation['primaryLanguage'],
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                          >
                            <option value="bilingual">Bilingual (EN + नेपाली)</option>
                            <option value="en">English Only</option>
                            <option value="ne">Nepali Primary (नेपाली)</option>
                          </select>
                        </div>
                      </div>

                      <CustomUrlSeoCard
                        draft={draft}
                        allInvitations={invitations}
                        savedSlug={invitations.find((i) => i.id === draft.id)?.slug}
                        onChange={setDraft}
                        onOpenLive={(path) => onNavigate(path)}
                        onOpenQrStudio={() => setActiveTab('share')}
                      />

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-medium text-stone-700">Partner 1 (English)</label>
                          <input
                            value={draft.couple.partner1.en}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                couple: {
                                  ...draft.couple,
                                  partner1: { ...draft.couple.partner1, en: e.target.value },
                                },
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-stone-700">Partner 1 (नेपाली)</label>
                          <input
                            value={draft.couple.partner1.ne}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                couple: {
                                  ...draft.couple,
                                  partner1: { ...draft.couple.partner1, ne: e.target.value },
                                },
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-devanagari text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-stone-700">Partner 2 (English)</label>
                          <input
                            value={draft.couple.partner2.en}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                couple: {
                                  ...draft.couple,
                                  partner2: { ...draft.couple.partner2, en: e.target.value },
                                },
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-stone-700">Partner 2 (नेपाली)</label>
                          <input
                            value={draft.couple.partner2.ne}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                couple: {
                                  ...draft.couple,
                                  partner2: { ...draft.couple.partner2, ne: e.target.value },
                                },
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-devanagari text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-stone-700">Parents / Host Line (English)</label>
                          <input
                            value={draft.couple.parentsNote.en}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                couple: {
                                  ...draft.couple,
                                  parentsNote: { ...draft.couple.parentsNote, en: e.target.value },
                                },
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-stone-700">Parents / Host Line (नेपाली)</label>
                          <input
                            value={draft.couple.parentsNote.ne}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                couple: {
                                  ...draft.couple,
                                  parentsNote: { ...draft.couple.parentsNote, ne: e.target.value },
                                },
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-devanagari text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-stone-700">Intro Reveal Title (English)</label>
                          <input
                            value={draft.hero.introTitle.en}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                hero: {
                                  ...draft.hero,
                                  introTitle: { ...draft.hero.introTitle, en: e.target.value },
                                },
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-stone-700">Intro Reveal Title (नेपाली)</label>
                          <input
                            value={draft.hero.introTitle.ne}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                hero: {
                                  ...draft.hero,
                                  introTitle: { ...draft.hero.introTitle, ne: e.target.value },
                                },
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-devanagari text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-stone-700">Date Display Label (English)</label>
                          <input
                            value={draft.hero.dateDisplay.en}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                hero: {
                                  ...draft.hero,
                                  dateDisplay: { ...draft.hero.dateDisplay, en: e.target.value },
                                },
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-stone-700">Date Display Label (नेपाली)</label>
                          <input
                            value={draft.hero.dateDisplay.ne}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                hero: {
                                  ...draft.hero,
                                  dateDisplay: { ...draft.hero.dateDisplay, ne: e.target.value },
                                },
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-devanagari text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-stone-700">Hero Headline (English)</label>
                          <input
                            value={draft.hero.headline.en}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                hero: {
                                  ...draft.hero,
                                  headline: { ...draft.hero.headline, en: e.target.value },
                                },
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-stone-700">Hero Headline (नेपाली)</label>
                          <input
                            value={draft.hero.headline.ne}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                hero: {
                                  ...draft.hero,
                                  headline: { ...draft.hero.headline, ne: e.target.value },
                                },
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-devanagari text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-stone-700">Invitation Wording (English)</label>
                          <textarea
                            rows={3}
                            value={draft.hero.invitationWording.en}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                hero: {
                                  ...draft.hero,
                                  invitationWording: {
                                    ...draft.hero.invitationWording,
                                    en: e.target.value,
                                  },
                                },
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-stone-700">Invitation Wording (नेपाली)</label>
                          <textarea
                            rows={3}
                            value={draft.hero.invitationWording.ne}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                hero: {
                                  ...draft.hero,
                                  invitationWording: {
                                    ...draft.hero.invitationWording,
                                    ne: e.target.value,
                                  },
                                },
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-devanagari text-sm"
                          />
                        </div>
                      </div>

                      <div className="grid gap-4 border-t border-stone-200 pt-5 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-medium text-stone-700">Main Event Date &amp; Time (ISO)</label>
                          <input
                            value={draft.eventDateIso}
                            onChange={(e) => setDraft({ ...draft, eventDateIso: e.target.value })}
                            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono-tabular text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-stone-700">IANA Timezone</label>
                          <input
                            value={draft.timezone}
                            onChange={(e) => setDraft({ ...draft, timezone: e.target.value })}
                            placeholder="Asia/Kathmandu"
                            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono-tabular text-sm"
                          />
                        </div>
                      </div>

                      {/* Hero & Secondary Photos */}
                      <div className="grid gap-4 border-t border-stone-200 pt-5 sm:grid-cols-2">
                        <div className="space-y-2">
                          <label className="block text-xs font-medium text-stone-700">Hero Photograph</label>
                          <div className="flex items-center gap-2">
                            <input
                              value={draft.hero.heroImageUrl}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  hero: { ...draft.hero, heroImageUrl: e.target.value },
                                })
                              }
                              className="flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs"
                            />
                            <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium hover:bg-stone-50">
                              <Upload className="h-3.5 w-3.5" />
                              <span>Upload</span>
                              <input
                                type="file"
                                onChange={(e) => handleUploadImage(e, 'hero')}
                                className="sr-only"
                              />
                            </label>
                          </div>
                          {draft.hero.heroImageUrl && (
                            <img
                              src={draft.hero.heroImageUrl}
                              alt="Hero preview"
                              referrerPolicy="no-referrer"
                              className="h-28 w-full rounded-lg object-cover border border-stone-200"
                            />
                          )}
                        </div>
                        <div className="space-y-2">
                          <label className="block text-xs font-medium text-stone-700">Secondary / Venue Photograph</label>
                          <div className="flex items-center gap-2">
                            <input
                              value={draft.hero.secondaryImageUrl}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  hero: { ...draft.hero, secondaryImageUrl: e.target.value },
                                })
                              }
                              className="flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs"
                            />
                            <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium hover:bg-stone-50">
                              <Upload className="h-3.5 w-3.5" />
                              <span>Upload</span>
                              <input
                                type="file"
                                onChange={(e) => handleUploadImage(e, 'secondary')}
                                className="sr-only"
                              />
                            </label>
                          </div>
                          {draft.hero.secondaryImageUrl && (
                            <img
                              src={draft.hero.secondaryImageUrl}
                              alt="Secondary preview"
                              referrerPolicy="no-referrer"
                              className="h-28 w-full rounded-lg object-cover border border-stone-200"
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Tab 2: Story Manager */}
                  {activeTab === 'story' && <StoryTabPanel draft={draft} onChange={setDraft} />}

                  {/* Tab 3: Events Manager */}
                  {activeTab === 'events' && (
                    <div className="space-y-5 p-6">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          {NEPALI_EVENT_PRESETS.map((preset) => (
                            <button
                              key={preset.titleEn}
                              type="button"
                              onClick={() => handleAddEvent(preset)}
                              className="rounded-md border border-stone-300 px-2.5 py-1.5 text-xs hover:bg-stone-50"
                            >
                              + {preset.titleEn}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAddEvent()}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3.5 py-2 text-xs font-medium text-white"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add Custom Event</span>
                        </button>
                      </div>

                      <div className="space-y-4">
                        {draft.events.map((ev, idx) => (
                          <div key={ev.id} className="space-y-3 rounded-lg border border-stone-200 p-4">
                            <div className="flex items-center justify-between">
                              <span className="font-mono-tabular text-xs font-semibold text-stone-500">
                                EVENT 0{idx + 1}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleMoveEvent(idx, -1)}
                                  aria-label="Move event up"
                                  className="rounded border border-stone-200 p-1 hover:bg-stone-50"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMoveEvent(idx, 1)}
                                  aria-label="Move event down"
                                  className="rounded border border-stone-200 p-1 hover:bg-stone-50"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraft({
                                      ...draft,
                                      events: draft.events.filter((item) => item.id !== ev.id),
                                    })
                                  }
                                  aria-label="Delete event"
                                  className="rounded border border-rose-200 p-1 text-rose-700 hover:bg-rose-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2">
                              <input
                                aria-label="Event Title English"
                                placeholder="Event Title (English)"
                                value={ev.title.en}
                                onChange={(e) => {
                                  const next = [...draft.events];
                                  next[idx] = { ...ev, title: { ...ev.title, en: e.target.value } };
                                  setDraft({ ...draft, events: next });
                                }}
                                className="rounded-md border border-stone-300 px-3 py-2 text-sm"
                              />
                              <input
                                aria-label="Event Title Nepali"
                                placeholder="कार्यक्रमको नाम (नेपाली)"
                                value={ev.title.ne}
                                onChange={(e) => {
                                  const next = [...draft.events];
                                  next[idx] = { ...ev, title: { ...ev.title, ne: e.target.value } };
                                  setDraft({ ...draft, events: next });
                                }}
                                className="rounded-md border border-stone-300 px-3 py-2 font-devanagari text-sm"
                              />
                              <input
                                aria-label="Event Venue"
                                placeholder="Venue Name"
                                value={ev.venueName}
                                onChange={(e) => {
                                  const next = [...draft.events];
                                  next[idx] = { ...ev, venueName: e.target.value };
                                  setDraft({ ...draft, events: next });
                                }}
                                className="rounded-md border border-stone-300 px-3 py-2 text-sm"
                              />
                              <input
                                aria-label="Event DateTime ISO"
                                placeholder="ISO DateTime"
                                value={ev.dateTimeIso}
                                onChange={(e) => {
                                  const next = [...draft.events];
                                  next[idx] = { ...ev, dateTimeIso: e.target.value };
                                  setDraft({ ...draft, events: next });
                                }}
                                className="rounded-md border border-stone-300 px-3 py-2 font-mono-tabular text-xs"
                              />
                              <input
                                aria-label="Event Address"
                                placeholder="Venue Address"
                                value={ev.venueAddress}
                                onChange={(e) => {
                                  const next = [...draft.events];
                                  next[idx] = { ...ev, venueAddress: e.target.value };
                                  setDraft({ ...draft, events: next });
                                }}
                                className="rounded-md border border-stone-300 px-3 py-2 text-xs"
                              />
                              <input
                                aria-label="Event Dress Code"
                                placeholder="Dress Code / Attire"
                                value={ev.dressCode}
                                onChange={(e) => {
                                  const next = [...draft.events];
                                  next[idx] = { ...ev, dressCode: e.target.value };
                                  setDraft({ ...draft, events: next });
                                }}
                                className="rounded-md border border-stone-300 px-3 py-2 text-xs"
                              />
                              <textarea
                                rows={2}
                                aria-label="Event Description English"
                                placeholder="Description (English)"
                                value={ev.description.en}
                                onChange={(e) => {
                                  const next = [...draft.events];
                                  next[idx] = {
                                    ...ev,
                                    description: { ...ev.description, en: e.target.value },
                                  };
                                  setDraft({ ...draft, events: next });
                                }}
                                className="rounded-md border border-stone-300 px-3 py-2 text-xs"
                              />
                              <textarea
                                rows={2}
                                aria-label="Event Description Nepali"
                                placeholder="विवरण (नेपाली)"
                                value={ev.description.ne}
                                onChange={(e) => {
                                  const next = [...draft.events];
                                  next[idx] = {
                                    ...ev,
                                    description: { ...ev.description, ne: e.target.value },
                                  };
                                  setDraft({ ...draft, events: next });
                                }}
                                className="rounded-md border border-stone-300 px-3 py-2 font-devanagari text-xs"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Tab 4: Gallery Manager + Client/Guest Uploads */}
                  {activeTab === 'gallery' && (
                    <div className="space-y-6 p-6">
                      <MediaDropzone
                        allowVideo
                        allowAnyFile
                        multiple
                        onUploaded={async (uploaded) => {
                          if (uploaded.mediaType === 'file') {
                            await createGuestUploadRecord(draft.id, {
                              url: uploaded.url,
                              mediaType: uploaded.mediaType,
                              mimeType: uploaded.mimeType,
                              originalName: uploaded.originalName,
                              sizeBytes: uploaded.sizeBytes,
                              uploaderName: 'Admin',
                              captionEn: uploaded.originalName,
                            });
                            setNotice('File saved under Client & Guest Uploads below. Click Refresh to view.');
                            return;
                          }
                          const mediaKind: 'image' | 'video' =
                            uploaded.mediaType === 'video' ? 'video' : 'image';
                          setDraft((prev) => {
                            if (!prev) return prev;
                            const item: GalleryItem = {
                              id: `gal-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                              invitationId: prev.id,
                              url: uploaded.url,
                              mediaType: mediaKind,
                              caption: { en: uploaded.originalName.replace(/\.[^.]+$/, ''), ne: '' },
                              sortOrder: prev.gallery.length + 1,
                            };
                            return { ...prev, gallery: [...prev.gallery, item] };
                          });
                          setNotice('Media uploaded to server. Click Save Changes to publish to the gallery.');
                        }}
                        label="Drag & drop any file (photos, videos, PDFs & more) from your device"
                        hint="All file formats accepted — photos, videos, PDFs & documents (up to 50 MB)"
                      />

                      <div className="flex flex-wrap items-center gap-2.5 border-t border-stone-200 pt-4">
                        <input
                          value={newGalleryUrl}
                          onChange={(e) => setNewGalleryUrl(e.target.value)}
                          placeholder="Or paste an external image/video URL..."
                          className="flex-1 min-w-[220px] rounded-lg border border-stone-300 px-3 py-2 text-sm"
                        />
                        <select
                          aria-label="Gallery media type"
                          value={newGalleryType}
                          onChange={(e) => setNewGalleryType(e.target.value as 'image' | 'video')}
                          className="rounded-lg border border-stone-300 px-2.5 py-2 text-xs"
                        >
                          <option value="image">Image</option>
                          <option value="video">Video</option>
                        </select>
                        <button
                          type="button"
                          onClick={handleAddGalleryUrl}
                          className="rounded-lg bg-stone-900 px-4 py-2 text-xs font-medium text-white"
                        >
                          Add URL
                        </button>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {draft.gallery.map((item, idx) => (
                          <div key={item.id} className="space-y-2 rounded-lg border border-stone-200 p-3">
                            <div className="aspect-[4/3] overflow-hidden rounded bg-stone-900">
                              {item.mediaType === 'video' ? (
                                <video
                                  src={item.url}
                                  controls
                                  playsInline
                                  preload="metadata"
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <img
                                  src={item.url}
                                  alt={item.caption.en || 'Gallery item'}
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover"
                                />
                              )}
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <select
                                aria-label={`Media type for item ${idx + 1}`}
                                value={item.mediaType}
                                onChange={(e) => {
                                  const next = [...draft.gallery];
                                  next[idx] = {
                                    ...item,
                                    mediaType: e.target.value as 'image' | 'video',
                                  };
                                  setDraft({ ...draft, gallery: next });
                                }}
                                className="rounded border border-stone-200 px-2 py-0.5 text-[11px]"
                              >
                                <option value="image">Image</option>
                                <option value="video">Video</option>
                              </select>
                              <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-stone-300 bg-stone-50 px-2 py-0.5 text-[11px] font-medium text-stone-700 hover:bg-stone-100">
                                <Upload className="h-3 w-3" />
                                <span>Replace</span>
                                <input
                                  type="file"
                                  onChange={(e) => handleUploadImage(e, 'gallery', idx)}
                                  className="sr-only"
                                />
                              </label>
                            </div>
                            <input
                              aria-label="Caption English"
                              placeholder="Caption (English)"
                              value={item.caption.en}
                              onChange={(e) => {
                                const next = [...draft.gallery];
                                next[idx] = { ...item, caption: { ...item.caption, en: e.target.value } };
                                setDraft({ ...draft, gallery: next });
                              }}
                              className="w-full rounded border border-stone-300 px-2.5 py-1.5 text-xs"
                            />
                            <input
                              aria-label="Caption Nepali"
                              placeholder="क्याप्शन (नेपाली)"
                              value={item.caption.ne}
                              onChange={(e) => {
                                const next = [...draft.gallery];
                                next[idx] = { ...item, caption: { ...item.caption, ne: e.target.value } };
                                setDraft({ ...draft, gallery: next });
                              }}
                              className="w-full rounded border border-stone-300 px-2.5 py-1.5 font-devanagari text-xs"
                            />
                            <div className="flex items-center justify-between">
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleMoveGallery(idx, -1)}
                                  aria-label="Move photo up"
                                  className="rounded border border-stone-200 p-1 hover:bg-stone-50"
                                >
                                  <ArrowUp className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMoveGallery(idx, 1)}
                                  aria-label="Move photo down"
                                  className="rounded border border-stone-200 p-1 hover:bg-stone-50"
                                >
                                  <ArrowDown className="h-3 w-3" />
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setDraft({
                                    ...draft,
                                    gallery: draft.gallery.filter((g) => g.id !== item.id),
                                  })
                                }
                                aria-label="Delete photo"
                                className="rounded border border-rose-200 p-1 text-rose-700 hover:bg-rose-50"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <p className="rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-950">
                        Tip: Click <strong>Save Changes</strong> after editing the gallery above, or switch to the{' '}
                        <button
                          type="button"
                          onClick={() => setStudioSection('images')}
                          className="font-semibold underline underline-offset-2"
                        >
                          Page Images
                        </button>{' '}
                        tab to auto-replace AI-generated Hero, Venue, and Gallery images across every page immediately.
                      </p>

                      <GuestUploadsManager
                        invitationId={draft.id}
                        onSetAsMusic={async (guestItem) => {
                          setErrorMsg(null);
                          try {
                            const cleanName = (guestItem.originalName || '')
                              .replace(/\.[^.]+$/, '')
                              .replace(/[-_]+/g, ' ')
                              .trim();
                            const next: Invitation = {
                              ...draft,
                              music: {
                                enabled: true,
                                mode: 'external-url',
                                audioUrl: guestItem.url,
                                title:
                                  guestItem.caption.en.trim() ||
                                  cleanName ||
                                  draft.music.title ||
                                  'Wedding Song',
                                artist: guestItem.uploaderName.trim() || draft.music.artist || 'Shared Track',
                              },
                              updatedAt: new Date().toISOString(),
                            };
                            await saveInvitationToFirestore(next);
                            setDraft(next);
                            setInvitations((prev) =>
                              prev.map((i) => (i.id === next.id ? next : i)),
                            );
                            setNotice(`Set "${next.music.title}" as the live page music.`);
                          } catch (err) {
                            setErrorMsg(err instanceof Error ? err.message : 'Could not update page music.');
                          }
                        }}
                        onSetAsHero={async (guestItem) => {
                          setErrorMsg(null);
                          try {
                            const compactUrl = await ensureCompactImageUrl(guestItem.url, 95_000);
                            const next: Invitation = {
                              ...draft,
                              hero: { ...draft.hero, heroImageUrl: compactUrl },
                              updatedAt: new Date().toISOString(),
                            };
                            await saveInvitationToFirestore(next);
                            setDraft(next);
                            setInvitations((prev) =>
                              prev.map((i) => (i.id === next.id ? next : i)),
                            );
                            setNotice('Set client photo as the live Hero Photograph on this page.');
                          } catch (err) {
                            setErrorMsg(err instanceof Error ? err.message : 'Could not update Hero photo.');
                          }
                        }}
                        onSetAsSecondary={async (guestItem) => {
                          setErrorMsg(null);
                          try {
                            const compactUrl = await ensureCompactImageUrl(guestItem.url, 95_000);
                            const next: Invitation = {
                              ...draft,
                              hero: { ...draft.hero, secondaryImageUrl: compactUrl },
                              updatedAt: new Date().toISOString(),
                            };
                            await saveInvitationToFirestore(next);
                            setDraft(next);
                            setInvitations((prev) =>
                              prev.map((i) => (i.id === next.id ? next : i)),
                            );
                            setNotice('Set client photo as the live Venue / Secondary Photograph.');
                          } catch (err) {
                            setErrorMsg(err instanceof Error ? err.message : 'Could not update Venue photo.');
                          }
                        }}
                        onPromoteToGallery={(guestItem) => {
                          if (guestItem.mediaType === 'file') {
                            setNotice('Non-media files remain downloadable in Client & Guest Uploads.');
                            return;
                          }
                          const mediaKind: 'image' | 'video' =
                            guestItem.mediaType === 'video' ? 'video' : 'image';
                          setDraft((prev) => {
                            if (!prev) return prev;
                            const nextItem: GalleryItem = {
                              id: `gal-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                              invitationId: prev.id,
                              url: guestItem.url,
                              mediaType: mediaKind,
                              caption: {
                                en: guestItem.caption.en || `Shared by ${guestItem.uploaderName}`,
                                ne: guestItem.caption.ne,
                              },
                              sortOrder: prev.gallery.length + 1,
                            };
                            return { ...prev, gallery: [...prev.gallery, nextItem] };
                          });
                          setNotice('Added client upload to main gallery. Click Save Changes to persist.');
                        }}
                        onNotify={(msg) => setNotice(msg)}
                        onError={(msg) => setErrorMsg(msg)}
                      />
                    </div>
                  )}

                  {/* Tab 5: Venue, Music, Closing & RSVP Settings */}
                  {activeTab === 'venue' && (
                    <VenueSettingsTabPanel
                      draft={draft}
                      onChange={setDraft}
                      onResetToDefaults={async () => {
                        setErrorMsg(null);
                        try {
                          const resetInv = applyDefaultReset(draft, SHOWCASE_INVITATIONS);
                          await saveInvitationToFirestore(resetInv);
                          setDraft(resetInv);
                          setInvitations((prev) =>
                            prev.map((i) => (i.id === resetInv.id ? resetInv : i)),
                          );
                          setNotice('Invitation reset to its default template values.');
                        } catch (err) {
                          setErrorMsg(err instanceof Error ? err.message : 'Reset failed.');
                        }
                      }}
                    />
                  )}

                  {/* Tab 6: Share, QR Code & Guest Links */}
                  {activeTab === 'share' && (
                    <ShareGuestsPanel
                      invitation={draft}
                      onUpdateGuestLinks={(nextLinks: GuestLinkEntry[]) =>
                        setDraft({ ...draft, guestLinks: nextLinks })
                      }
                      onOpenGuestQr={(entry) =>
                        setQrTarget({
                          invitation: draft,
                          guestName: entry.guestName,
                          guestToken: entry.token,
                        })
                      }
                      onPublishNow={() => handleStatusChange('published')}
                      onEditCustomUrl={() => setActiveTab('content')}
                      publishing={saving}
                    />
                  )}

                  {/* Tab 7: Private RSVP Dashboard */}
                  {activeTab === 'rsvps' && (
                    <div className="space-y-5 p-6">
                      <div className="grid gap-4 sm:grid-cols-3">
                        <div className="rounded-lg border border-stone-200 p-4">
                          <div className="text-xs text-stone-500">Total Responses</div>
                          <div className="mt-1 font-mono-tabular text-2xl font-semibold">{rsvps.length}</div>
                        </div>
                        <div className="rounded-lg border border-stone-200 p-4">
                          <div className="text-xs text-stone-500">Confirmed Guests Headcount</div>
                          <div className="mt-1 font-mono-tabular text-2xl font-semibold text-emerald-700">
                            {attendingTotal}
                          </div>
                        </div>
                        <div className="rounded-lg border border-stone-200 p-4">
                          <div className="text-xs text-stone-500">Declining</div>
                          <div className="mt-1 font-mono-tabular text-2xl font-semibold text-stone-700">
                            {rsvps.filter((r) => r.attendance === 'declining').length}
                          </div>
                        </div>
                      </div>

                      {/* Manual RSVP Entry */}
                      <form
                        onSubmit={handleAddManualRsvp}
                        className="flex flex-wrap items-end gap-2.5 rounded-lg border border-stone-200 bg-stone-50 p-3.5"
                      >
                        <div className="flex-1 min-w-[160px]">
                          <label className="block text-[11px] font-medium text-stone-600">
                            Add Manual Guest RSVP
                          </label>
                          <input
                            required
                            value={manualGuestName}
                            onChange={(e) => setManualGuestName(e.target.value)}
                            placeholder="Guest or family name"
                            className="mt-1 w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div className="w-40">
                          <label className="block text-[11px] font-medium text-stone-600">Email</label>
                          <input
                            type="email"
                            value={manualGuestEmail}
                            onChange={(e) => setManualGuestEmail(e.target.value)}
                            placeholder="optional"
                            className="mt-1 w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div className="w-28">
                          <label className="block text-[11px] font-medium text-stone-600">Status</label>
                          <select
                            value={manualAttendance}
                            onChange={(e) => setManualAttendance(e.target.value as AttendanceStatus)}
                            className="mt-1 w-full rounded border border-stone-300 bg-white px-2 py-1.5 text-xs"
                          >
                            <option value="attending">Attending</option>
                            <option value="declining">Declining</option>
                            <option value="pending">Pending</option>
                          </select>
                        </div>
                        <div className="w-16">
                          <label className="block text-[11px] font-medium text-stone-600">Seats</label>
                          <input
                            type="number"
                            min={1}
                            max={20}
                            value={manualGuestCount}
                            onChange={(e) => setManualGuestCount(Number(e.target.value) || 1)}
                            className="mt-1 w-full rounded border border-stone-300 bg-white px-2 py-1.5 text-xs font-mono-tabular"
                          />
                        </div>
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1 rounded bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add</span>
                        </button>
                      </form>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            value={rsvpSearch}
                            onChange={(e) => setRsvpSearch(e.target.value)}
                            placeholder="Search guest name, email, phone..."
                            className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs"
                          />
                          <select
                            aria-label="Filter RSVP status"
                            value={rsvpFilter}
                            onChange={(e) => setRsvpFilter(e.target.value as 'all' | AttendanceStatus)}
                            className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
                          >
                            <option value="all">All Responses</option>
                            <option value="attending">Attending</option>
                            <option value="declining">Declining</option>
                            <option value="pending">Pending</option>
                          </select>
                        </div>

                        <button
                          type="button"
                          onClick={handleExportCsv}
                          disabled={rsvps.length === 0}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Export CSV</span>
                        </button>
                      </div>

                      {filteredRsvps.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-stone-300 p-8 text-center text-xs text-stone-500">
                          No RSVP submissions recorded for this invitation yet.
                        </div>
                      ) : (
                        <div className="overflow-x-auto rounded-lg border border-stone-200">
                          <table className="w-full text-left text-xs">
                            <thead className="border-b border-stone-200 bg-stone-50 text-stone-600">
                              <tr>
                                <th className="px-4 py-3 font-semibold">Guest</th>
                                <th className="px-4 py-3 font-semibold">Status</th>
                                <th className="px-4 py-3 font-semibold">Party</th>
                                <th className="px-4 py-3 font-semibold">Contact</th>
                                <th className="px-4 py-3 font-semibold">Meal / Note</th>
                                <th className="px-4 py-3 text-right font-semibold">Action</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-stone-200">
                              {filteredRsvps.map((r) => (
                                <tr key={r.id}>
                                  <td className="px-4 py-3 font-medium text-stone-900">{r.guestName}</td>
                                  <td className="px-4 py-3">
                                    <select
                                      aria-label={`Status for ${r.guestName}`}
                                      value={r.attendance}
                                      onChange={async (e) => {
                                        const attendance = e.target.value as AttendanceStatus;
                                        await updateRsvpInFirestore(draft.id, r.id, { attendance });
                                        setRsvps((prev) =>
                                          prev.map((item) =>
                                            item.id === r.id ? { ...item, attendance } : item,
                                          ),
                                        );
                                      }}
                                      className="rounded border border-stone-300 bg-white px-2 py-1 text-xs capitalize"
                                    >
                                      <option value="attending">Attending</option>
                                      <option value="declining">Declining</option>
                                      <option value="pending">Pending</option>
                                    </select>
                                  </td>
                                  <td className="px-4 py-3">
                                    <input
                                      type="number"
                                      min={1}
                                      max={20}
                                      aria-label={`Party size for ${r.guestName}`}
                                      value={r.guestCount}
                                      onChange={async (e) => {
                                        const guestCount = Math.max(1, Number(e.target.value) || 1);
                                        setRsvps((prev) =>
                                          prev.map((item) =>
                                            item.id === r.id ? { ...item, guestCount } : item,
                                          ),
                                        );
                                        await updateRsvpInFirestore(draft.id, r.id, { guestCount });
                                      }}
                                      className="w-14 rounded border border-stone-200 px-2 py-1 font-mono-tabular"
                                    />
                                  </td>
                                  <td className="px-4 py-3 text-stone-600">
                                    {r.email || r.phone || '—'}
                                  </td>
                                  <td className="px-4 py-3 text-stone-600 max-w-xs">
                                    <div className="flex flex-col gap-1">
                                      <input
                                        aria-label={`Meal preference for ${r.guestName}`}
                                        value={r.mealPreference}
                                        onChange={(e) => {
                                          const mealPreference = e.target.value;
                                          setRsvps((prev) =>
                                            prev.map((item) =>
                                              item.id === r.id ? { ...item, mealPreference } : item,
                                            ),
                                          );
                                        }}
                                        onBlur={() =>
                                          updateRsvpInFirestore(draft.id, r.id, {
                                            mealPreference: r.mealPreference,
                                          })
                                        }
                                        placeholder="Meal"
                                        className="rounded border border-stone-200 px-2 py-0.5 text-[11px]"
                                      />
                                      <input
                                        aria-label={`Note for ${r.guestName}`}
                                        value={r.message}
                                        onChange={(e) => {
                                          const message = e.target.value;
                                          setRsvps((prev) =>
                                            prev.map((item) =>
                                              item.id === r.id ? { ...item, message } : item,
                                            ),
                                          );
                                        }}
                                        onBlur={() =>
                                          updateRsvpInFirestore(draft.id, r.id, {
                                            message: r.message,
                                          })
                                        }
                                        placeholder="Note"
                                        className="rounded border border-stone-200 px-2 py-0.5 text-[11px]"
                                      />
                                    </div>
                                  </td>
                                  <td className="px-4 py-3 text-right">
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await deleteRsvpFromFirestore(draft.id, r.id);
                                        setRsvps((prev) => prev.filter((item) => item.id !== r.id));
                                      }}
                                      aria-label={`Delete RSVP for ${r.guestName}`}
                                      className="text-rose-700 hover:underline"
                                    >
                                      Remove
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Tab 8: Live Embedded Theme Preview */}
                  {activeTab === 'preview' && PreviewThemeComponent && (
                    <div className="p-4">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-stone-50 px-4 py-2">
                        <span className="text-xs font-medium text-stone-600">
                          Live Theme Preview: {draft.themeId}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {THEME_DESCRIPTORS.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setDraft({ ...draft, themeId: t.id })}
                              className={`rounded px-2 py-1 text-[11px] ${
                                draft.themeId === t.id
                                  ? 'bg-stone-900 text-white'
                                  : 'border border-stone-200 bg-white text-stone-600'
                              }`}
                            >
                              {t.name.split(' ')[0]}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="max-h-[75vh] overflow-y-auto rounded-lg border border-stone-300">
                        <PreviewThemeComponent
                          invitation={draft}
                          activeLanguage={previewLang}
                          onChangeLanguage={setPreviewLang}
                          onSubmitRsvp={async (rsvpDraft) => ({
                            id: 'preview',
                            invitationId: draft.id,
                            ...rsvpDraft,
                            createdAt: new Date().toISOString(),
                          })}
                          isPreview
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </main>
          </div>
        )}
      </div>

      {qrTarget && (
        <ShareAndQrModal
          invitation={qrTarget.invitation}
          open={Boolean(qrTarget)}
          onClose={() => setQrTarget(null)}
          initialGuestName={qrTarget.guestName}
          initialGuestToken={qrTarget.guestToken}
          onPublishNow={
            draft && qrTarget.invitation.id === draft.id && draft.status !== 'published'
              ? () => handleStatusChange('published')
              : undefined
          }
          publishing={saving}
        />
      )}
    </div>
  );
}
