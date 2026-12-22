import type { Invitation } from '../types/invitation';
import { buildInvitationPath, shouldUseCleanRootUrl } from './urlPaths';

export type PrintCardPresetId =
  | 'ivory-crimson'
  | 'obsidian-gold'
  | 'minimal-white'
  | 'sage-botanical';

export type PrintCardSizeId = 'insert-card' | 'square-card' | 'mini-seal';
export type QrErrorLevel = 'M' | 'Q' | 'H';
export type QrExportMode = 'card' | 'qr-only';

export interface PrintCardPreset {
  id: PrintCardPresetId;
  label: string;
  background: string;
  outerBorder: string;
  innerBorder: string;
  primaryText: string;
  secondaryText: string;
  accentText: string;
  qrFg: string;
  qrFrameBg: string;
  qrFrameBorder: string;
}

export interface PrintCardSizeSpec {
  id: PrintCardSizeId;
  label: string;
  shortLabel: string;
  dimensionsLabel: string;
  widthPx: number;
  heightPx: number;
  aspectClass: string;
}

export const PRINT_CARD_PRESETS: PrintCardPreset[] = [
  {
    id: 'ivory-crimson',
    label: 'Ivory & Crimson',
    background: '#FAF6F0',
    outerBorder: '#C19A4B',
    innerBorder: '#E5D8C5',
    primaryText: '#2A1816',
    secondaryText: '#6B5550',
    accentText: '#7E1D1B',
    qrFg: '#2A1816',
    qrFrameBg: '#FFFFFF',
    qrFrameBorder: '#DFCEB6',
  },
  {
    id: 'obsidian-gold',
    label: 'Obsidian & Gold',
    background: '#171412',
    outerBorder: '#C9A45C',
    innerBorder: '#3B3227',
    primaryText: '#F8F3E8',
    secondaryText: '#C5B79E',
    accentText: '#D9B86F',
    qrFg: '#171412',
    qrFrameBg: '#FFFFFF',
    qrFrameBorder: '#C9A45C',
  },
  {
    id: 'minimal-white',
    label: 'Minimal White',
    background: '#FFFFFF',
    outerBorder: '#1C1917',
    innerBorder: '#E7E5E4',
    primaryText: '#1C1917',
    secondaryText: '#57534E',
    accentText: '#44403C',
    qrFg: '#1C1917',
    qrFrameBg: '#FFFFFF',
    qrFrameBorder: '#D6D3D1',
  },
  {
    id: 'sage-botanical',
    label: 'Sage Linen',
    background: '#F2F5F0',
    outerBorder: '#6F846B',
    innerBorder: '#D3DCCF',
    primaryText: '#1E3127',
    secondaryText: '#4C6155',
    accentText: '#2D4F3E',
    qrFg: '#1E3127',
    qrFrameBg: '#FFFFFF',
    qrFrameBorder: '#C7D3C2',
  },
];

export const PRINT_CARD_SIZES: PrintCardSizeSpec[] = [
  {
    id: 'insert-card',
    label: '4 × 6 in Insert Card',
    shortLabel: '4×6" Card',
    dimensionsLabel: '1200 × 1800 px (300 DPI)',
    widthPx: 1200,
    heightPx: 1800,
    aspectClass: 'aspect-[2/3]',
  },
  {
    id: 'square-card',
    label: '3.5 × 3.5 in Square Card',
    shortLabel: '3.5" Square',
    dimensionsLabel: '1050 × 1050 px (300 DPI)',
    widthPx: 1050,
    heightPx: 1050,
    aspectClass: 'aspect-square',
  },
  {
    id: 'mini-seal',
    label: '2.5 × 2.5 in Envelope Seal',
    shortLabel: '2.5" Seal',
    dimensionsLabel: '750 × 750 px (300 DPI)',
    widthPx: 750,
    heightPx: 750,
    aspectClass: 'aspect-square',
  },
];

export const QR_ERROR_LEVELS: { id: QrErrorLevel; label: string; hint: string }[] = [
  { id: 'M', label: 'M (15%)', hint: 'Standard screens & smooth paper' },
  { id: 'Q', label: 'Q (25%)', hint: 'Recommended for printed cards' },
  { id: 'H', label: 'H (30%)', hint: 'Best for textured or matte cardstock' },
];

export function getPrintCardPreset(id: PrintCardPresetId): PrintCardPreset {
  return PRINT_CARD_PRESETS.find((preset) => preset.id === id) ?? PRINT_CARD_PRESETS[0];
}

export function getPrintCardSize(id: PrintCardSizeId): PrintCardSizeSpec {
  return PRINT_CARD_SIZES.find((size) => size.id === id) ?? PRINT_CARD_SIZES[0];
}

export interface BuildQrTargetUrlInput {
  origin: string;
  invitation: Pick<Invitation, 'slug' | 'customDomain' | 'seo'>;
  useCustomDomain?: boolean;
  guestName?: string;
  guestToken?: string;
}

export function buildQrTargetUrl({
  origin,
  invitation,
  useCustomDomain = false,
  guestName = '',
  guestToken = '',
}: BuildQrTargetUrlInput): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const trimmedDomain = invitation.customDomain?.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '') ?? '';
  const invPath = buildInvitationPath(invitation.slug, shouldUseCleanRootUrl(invitation));

  const baseUrl = useCustomDomain && trimmedDomain ? `https://${trimmedDomain}` : `${cleanOrigin}${invPath}`;

  const queryParams = new URLSearchParams();
  if (guestToken.trim()) {
    queryParams.set('invite', guestToken.trim());
  }
  if (guestName.trim()) {
    queryParams.set('guest', guestName.trim());
  }

  const query = queryParams.toString();
  return query ? `${baseUrl}?${query}` : baseUrl;
}

export function formatPrintableUrl(url: string): string {
  return url.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
}

export function buildPrintCardFilename(input: {
  slug: string;
  presetId: PrintCardPresetId;
  sizeId: PrintCardSizeId;
  mode: QrExportMode;
  format: 'png' | 'svg';
  guestName?: string;
}): string {
  const sanitizePart = (value: string) =>
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  const slugPart = sanitizePart(input.slug) || 'wedding-invitation';
  const guestPart = input.guestName ? sanitizePart(input.guestName) : '';
  const parts = [slugPart];

  if (guestPart) {
    parts.push(guestPart.slice(0, 24));
  }

  if (input.mode === 'qr-only') {
    parts.push('qr');
  } else {
    parts.push(input.presetId, input.sizeId);
  }

  return `${parts.join('-')}.${input.format}`;
}

export function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function wrapTextLines(text: string, maxCharsPerLine: number, maxLines = 2): string[] {
  const normalized = text.trim().replace(/\s+/g, ' ');
  if (!normalized) return [];
  if (normalized.length <= maxCharsPerLine || maxLines <= 1) {
    return [normalized];
  }

  const words = normalized.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) {
        break;
      }
    }
  }

  const consumedWords = lines.join(' ').split(' ').filter(Boolean).length;
  const remaining = words.slice(consumedWords).join(' ');
  if (remaining) {
    const trimmed =
      remaining.length > maxCharsPerLine
        ? `${remaining.slice(0, Math.max(1, maxCharsPerLine - 1)).trimEnd()}…`
        : remaining;
    lines.push(trimmed);
  } else if (current) {
    lines.push(current);
  }

  return lines.slice(0, maxLines);
}
