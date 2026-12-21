import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { SHOWCASE_INVITATIONS } from '../data/showcaseCatalog';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  AdminUserRecord,
  AttendanceStatus,
  GalleryItem,
  Invitation,
  PlatformSettings,
  RsvpDraftInput,
  RsvpSubmission,
  WeddingEvent,
} from '../types/invitation';

const INVITATIONS_COL = 'invitations';
const ADMINS_COL = 'admins';
const SETTINGS_COL = 'siteSettings';
const PLATFORM_SETTINGS_ID = 'platform';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'maeyrung@gmail.com';

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  id: PLATFORM_SETTINGS_ID,
  brandName: 'Vivaha Atelier',
  heroEyebrow: 'Multi-Theme Wedding Publishing Platform',
  heroTitle: 'Eight distinct wedding worlds, powered by one editorial engine.',
  heroDescription:
    'Publish bespoke, single-page wedding invitations with unique URLs, bilingual English and Devanagari Nepali typography, live countdowns, curated galleries, and private RSVP management.',
  featuredSlug: 'aarav-prisha-patan',
  announcementBanner: '',
  showShowcaseCatalog: true,
  allowPublicShareButton: true,
  hiddenShowcaseSlugs: [],
  updatedAt: new Date(0).toISOString(),
};

interface FirestoreInvitationDoc {
  id: string;
  slug: string;
  ownerId: string;
  themeId: Invitation['themeId'];
  status: Invitation['status'];
  primaryLanguage: Invitation['primaryLanguage'];
  eventDateIso: string;
  timezone: string;
  customDomain?: string;
  rsvpEnabled: boolean;
  payloadJson: string;
  createdAt?: { toDate?: () => Date } | string;
  updatedAt?: { toDate?: () => Date } | string;
}

function toIsoTimestamp(val: { toDate?: () => Date } | string | undefined): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (typeof val.toDate === 'function') return val.toDate().toISOString();
  return new Date().toISOString();
}

function deserializeInvitation(
  raw: FirestoreInvitationDoc,
  events: WeddingEvent[],
  gallery: GalleryItem[],
): Invitation | null {
  try {
    const parsed = JSON.parse(raw.payloadJson) as Omit<
      Invitation,
      | 'id'
      | 'slug'
      | 'ownerId'
      | 'themeId'
      | 'status'
      | 'primaryLanguage'
      | 'eventDateIso'
      | 'timezone'
      | 'customDomain'
      | 'events'
      | 'gallery'
      | 'createdAt'
      | 'updatedAt'
    >;
    return {
      ...parsed,
      id: raw.id,
      slug: raw.slug,
      ownerId: raw.ownerId,
      themeId: raw.themeId,
      status: raw.status,
      primaryLanguage: raw.primaryLanguage,
      eventDateIso: raw.eventDateIso,
      timezone: raw.timezone,
      customDomain: raw.customDomain,
      events: events.sort((a, b) => a.sortOrder - b.sortOrder),
      gallery: gallery.sort((a, b) => a.sortOrder - b.sortOrder),
      createdAt: toIsoTimestamp(raw.createdAt),
      updatedAt: toIsoTimestamp(raw.updatedAt),
    };
  } catch {
    return null;
  }
}

