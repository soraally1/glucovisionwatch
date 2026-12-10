import '@/global.css';

import { Platform } from 'react-native';

// Derived directly from assets/images/logo.png (#802818 mahogany, #C82820 crimson watch,
// #C86058 terracotta droplet, #F8D890 butter gold) expressed in soft pastel Bento cards.
export const BrandPalette = {
  crimson: '#802818',      // Deep mahogany-maroon from "GLUC VISION" wordmark
  vermilion: '#C82820',    // Vibrant watch-bezel ruby red from logo.png
  terracotta: '#C86058',   // Warm droplet-mascot terracotta rose from logo.png
  gold: '#F8D890',         // Warm butter-gold from "i" dots & mascot halo
  creamGold: '#FCECC2',    // Soft butter-cream highlight
  blush: '#FADCD8',        // Soft pastel blush Bento card surface
  blushGlass: '#FDEEEB',   // Soft inset highlight window
  peach: '#FCE6D6',        // Soft pastel peach-terracotta Bento card surface
  sand: '#F8F2EC',         // Warm cream-sand neutral Bento tile surface
  mint: '#FCE6D6',         // Warm peach pastel alias (preserves reference Bento cadence)
  sky: '#FADCD8',          // Soft blush pastel alias (preserves reference Bento cadence)
  fog: '#F8F2EC',          // Warm sand neutral alias
  ink: '#3B140E',          // Rich espresso-mahogany ink for display typography & active states
} as const;

export const Radius = {
  card: 28,
  tile: 22,
  pill: 999,
} as const;

export const Colors = {
  light: {
    text: '#3B140E',
    background: '#FFFFFF',
    backgroundElement: '#F8F2EC',
    backgroundSelected: '#FCECC2',
    textSecondary: '#7A4B42',
    textMuted: '#AC867E',
    border: '#EFE3D8',
    primary: '#802818',
    primarySoft: '#FADCD8',
    primaryText: '#FFFFFF',
    accent: '#C82820',
    gold: '#F8D890',
    creamGold: '#FCECC2',
    goldDarkText: '#5C2C0C',
    success: '#2E7D47',
    successSoft: '#DCF2E3',
    warning: '#A35C0A',
    warningSoft: '#FCECC2',
    danger: '#C82820',
    dangerSoft: '#FADCD8',
    ppgGreen: '#802818',
    ppgRed: '#C82820',
    ppgIr: '#D4942A',
    cardShadow: 'rgba(128, 40, 24, 0.08)',
  },
  dark: {
    text: '#FFF6EE',
    background: '#160907',
    backgroundElement: '#24110E',
    backgroundSelected: '#3A1C16',
    textSecondary: '#E7C7BE',
    textMuted: '#A77D74',
    border: '#44221C',
    primary: '#C82820',
    primarySoft: '#3D1510',
    primaryText: '#FFFFFF',
    accent: '#C86058',
    gold: '#F8D890',
    creamGold: '#FCECC2',
    goldDarkText: '#F8D890',
    success: '#4ADE80',
    successSoft: '#133320',
    warning: '#F8D890',
    warningSoft: '#3D2E12',
    danger: '#F87171',
    dangerSoft: '#451212',
    ppgGreen: '#F8D890',
    ppgRed: '#C86058',
    ppgIr: '#FCECC2',
    cardShadow: 'rgba(0, 0, 0, 0.45)',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
