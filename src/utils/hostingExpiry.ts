import type { Invitation } from '../types/invitation';
import { isAudioUpload, type GuestUploadItem } from './mediaValidation';

export const DEFAULT_HOSTING_DAYS = 45;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface HostingStatus {
  hostedAtIso: string;
  durationDays: number;
  expiresAtIso: string;
  daysRemaining: number;
  isExpired: boolean;
  autoResetEnabled: boolean;
  isManaged: boolean;
  lastResetAtIso?: string;
}

export function addDaysIso(baseIso: string, days: number): string {
  const parsed = Date.parse(baseIso);
  const startMs = Number.isFinite(parsed) ? parsed : Date.now();
  const safeDays = Number.isFinite(days) && days > 0 ? Math.round(days) : DEFAULT_HOSTING_DAYS;
  return new Date(startMs + safeDays * MS_PER_DAY).toISOString();
}

export function toDateInputValue(iso: string | undefined): string {
  if (!iso) return new Date().toISOString().slice(0, 10);
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return new Date().toISOString().slice(0, 10);
  return new Date(parsed).toISOString().slice(0, 10);
}

export function resolveHostingStatus(
  invitation: Invitation,
  nowMs: number = Date.now(),
): HostingStatus {
  const isManaged = Boolean(invitation.ownerId && invitation.ownerId !== 'showcase');
  const durationDays =
    invitation.hosting?.durationDays && invitation.hosting.durationDays > 0
      ? Math.round(invitation.hosting.durationDays)
      : DEFAULT_HOSTING_DAYS;
  const rawHostedAt = invitation.hosting?.hostedAtIso || invitation.createdAt;
  const hostedMs = Date.parse(rawHostedAt);
  const hostedAtIso = Number.isFinite(hostedMs)
    ? new Date(hostedMs).toISOString()
    : new Date(nowMs).toISOString();

  const rawExpiresAt = invitation.hosting?.expiresAtIso;
  const expiresMs = rawExpiresAt ? Date.parse(rawExpiresAt) : NaN;
  const expiresAtIso = Number.isFinite(expiresMs)
    ? new Date(expiresMs).toISOString()
    : addDaysIso(hostedAtIso, durationDays);

  const autoResetEnabled = invitation.hosting?.autoResetEnabled !== false;
  const remainingMs = Date.parse(expiresAtIso) - nowMs;
  const daysRemaining = isManaged ? Math.max(0, Math.ceil(remainingMs / MS_PER_DAY)) : durationDays;
  const isExpired = isManaged && autoResetEnabled && remainingMs <= 0;

  return {
    hostedAtIso,
    durationDays,
    expiresAtIso,
    daysRemaining,
    isExpired,
    autoResetEnabled,
    isManaged,
    lastResetAtIso: invitation.hosting?.lastResetAtIso,
  };
}

export function findDefaultTemplate(
  invitation: Invitation,
  showcaseInvitations: Invitation[],
): Invitation | undefined {
  return (
    showcaseInvitations.find((s) => s.slug === invitation.slug) ??
    showcaseInvitations.find((s) => s.themeId === invitation.themeId) ??
    showcaseInvitations[0]
  );
}

/**
 * Returns a copy of `invitation` with all couple-customized content reverted
 * back to its matching showcase default template values while preserving record
 * identity, routing, ownership, status, and hosting metadata.
 */
export function applyDefaultReset(
  invitation: Invitation,
  showcaseInvitations: Invitation[],
  nowIso: string = new Date().toISOString(),
): Invitation {
  const template = findDefaultTemplate(invitation, showcaseInvitations);
  if (!template) return invitation;

  const cloned = structuredClone(template);
  return {
    ...cloned,
    id: invitation.id,
    slug: invitation.slug,
    ownerId: invitation.ownerId,
    themeId: invitation.themeId,
    status: invitation.status,
    primaryLanguage: cloned.primaryLanguage,
    createdAt: invitation.createdAt,
    updatedAt: nowIso,
    events: cloned.events.map((ev) => ({
      ...ev,
      invitationId: invitation.id,
    })),
    gallery: cloned.gallery.map((item) => ({
      ...item,
      invitationId: invitation.id,
    })),
    hosting: {
      hostedAtIso: invitation.hosting?.hostedAtIso || invitation.createdAt,
      durationDays:
        invitation.hosting?.durationDays && invitation.hosting.durationDays > 0
          ? Math.round(invitation.hosting.durationDays)
          : DEFAULT_HOSTING_DAYS,
      expiresAtIso:
        invitation.hosting?.expiresAtIso ||
        addDaysIso(
          invitation.hosting?.hostedAtIso || invitation.createdAt,
          invitation.hosting?.durationDays || DEFAULT_HOSTING_DAYS,
        ),
      autoResetEnabled: invitation.hosting?.autoResetEnabled !== false,
      lastResetAtIso: nowIso,
    },
  };
}

/**
 * Public-facing resolver: automatically shows the default template values once
 * an invitation's 45-day hosting window expires (unless auto-reset is disabled).
 */
export function resolveEffectiveInvitation(
  invitation: Invitation,
  showcaseInvitations: Invitation[],
  nowMs: number = Date.now(),
): { invitation: Invitation; hosting: HostingStatus; wasResetToDefault: boolean } {
  const hosting = resolveHostingStatus(invitation, nowMs);
  if (!hosting.isExpired) {
    return { invitation, hosting, wasResetToDefault: false };
  }
  const reset = applyDefaultReset(
    invitation,
    showcaseInvitations,
    new Date(nowMs).toISOString(),
  );
  return { invitation: reset, hosting, wasResetToDefault: true };
}

function stripExtension(name: string): string {
  return name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
}

/**
 * Resolves the live music track for a public invitation page.
 * - If the admin explicitly configured a custom external audio URL, that track wins.
 * - Otherwise, if an approved client-uploaded audio file exists, play the latest one live.
 */
export function resolveEffectiveMusic(
  baseMusic: Invitation['music'],
  guestUploads: GuestUploadItem[],
): Invitation['music'] {
  if (baseMusic.mode === 'external-url' && baseMusic.audioUrl?.trim()) {
    return baseMusic;
  }

  const approvedAudio = guestUploads
    .filter((u) => u.status === 'approved' && isAudioUpload(u.mimeType, u.url, u.originalName))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  const latest = approvedAudio[0];
  if (!latest) return baseMusic;

  const title =
    latest.caption.en.trim() ||
    (latest.originalName ? stripExtension(latest.originalName) : '') ||
    baseMusic.title ||
    'Wedding Song';

  return {
    enabled: true,
    mode: 'external-url',
    audioUrl: latest.url,
    title,
    artist: latest.uploaderName.trim() || 'Shared Track',
  };
}
