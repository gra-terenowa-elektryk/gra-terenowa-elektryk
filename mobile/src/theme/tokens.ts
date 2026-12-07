export const colors = {
  page: '#f7f9fb',
  surface: '#ffffff',
  surfaceMuted: '#f1f5f9',
  border: '#e2e8f0',
  ink: '#0f172a',
  inkMuted: '#64748b',

  duoGreen: '#2e8600',
  duoGreenBright: '#58cc02',
  duoGreenPressed: '#1f5e00',
  duoGreenSoft: '#d7ffb8',
  duoGreenText: '#276800',

  duoBlue: '#0b74b8',
  duoBlueBright: '#1cb0f6',
  duoBlueSoft: '#ddf4ff',
  duoBlueText: '#0969a2',

  duoRed: '#d92d20',
  duoRedPressed: '#a11d13',
  duoGold: '#ffc800',
  duoGoldText: '#7a4f01',

  onPrimary: '#ffffff',

  /** @deprecated używaj colors.page */
  oat: '#f7f9fb',
  /** @deprecated używaj colors.surface */
  oatRaised: '#ffffff',
  /** @deprecated używaj colors.surfaceMuted */
  oatSunken: '#f1f5f9',
  /** @deprecated używaj colors.border */
  oatLine: '#e2e8f0',
  /** @deprecated używaj colors.ink */
  forest: '#0f172a',
  /** @deprecated używaj colors.inkMuted */
  forestMuted: '#64748b',
  /** @deprecated używaj colors.duoRed */
  tomato: '#ff4b4b',
  tomatoAction: '#2e8600',
  tomatoPressed: '#1f5e00',
  onTomato: '#ffffff',
} as const;

export const space = {
  50: 4,
  100: 8,
  150: 12,
  200: 16,
  300: 24,
  400: 32,
  500: 40,
  600: 48,
  800: 64,
} as const;

export const radius = {
  control: 12,
  card: 16,
  sheet: 24,
} as const;

export const playColors = {
  meadow: '#2e8600',
  sunSoft: '#ddf4ff',
  inkOnMeadow: '#f4fff8',
} as const;

export const typography = {
  hero: 32,
  title: 24,
  subtitle: 20,
  body: 16,
  label: 14,
} as const;

export const size = {
  cta: 54,
} as const;

export const tabularNums = { fontVariant: ['tabular-nums'] as const };

export const fonts = {
  display: 'Outfit_700Bold',
  displayExtra: 'Outfit_800ExtraBold',
  sans: 'DMSans_400Regular',
  sansSemi: 'DMSans_600SemiBold',
  sansBold: 'DMSans_700Bold',
  mono: 'JetBrainsMono_400Regular',
  monoSemi: 'JetBrainsMono_600SemiBold',
} as const;