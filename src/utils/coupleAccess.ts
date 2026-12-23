export interface CoupleAccessConfig {
  enabled: boolean;
  emails: string[];
  updatedAt?: string;
}

export const MAX_COUPLE_EMAILS = 10;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(email: string | null | undefined): string {
  return (email ?? '').trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  return normalized.length >= 5 && normalized.length <= 160 && EMAIL_RE.test(normalized);
}

export function sanitizeCoupleEmails(emails: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of emails) {
    const clean = normalizeEmail(raw);
    if (!isValidEmail(clean) || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
    if (result.length >= MAX_COUPLE_EMAILS) break;
  }
  return result;
}

export function isAuthorizedCoupleEmail(
  email: string | null | undefined,
  emailVerified: boolean,
  coupleEmails: string[],
  adminEmail: string,
  enabled = true,
): boolean {
  if (!emailVerified) return false;
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  if (normalized === normalizeEmail(adminEmail)) return true;
  if (!enabled) return false;
  const allowed = new Set(coupleEmails.map(normalizeEmail));
  return allowed.has(normalized);
}

export function buildCoupleEditUrl(baseInvitationUrl: string): string {
  try {
    const parsed = new URL(baseInvitationUrl);
    parsed.searchParams.set('couple', '1');
    return parsed.toString();
  } catch {
    const [withoutHash, hash] = baseInvitationUrl.split('#');
    const sep = withoutHash.includes('?') ? '&' : '?';
    const next = withoutHash.includes('couple=1')
      ? withoutHash
      : `${withoutHash}${sep}couple=1`;
    return hash ? `${next}#${hash}` : next;
  }
}

export function shouldShowCoupleModePrompt(search: string): boolean {
  const params = new URLSearchParams(search);
  const val = params.get('couple');
  return val === '1' || val === 'true';
}
