import type { Invitation } from '../types/invitation';
import { isValidSlug, normalizeSlug } from './validation';

/**
 * Top-level URL segments reserved by the app shell, static assets, API routes,
 * or standard web crawlers. Custom invitation slugs may never claim these.
 */
export const RESERVED_SLUGS = new Set<string>([
  'admin',
  'api',
  'uploads',
  'assets',
  'static',
  'images',
  'media',
  'src',
  'public',
  'favicon',
  'robots',
  'sitemap',
  'index',
  'home',
  'login',
  'logout',
  'signin',
  'signup',
  'auth',
  'privacy',
  'terms',
  'help',
  'support',
  'themes',
  'settings',
  'studio',
  'dashboard',
  'preview',
  'share',
  'qr',
  'rsvp',
  'rsvps',
  'health',
  'status',
  'i',
]);

const MAX_ALIASES = 10;

export function isReservedSlug(slug: string): boolean {
  const normalized = normalizeSlug(slug);
  if (!normalized) return false;
  return RESERVED_SLUGS.has(normalized);
}

export function isValidCustomSlug(slug: string): boolean {
  const normalized = normalizeSlug(slug);
  return slug === normalized && isValidSlug(normalized) && !RESERVED_SLUGS.has(normalized);
}

export function getCustomSlugValidationError(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return 'Custom URL cannot be empty.';
  const normalized = normalizeSlug(trimmed);
  if (!normalized) return 'Use lowercase letters, numbers, or hyphens.';
  if (normalized.length < 3) return 'Custom URL must be at least 3 characters.';
  if (normalized.length > 96) return 'Custom URL must be 96 characters or fewer.';
  if (RESERVED_SLUGS.has(normalized)) {
    return `"/${normalized}" is reserved by the platform. Choose a different custom URL.`;
  }
  if (!isValidSlug(normalized)) {
    return 'Use only lowercase letters, numbers, and hyphens.';
  }
  return null;
}

/**
 * Parses either a legacy `/i/:slug` path or a clean root-level `/:slug` path.
 * Returns null for `/`, `/admin`, `/api/*`, `/uploads/*`, static files with
 * extensions (e.g., `/favicon.ico`, `/robots.txt`), multi-segment unknown paths,
 * and reserved platform segments.
 */
export function extractSlugFromPathname(pathname: string): string | null {
  const clean = pathname.split('?')[0].split('#')[0];
  if (!clean || clean === '/') return null;

  // Legacy `/i/:slug` invitations always resolve
  if (clean.startsWith('/i/')) {
    const seg = clean.slice(3).split('/')[0]?.trim() ?? '';
    if (!seg || seg.includes('.')) return null;
    return decodeURIComponent(seg);
  }

  // Strip leading and trailing slashes for single-segment clean URLs
  const trimmed = clean.replace(/^\/+|\/+$/g, '');
  if (!trimmed || trimmed.includes('/')) return null;
  // Ignore static files and dot-paths (e.g., favicon.ico, robots.txt, .well-known)
  if (trimmed.includes('.')) return null;

  const decoded = (() => {
    try {
      return decodeURIComponent(trimmed).toLowerCase();
    } catch {
      return '';
    }
  })();

  if (!decoded || RESERVED_SLUGS.has(decoded)) return null;
  return decoded;
}

export function shouldUseCleanRootUrl(invitation?: Pick<Invitation, 'seo'> | null): boolean {
  return invitation?.seo?.cleanRootUrl !== false;
}

export function buildInvitationPath(slug: string, useCleanRoot: boolean = true): string {
  const cleanSlug = encodeURIComponent(normalizeSlug(slug) || slug.trim());
  return useCleanRoot ? `/${cleanSlug}` : `/i/${cleanSlug}`;
}

export function buildAbsoluteInvitationUrl(
  origin: string,
  slug: string,
  useCleanRoot: boolean = true,
): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return `${cleanOrigin}${buildInvitationPath(slug, useCleanRoot)}`;
}

function firstToken(text: string): string {
  return normalizeSlug(text.split(/\s+/)[0] ?? '');
}

function extractYear(isoDate: string): string {
  const m = /^(\d{4})/.exec(isoDate.trim());
  return m ? m[1] : '';
}

function extractVenueShort(venueName: string): string {
  const cleaned = venueName
    .replace(/\b(the|hotel|resort|garden|palace|hall|courtyard|heritage|boutique|and|of|in|at)\b/gi, ' ')
    .trim();
  const tokens = cleaned
    .split(/[\s,]+/)
    .map((t) => normalizeSlug(t))
    .filter((t) => t.length >= 3);
  return tokens[0] ?? '';
}

/**
 * Generates up to 4 readable, search-friendly custom URL suggestions from
 * couple names, venue/city, and wedding year.
 */
