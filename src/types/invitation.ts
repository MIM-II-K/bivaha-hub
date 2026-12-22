export type ThemeId =
  | 'contemporary-nepali'
  | 'royal-heritage'
  | 'modern-minimalist'
  | 'garden-romance'
  | 'cinematic-noir'
  | 'destination-wedding'
  | 'modern-editorial'
  | 'fairytale-dream';

export type InvitationStatus = 'draft' | 'published' | 'archived';
export type PrimaryLanguage = 'en' | 'ne' | 'bilingual';
export type ActiveLanguage = 'en' | 'ne' | 'bilingual';
export type AttendanceStatus = 'attending' | 'declining' | 'pending';

export interface BilingualText {
  en: string;
  ne: string;
}

export interface StoryChapter {
  id: string;
  year: string;
  title: BilingualText;
  body: BilingualText;
}

export interface WeddingEvent {
  id: string;
  invitationId: string;
  title: BilingualText;
  dateTimeIso: string;
  venueName: string;
  venueAddress: string;
  dressCode: string;
  description: BilingualText;
  sortOrder: number;
}

export interface GalleryItem {
  id: string;
  invitationId: string;
  url: string;
  mediaType: 'image' | 'video';
  caption: BilingualText;
  sortOrder: number;
}

export interface GuestLinkEntry {
  token: string;
  guestName: string;
  maxGuests: number;
}

export interface HostingConfig {
  hostedAtIso?: string;
  durationDays?: number;
  expiresAtIso?: string;
  autoResetEnabled?: boolean;
  lastResetAtIso?: string;
}

export interface SeoConfig {
  title?: string;
  description?: string;
  cleanRootUrl?: boolean;
}

export interface Invitation {
  id: string;
  slug: string;
  urlAliases?: string[];
  seo?: SeoConfig;
  customDomain?: string;
  themeId: ThemeId;
  status: InvitationStatus;
  ownerId: string;
  primaryLanguage: PrimaryLanguage;
  eventDateIso: string;
  timezone: string;
  couple: {
    partner1: BilingualText;
    partner2: BilingualText;
    parentsNote: BilingualText;
  };
  hero: {
    introEnabled: boolean;
    introTitle: BilingualText;
    headline: BilingualText;
    invitationWording: BilingualText;
    dateDisplay: BilingualText;
    heroImageUrl: string;
    secondaryImageUrl: string;
  };
  story: {
    enabled: boolean;
    title: BilingualText;
    chapters: StoryChapter[];
  };
  venue: {
    name: BilingualText;
    address: BilingualText;
    directions: BilingualText;
    mapUrl: string;
    coordinatesLabel: string;
  };
  rsvpSettings: {
    enabled: boolean;
    deadlineIso: string;
    maxPartySize: number;
    askMealPreference: boolean;
    mealOptions: string[];
    customPrompt: BilingualText;
  };
  closing: {
    title: BilingualText;
    message: BilingualText;
    signOff: BilingualText;
  };
  music: {
    enabled: boolean;
    title: string;
    artist: string;
    mode: 'synthesized-chime' | 'external-url';
    audioUrl?: string;
  };
  hosting?: HostingConfig;
  guestLinks: GuestLinkEntry[];
  events: WeddingEvent[];
  gallery: GalleryItem[];
  createdAt: string;
  updatedAt: string;
}

export interface RsvpSubmission {
  id: string;
  invitationId: string;
  guestName: string;
  email: string;
  phone: string;
  attendance: AttendanceStatus;
  guestCount: number;
  attendingEvents: string[];
  mealPreference: string;
  message: string;
  guestToken?: string;
  createdAt: string;
}

export interface RsvpDraftInput {
  guestName: string;
  email: string;
  phone: string;
  attendance: AttendanceStatus;
  guestCount: number;
  attendingEvents: string[];
  mealPreference: string;
  message: string;
  guestToken?: string;
}

export interface ThemeProps {
  invitation: Invitation;
  activeLanguage: ActiveLanguage;
  onChangeLanguage: (lang: ActiveLanguage) => void;
  guestNameParam?: string;
  guestTokenParam?: string;
  onSubmitRsvp: (draft: RsvpDraftInput) => Promise<RsvpSubmission>;
  isPreview?: boolean;
}

export interface ThemeDescriptor {
  id: ThemeId;
  name: string;
  tagline: string;
  originNote: string;
  palettePreview: [string, string, string];
  typographyLabel: string;
  layoutSignature: string;
  defaultSlug: string;
}

export interface PlatformSettings {
  id: string;
  brandName: string;
  heroEyebrow: string;
  heroTitle: string;
  heroDescription: string;
  featuredSlug: string;
  announcementBanner: string;
  showShowcaseCatalog: boolean;
  allowPublicShareButton: boolean;
  hiddenShowcaseSlugs: string[];
  updatedAt: string;
}

export interface AdminUserRecord {
  uid: string;
  email: string;
  label?: string;
  role: 'admin';
  addedAt?: string;
}
