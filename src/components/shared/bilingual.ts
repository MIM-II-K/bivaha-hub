import type { ActiveLanguage, BilingualText, Invitation } from '../../types/invitation';

export function pickText(text: BilingualText | undefined, lang: ActiveLanguage): string {
  if (!text) return '';
  if (lang === 'ne') return text.ne.trim() || text.en;
  return text.en.trim() || text.ne;
}

export function pickSecondaryText(text: BilingualText | undefined, lang: ActiveLanguage): string {
  if (!text) return '';
  if (lang === 'bilingual' && text.ne.trim() && text.ne.trim() !== text.en.trim()) {
    return text.ne;
  }
  return '';
}

export function hasNepaliContent(invitation: Invitation): boolean {
  return Boolean(
    invitation.couple.partner1.ne.trim() ||
      invitation.couple.partner2.ne.trim() ||
      invitation.hero.headline.ne.trim() ||
      invitation.hero.invitationWording.ne.trim(),
  );
}