async function fetchSubcollections(invitationId: string): Promise<{
  events: WeddingEvent[];
  gallery: GalleryItem[];
}> {
  const eventsPath = `${INVITATIONS_COL}/${invitationId}/events`;
  const galleryPath = `${INVITATIONS_COL}/${invitationId}/gallery`;

  const [eventsSnap, gallerySnap] = await Promise.all([
    getDocs(query(collection(db, eventsPath), orderBy('sortOrder', 'asc'), limit(50))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, eventsPath),
    ),
    getDocs(query(collection(db, galleryPath), orderBy('sortOrder', 'asc'), limit(50))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, galleryPath),
    ),
  ]);

  const events: WeddingEvent[] = eventsSnap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    return {
      id: String(data.id ?? d.id),
      invitationId,
      title: {
        en: String(data.titleEn ?? ''),
        ne: String(data.titleNe ?? ''),
      },
      dateTimeIso: String(data.dateTimeIso ?? ''),
      venueName: String(data.venueName ?? ''),
      venueAddress: String(data.venueAddress ?? ''),
      dressCode: String(data.dressCode ?? ''),
      description: {
        en: String(data.descriptionEn ?? ''),
        ne: String(data.descriptionNe ?? ''),
      },
      sortOrder: Number(data.sortOrder ?? 0),
    };
  });

  const gallery: GalleryItem[] = gallerySnap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    return {
      id: String(data.id ?? d.id),
      invitationId,
      url: String(data.url ?? ''),
      mediaType: data.mediaType === 'video' ? 'video' : 'image',
      caption: {
        en: String(data.captionEn ?? ''),
        ne: String(data.captionNe ?? ''),
      },
      sortOrder: Number(data.sortOrder ?? 0),
    };
  });

  return { events, gallery };
}

export async function checkIsCurrentUserAdmin(): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) return false;
  if ((user.email ?? '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) return true;
  try {
    const snap = await getDoc(doc(db, ADMINS_COL, user.uid));
    return snap.exists() && snap.data()?.role === 'admin';
  } catch {
    return false;
  }
}

export async function fetchPlatformSettings(): Promise<PlatformSettings> {
  try {
    const snap = await getDoc(doc(db, SETTINGS_COL, PLATFORM_SETTINGS_ID));
    if (!snap.exists()) return { ...DEFAULT_PLATFORM_SETTINGS };
    const data = snap.data() as Record<string, unknown>;
    return {
      id: PLATFORM_SETTINGS_ID,
      brandName: String(data.brandName || DEFAULT_PLATFORM_SETTINGS.brandName),
      heroEyebrow: String(data.heroEyebrow ?? DEFAULT_PLATFORM_SETTINGS.heroEyebrow),
      heroTitle: String(data.heroTitle || DEFAULT_PLATFORM_SETTINGS.heroTitle),
      heroDescription: String(data.heroDescription ?? DEFAULT_PLATFORM_SETTINGS.heroDescription),
      featuredSlug: String(data.featuredSlug ?? DEFAULT_PLATFORM_SETTINGS.featuredSlug),
      announcementBanner: String(data.announcementBanner ?? ''),
      showShowcaseCatalog:
        typeof data.showShowcaseCatalog === 'boolean' ? data.showShowcaseCatalog : true,
      allowPublicShareButton:
        typeof data.allowPublicShareButton === 'boolean' ? data.allowPublicShareButton : true,
      hiddenShowcaseSlugs: Array.isArray(data.hiddenShowcaseSlugs)
        ? data.hiddenShowcaseSlugs.map(String).slice(0, 50)
        : [],
      updatedAt: toIsoTimestamp(data.updatedAt as { toDate?: () => Date } | string | undefined),
    };
  } catch (err) {
    console.warn('Could not fetch platform settings, using defaults:', err);
    return { ...DEFAULT_PLATFORM_SETTINGS };
  }
}

export async function savePlatformSettings(
  next: Omit<PlatformSettings, 'id' | 'updatedAt'>,
): Promise<PlatformSettings> {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required to update platform settings.');
  const docPath = `${SETTINGS_COL}/${PLATFORM_SETTINGS_ID}`;
  const clean: Omit<PlatformSettings, 'updatedAt'> = {
    id: PLATFORM_SETTINGS_ID,
    brandName: next.brandName.trim().slice(0, 100) || DEFAULT_PLATFORM_SETTINGS.brandName,
    heroEyebrow: next.heroEyebrow.trim().slice(0, 120),
    heroTitle: next.heroTitle.trim().slice(0, 180) || DEFAULT_PLATFORM_SETTINGS.heroTitle,
    heroDescription: next.heroDescription.trim().slice(0, 500),
    featuredSlug: next.featuredSlug.trim().slice(0, 96),
    announcementBanner: next.announcementBanner.trim().slice(0, 240),
    showShowcaseCatalog: Boolean(next.showShowcaseCatalog),
    allowPublicShareButton: Boolean(next.allowPublicShareButton),
    hiddenShowcaseSlugs: Array.from(new Set(next.hiddenShowcaseSlugs.map((s) => s.trim()).filter(Boolean))).slice(
      0,
      50,
    ),
  };

  try {
    await setDoc(doc(db, SETTINGS_COL, PLATFORM_SETTINGS_ID), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
    return { ...clean, updatedAt: new Date().toISOString() };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
  }
}

export async function listAdminUsers(): Promise<AdminUserRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, ADMINS_COL), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        uid: String(data.uid ?? d.id),
        email: String(data.email ?? ''),
        label: data.label ? String(data.label) : undefined,
        role: 'admin',
        addedAt: data.addedAt
          ? toIsoTimestamp(data.addedAt as { toDate?: () => Date } | string | undefined)
          : undefined,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, ADMINS_COL);
  }
}

