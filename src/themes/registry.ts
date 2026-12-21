import type { ComponentType } from 'react';
import { SHOWCASE_INVITATIONS, THEME_DESCRIPTORS } from '../data/showcaseCatalog';
import type { ThemeDescriptor, ThemeId, ThemeProps } from '../types/invitation';
import { CinematicNoirTheme } from './cinematic-noir/CinematicNoirTheme';
import { ContemporaryNepaliTheme } from './contemporary-nepali/ContemporaryNepaliTheme';
import { DestinationWeddingTheme } from './destination-wedding/DestinationWeddingTheme';
import { FairytaleDreamTheme } from './fairytale-dream/FairytaleDreamTheme';
import { GardenRomanceTheme } from './garden-romance/GardenRomanceTheme';
import { ModernEditorialTheme } from './modern-editorial/ModernEditorialTheme';
import { ModernMinimalistTheme } from './modern-minimalist/ModernMinimalistTheme';
import { RoyalHeritageTheme } from './royal-heritage/RoyalHeritageTheme';

export interface RegisteredTheme {
  descriptor: ThemeDescriptor;
  Component: ComponentType<ThemeProps>;
}

export const THEME_REGISTRY: Record<ThemeId, RegisteredTheme> = {
  'contemporary-nepali': {
    descriptor: THEME_DESCRIPTORS.find((t) => t.id === 'contemporary-nepali')!,
    Component: ContemporaryNepaliTheme,
  },
  'royal-heritage': {
    descriptor: THEME_DESCRIPTORS.find((t) => t.id === 'royal-heritage')!,
    Component: RoyalHeritageTheme,
  },
  'modern-minimalist': {
    descriptor: THEME_DESCRIPTORS.find((t) => t.id === 'modern-minimalist')!,
    Component: ModernMinimalistTheme,
  },
  'garden-romance': {
    descriptor: THEME_DESCRIPTORS.find((t) => t.id === 'garden-romance')!,
    Component: GardenRomanceTheme,
  },
  'cinematic-noir': {
    descriptor: THEME_DESCRIPTORS.find((t) => t.id === 'cinematic-noir')!,
    Component: CinematicNoirTheme,
  },
  'destination-wedding': {
    descriptor: THEME_DESCRIPTORS.find((t) => t.id === 'destination-wedding')!,
    Component: DestinationWeddingTheme,
  },
  'modern-editorial': {
    descriptor: THEME_DESCRIPTORS.find((t) => t.id === 'modern-editorial')!,
    Component: ModernEditorialTheme,
  },
  'fairytale-dream': {
    descriptor: THEME_DESCRIPTORS.find((t) => t.id === 'fairytale-dream')!,
    Component: FairytaleDreamTheme,
  },
};

export function getThemeComponent(themeId: ThemeId): ComponentType<ThemeProps> {
  return (THEME_REGISTRY[themeId] ?? THEME_REGISTRY['contemporary-nepali']).Component;
}

export function getSampleInvitationForTheme(themeId: ThemeId) {
  return SHOWCASE_INVITATIONS.find((inv) => inv.themeId === themeId) ?? SHOWCASE_INVITATIONS[0];
}