export function suggestManualSlugs(
  inv: Pick<Invitation, 'couple' | 'venue' | 'eventDateIso' | 'slug'>,
): string[] {
  const p1 = firstToken(inv.couple.partner1.en);
  const p2 = firstToken(inv.couple.partner2.en);
  const venueWord = extractVenueShort(inv.venue.name.en) || extractVenueShort(inv.venue.address.en);
  const year = extractYear(inv.eventDateIso);

  const rawCandidates = [
    p1 && p2 ? `${p1}-weds-${p2}` : '',
    p1 && p2 && venueWord ? `${p1}-${p2}-${venueWord}` : '',
    p1 && p2 && year ? `${p1}-${p2}-${year}` : '',
    p1 && p2 ? `${p1}-and-${p2}` : '',
    venueWord && year ? `wedding-${venueWord}-${year}` : '',
  ];

  const seen = new Set<string>();
  const suggestions: string[] = [];

  for (const candidate of rawCandidates) {
    const slug = normalizeSlug(candidate);
    if (!slug || !isValidSlug(slug) || RESERVED_SLUGS.has(slug)) continue;
    if (seen.has(slug)) continue;
    seen.add(slug);
    suggestions.push(slug);
    if (suggestions.length >= 4) break;
  }

  return suggestions;
}

/**
 * Preserves a previously published URL as an alias when an invitation's slug is
 * renamed, so already-printed QR codes and shared links continue working.
 */
export function mergeAliasOnSlugChange(
  existingAliases: string[] | undefined,
  previousSlug: string | undefined,
  nextSlug: string,
): string[] {
  const target = normalizeSlug(nextSlug);
  const unique = new Set<string>();

  for (const entry of existingAliases ?? []) {
    const normalized = normalizeSlug(entry);
    if (normalized && normalized !== target && isValidSlug(normalized) && !RESERVED_SLUGS.has(normalized)) {
      unique.add(normalized);
    }
  }

  if (previousSlug) {
    const prev = normalizeSlug(previousSlug);
    if (prev && prev !== target && isValidSlug(prev) && !RESERVED_SLUGS.has(prev)) {
      unique.add(prev);
    }
  }

  return Array.from(unique).slice(0, MAX_ALIASES);
}

export interface SlugConflictResult {
  conflictingInvitation: Invitation;
  matchedVia: 'slug' | 'alias';
}

export function isSlugConflicting(
  candidateSlug: string,
  currentInvitationId: string,
  allInvitations: Invitation[],
): SlugConflictResult | null {
  const normalized = normalizeSlug(candidateSlug);
  if (!normalized) return null;

  for (const inv of allInvitations) {
    if (inv.id === currentInvitationId) continue;
    if (normalizeSlug(inv.slug) === normalized) {
      return { conflictingInvitation: inv, matchedVia: 'slug' };
    }
    if ((inv.urlAliases ?? []).some((a) => normalizeSlug(a) === normalized)) {
      return { conflictingInvitation: inv, matchedVia: 'alias' };
    }
  }

  return null;
}

export function resolveSeoTitle(inv: Invitation): string {
  const custom = inv.seo?.title?.trim();
  if (custom) return custom;
  const p1 = inv.couple.partner1.en.trim();
  const p2 = inv.couple.partner2.en.trim();
  const venue = inv.venue.name.en.trim();
  if (p1 && p2 && venue) return `${p1} & ${p2} — Wedding Invitation | ${venue}`;
  if (p1 && p2) return `${p1} & ${p2} — Wedding Invitation`;
  return 'Wedding Invitation';
}

export function resolveSeoDescription(inv: Invitation): string {
  const custom = inv.seo?.description?.trim();
  if (custom) return custom;
  const parts = [
    inv.hero.invitationWording.en.trim() || inv.hero.headline.en.trim(),
    inv.hero.dateDisplay.en.trim(),
    inv.venue.name.en.trim(),
  ].filter(Boolean);
  return parts.join(' · ').slice(0, 220);
}

export function buildInvitationJsonLd(inv: Invitation, canonicalUrl: string): Record<string, unknown> {
  const name = `${inv.couple.partner1.en} & ${inv.couple.partner2.en} Wedding`;
  const description = resolveSeoDescription(inv);
  const image = inv.hero.heroImageUrl?.startsWith('http') ? inv.hero.heroImageUrl : undefined;

  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name,
    description,
    url: canonicalUrl,
    ...(inv.eventDateIso ? { startDate: inv.eventDateIso } : {}),
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: 'https://schema.org/EventScheduled',
    ...(image ? { image: [image] } : {}),
    location: {
      '@type': 'Place',
      name: inv.venue.name.en || 'Wedding Venue',
      ...(inv.venue.address.en ? { address: inv.venue.address.en } : {}),
    },
    organizer: {
      '@type': 'Organization',
      name: `${inv.couple.partner1.en} & ${inv.couple.partner2.en}`,
    },
  };
}