export async function addAdminUser(input: {
  uid: string;
  email: string;
  label?: string;
}): Promise<AdminUserRecord> {
  const uid = input.uid.trim();
  const email = input.email.trim().toLowerCase();
  if (!/^[a-zA-Z0-9_-]{2,128}$/.test(uid)) {
    throw new Error('Firebase UID must be 2–128 alphanumeric, underscore, or hyphen characters.');
  }
  if (!email || !email.includes('@')) {
    throw new Error('Enter a valid email address for this administrator.');
  }

  const docPath = `${ADMINS_COL}/${uid}`;
  try {
    await setDoc(doc(db, ADMINS_COL, uid), {
      uid,
      email: email.slice(0, 180),
      ...(input.label?.trim() ? { label: input.label.trim().slice(0, 120) } : {}),
      role: 'admin',
      addedAt: serverTimestamp(),
    });
    return {
      uid,
      email,
      label: input.label?.trim() || undefined,
      role: 'admin',
      addedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
  }
}

export async function removeAdminUser(uid: string): Promise<void> {
  const docPath = `${ADMINS_COL}/${uid}`;
  try {
    await deleteDoc(doc(db, ADMINS_COL, uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, docPath);
  }
}

export async function listPublishedInvitations(
  settingsInput?: PlatformSettings,
): Promise<{ invitations: Invitation[]; settings: PlatformSettings }> {
  const settings = settingsInput ?? (await fetchPlatformSettings());
  const hiddenSet = new Set(settings.hiddenShowcaseSlugs);
  const map = new Map<string, Invitation>();

  if (settings.showShowcaseCatalog) {
    for (const demo of SHOWCASE_INVITATIONS) {
      if (!hiddenSet.has(demo.slug)) {
        map.set(demo.slug, demo);
      }
    }
  }

  try {
    const q = query(
      collection(db, INVITATIONS_COL),
      where('status', '==', 'published'),
      limit(50),
    );
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const raw = d.data() as FirestoreInvitationDoc;
      const subs = await fetchSubcollections(raw.id);
      const hydrated = deserializeInvitation(raw, subs.events, subs.gallery);
      if (hydrated) {
        map.set(hydrated.slug, hydrated);
      }
    }
  } catch (err) {
    console.warn('Could not load remote published invitations, serving visible showcase catalog:', err);
  }

  return { invitations: Array.from(map.values()), settings };
}

export async function getPublishedInvitationBySlug(slug: string): Promise<{
  invitation: Invitation | null;
  isFirestoreBacked: boolean;
  isAdminPreview: boolean;
  settings: PlatformSettings;
}> {
  const settings = await fetchPlatformSettings();
  const isAdminUser = await checkIsCurrentUserAdmin();

  try {
    const q = isAdminUser
      ? query(collection(db, INVITATIONS_COL), where('slug', '==', slug), limit(1))
      : query(
          collection(db, INVITATIONS_COL),
          where('status', '==', 'published'),
          where('slug', '==', slug),
          limit(1),
        );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const raw = snap.docs[0].data() as FirestoreInvitationDoc;
      const subs = await fetchSubcollections(raw.id);
      const hydrated = deserializeInvitation(raw, subs.events, subs.gallery);
      if (hydrated) {
        return {
          invitation: hydrated,
          isFirestoreBacked: true,
          isAdminPreview: hydrated.status !== 'published' && isAdminUser,
          settings,
        };
      }
    }
  } catch (err) {
    console.warn('Public slug lookup fell back to showcase catalog:', err);
  }

  const isHiddenDemo = settings.hiddenShowcaseSlugs.includes(slug);
  if (settings.showShowcaseCatalog && (!isHiddenDemo || isAdminUser)) {
    const demo = SHOWCASE_INVITATIONS.find((item) => item.slug === slug) ?? null;
    if (demo) {
      return {
        invitation: demo,
        isFirestoreBacked: false,
        isAdminPreview: isHiddenDemo && isAdminUser,
        settings,
      };
    }
  }

  return { invitation: null, isFirestoreBacked: false, isAdminPreview: false, settings };
}

