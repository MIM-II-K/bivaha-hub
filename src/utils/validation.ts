import type { RsvpDraftInput } from '../types/invitation';

export function normalizeSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 96);
}

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9-]{3,96}$/.test(slug);
}

export function isValidCustomDomain(domain: string): boolean {
  if (!domain.trim()) return true;
  return /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.[a-z0-9-]{1,63})+$/i.test(domain.trim()) && domain.trim().length <= 253;
}

export function sanitizeExternalUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('data:image/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export interface RsvpValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof RsvpDraftInput, string>>;
}

export function validateRsvpDraft(
  draft: RsvpDraftInput,
  maxPartySize: number = 10,
): RsvpValidationResult {
  const errors: Partial<Record<keyof RsvpDraftInput, string>> = {};

  const name = draft.guestName.trim();
  if (!name) {
    errors.guestName = 'Please enter your full name.';
  } else if (name.length > 120) {
    errors.guestName = 'Name must be 120 characters or fewer.';
  }

  const email = draft.email.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }

  const phone = draft.phone.trim();
  if (!email && !phone) {
    errors.phone = 'Provide either an email address or phone number.';
  } else if (phone && phone.length > 40) {
    errors.phone = 'Phone number is too long.';
  }

  if (draft.attendance === 'attending') {
    if (!Number.isFinite(draft.guestCount) || draft.guestCount < 1 || draft.guestCount > maxPartySize) {
      errors.guestCount = `Party size must be between 1 and ${maxPartySize}.`;
    }
  }

  if (draft.message.length > 800) {
    errors.message = 'Message must be 800 characters or fewer.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