export async function listAdminInvitations(): Promise<Invitation[]> {
  const user = auth.currentUser;
  if (!user) return [];

  try {
    const isAdminUser = await checkIsCurrentUserAdmin();
    const q = isAdminUser
      ? query(collection(db, INVITATIONS_COL), limit(100))
      : query(collection(db, INVITATIONS_COL), where('ownerId', '==', user.uid), limit(100));

    const snap = await getDocs(q);
    const results: Invitation[] = [];
    for (const d of snap.docs) {
      const raw = d.data() as FirestoreInvitationDoc;
      const subs = await fetchSubcollections(raw.id);
      const hydrated = deserializeInvitation(raw, subs.events, subs.gallery);
      if (hydrated) results.push(hydrated);
    }
    return results.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, INVITATIONS_COL);
  }
}

export async function saveInvitationToFirestore(invitation: Invitation): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required to save invitations.');

  const docPath = `${INVITATIONS_COL}/${invitation.id}`;
  const ownerId =
    invitation.ownerId && invitation.ownerId !== 'showcase' ? invitation.ownerId : user.uid;

  const { events, gallery, ...core } = invitation;
  const payloadJson = JSON.stringify({
    couple: core.couple,
    hero: core.hero,
    story: core.story,
    venue: core.venue,
    rsvpSettings: core.rsvpSettings,
    closing: core.closing,
    music: core.music,
    guestLinks: core.guestLinks,
  });

  try {
    const docRef = doc(db, INVITATIONS_COL, invitation.id);
    let existingCreatedAt: unknown = null;
    let isCreate = true;

    try {
      const existingSnap = await getDoc(docRef);
      if (existingSnap.exists()) {
        isCreate = false;
        existingCreatedAt = existingSnap.data()?.createdAt ?? null;
      }
    } catch {
      // Non-admin create check may deny get on non-existent docs; treat as create
      isCreate = true;
    }

    await setDoc(docRef, {
      id: invitation.id,
      slug: invitation.slug,
      ownerId,
      themeId: invitation.themeId,
      status: invitation.status,
      primaryLanguage: invitation.primaryLanguage,
      eventDateIso: invitation.eventDateIso,
      timezone: invitation.timezone,
      ...(invitation.customDomain?.trim() ? { customDomain: invitation.customDomain.trim() } : {}),
      rsvpEnabled: invitation.rsvpSettings.enabled,
      payloadJson,
      createdAt: isCreate || !existingCreatedAt ? serverTimestamp() : existingCreatedAt,
      updatedAt: serverTimestamp(),
    });

    // Sync events subcollection
    const existingEventsSnap = await getDocs(collection(db, `${docPath}/events`));
    const nextEventIds = new Set(events.map((e) => e.id));
    for (const oldDoc of existingEventsSnap.docs) {
      if (!nextEventIds.has(oldDoc.id)) {
        await deleteDoc(oldDoc.ref);
      }
    }
    for (const ev of events) {
      await setDoc(doc(db, `${docPath}/events`, ev.id), {
        id: ev.id,
        invitationId: invitation.id,
        titleEn: ev.title.en.trim() || 'Ceremony',
        titleNe: ev.title.ne,
        dateTimeIso: ev.dateTimeIso.trim() || invitation.eventDateIso,
        venueName: ev.venueName.trim() || invitation.venue.name.en || 'Venue TBA',
        venueAddress: ev.venueAddress,
        dressCode: ev.dressCode,
        descriptionEn: ev.description.en,
        descriptionNe: ev.description.ne,
        sortOrder: ev.sortOrder,
      });
    }

    // Sync gallery subcollection
    const existingGallerySnap = await getDocs(collection(db, `${docPath}/gallery`));
    const nextGalleryIds = new Set(gallery.map((g) => g.id));
    for (const oldDoc of existingGallerySnap.docs) {
      if (!nextGalleryIds.has(oldDoc.id)) {
        await deleteDoc(oldDoc.ref);
      }
    }
    for (const item of gallery) {
      await setDoc(doc(db, `${docPath}/gallery`, item.id), {
        id: item.id,
        invitationId: invitation.id,
        url: item.url,
        mediaType: item.mediaType,
        captionEn: item.caption.en,
        captionNe: item.caption.ne,
        sortOrder: item.sortOrder,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
  }
}

export async function deleteInvitationFromFirestore(invitationId: string): Promise<void> {
  const docPath = `${INVITATIONS_COL}/${invitationId}`;
  try {
    // Clean up child subcollections before deleting the parent invitation
    for (const sub of ['events', 'gallery', 'guestUploads', 'rsvps']) {
      const snap = await getDocs(collection(db, `${docPath}/${sub}`));
      for (const child of snap.docs) {
        await deleteDoc(child.ref);
      }
    }
    await deleteDoc(doc(db, INVITATIONS_COL, invitationId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, docPath);
  }
}

export async function syncShowcaseDemosToFirestore(): Promise<number> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required to sync showcase invitations.');
  let count = 0;
  for (const demo of SHOWCASE_INVITATIONS) {
    await saveInvitationToFirestore({
      ...demo,
      ownerId: user.uid,
    });
    count += 1;
  }
  return count;
}

export async function submitPublicRsvp(
  invitation: Invitation,
  draft: RsvpDraftInput,
  isFirestoreBacked: boolean,
): Promise<RsvpSubmission> {
  const rsvpId = `rsvp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  if (isFirestoreBacked) {
    const rsvpsPath = `${INVITATIONS_COL}/${invitation.id}/rsvps`;
    try {
      await setDoc(doc(db, rsvpsPath, rsvpId), {
        id: rsvpId,
        invitationId: invitation.id,
        guestName: draft.guestName.trim(),
        email: draft.email.trim(),
        phone: draft.phone.trim(),
        attendance: draft.attendance,
        guestCount: draft.attendance === 'attending' ? draft.guestCount : 1,
        attendingEvents: draft.attendingEvents,
        mealPreference: draft.mealPreference,
        message: draft.message.trim(),
        ...(draft.guestToken ? { guestToken: draft.guestToken } : {}),
        createdAt: serverTimestamp(),
      });
      return {
        id: rsvpId,
        invitationId: invitation.id,
        ...draft,
        createdAt: new Date().toISOString(),
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, rsvpsPath);
    }
  }

  // Server-backed showcase RSVP endpoint when invitation hasn't been synced to Firestore yet
  const response = await fetch(
    `/api/showcase/invitations/${encodeURIComponent(invitation.id)}/rsvps`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(draft),
    },
  );
  if (!response.ok) {
    const errBody = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || 'Could not save your RSVP. Please try again.');
  }
  const data = (await response.json()) as { rsvp: RsvpSubmission };
  return data.rsvp;
}

export async function createAdminRsvp(
  invitationId: string,
  draft: RsvpDraftInput,
): Promise<RsvpSubmission> {
  const rsvpId = `rsvp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const rsvpsPath = `${INVITATIONS_COL}/${invitationId}/rsvps`;
  try {
    await setDoc(doc(db, rsvpsPath, rsvpId), {
      id: rsvpId,
      invitationId,
      guestName: draft.guestName.trim(),
      email: draft.email.trim(),
      phone: draft.phone.trim(),
      attendance: draft.attendance,
      guestCount: draft.attendance === 'attending' ? Math.max(1, draft.guestCount) : 1,
      attendingEvents: draft.attendingEvents,
      mealPreference: draft.mealPreference,
      message: draft.message.trim(),
      ...(draft.guestToken ? { guestToken: draft.guestToken } : {}),
      createdAt: serverTimestamp(),
    });
    return {
      id: rsvpId,
      invitationId,
      ...draft,
      guestCount: draft.attendance === 'attending' ? Math.max(1, draft.guestCount) : 1,
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, rsvpsPath);
  }
}

export async function updateRsvpInFirestore(
  invitationId: string,
  rsvpId: string,
  patch: Partial<{
    attendance: AttendanceStatus;
    guestCount: number;
    mealPreference: string;
    message: string;
  }>,
): Promise<void> {
  const docPath = `${INVITATIONS_COL}/${invitationId}/rsvps/${rsvpId}`;
  try {
    await updateDoc(doc(db, `${INVITATIONS_COL}/${invitationId}/rsvps`, rsvpId), patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, docPath);
  }
}

export async function listRsvpsForInvitation(invitationId: string): Promise<RsvpSubmission[]> {
  const results: RsvpSubmission[] = [];

  if (auth.currentUser) {
    const rsvpsPath = `${INVITATIONS_COL}/${invitationId}/rsvps`;
    try {
      const snap = await getDocs(
        query(collection(db, rsvpsPath), orderBy('createdAt', 'desc'), limit(200)),
      );
      for (const d of snap.docs) {
        const data = d.data() as Record<string, unknown>;
        results.push({
          id: String(data.id ?? d.id),
          invitationId,
          guestName: String(data.guestName ?? ''),
          email: String(data.email ?? ''),
          phone: String(data.phone ?? ''),
          attendance: (data.attendance as RsvpSubmission['attendance']) ?? 'pending',
          guestCount: Number(data.guestCount ?? 1),
          attendingEvents: Array.isArray(data.attendingEvents)
            ? data.attendingEvents.map(String)
            : [],
          mealPreference: String(data.mealPreference ?? ''),
          message: String(data.message ?? ''),
          guestToken: data.guestToken ? String(data.guestToken) : undefined,
          createdAt: toIsoTimestamp(data.createdAt as { toDate?: () => Date } | string | undefined),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, rsvpsPath);
    }
  }

  return results;
}

export async function listAllRsvpsForAdmin(
  invitations: Invitation[],
): Promise<Array<RsvpSubmission & { invitationTitle: string; invitationSlug: string }>> {
  const all = await Promise.all(
    invitations.map(async (inv) => {
      try {
        const rows = await listRsvpsForInvitation(inv.id);
        return rows.map((row) => ({
          ...row,
          invitationTitle: `${inv.couple.partner1.en} & ${inv.couple.partner2.en}`,
          invitationSlug: inv.slug,
        }));
      } catch {
        return [];
      }
    }),
  );
  return all.flat().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function deleteRsvpFromFirestore(invitationId: string, rsvpId: string): Promise<void> {
  const docPath = `${INVITATIONS_COL}/${invitationId}/rsvps/${rsvpId}`;
  try {
    await deleteDoc(doc(db, `${INVITATIONS_COL}/${invitationId}/rsvps`, rsvpId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, docPath);
  }
}
