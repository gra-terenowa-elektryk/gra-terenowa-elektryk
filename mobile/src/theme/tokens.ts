export const colors = {
  oat: '#eee5d4',
  oatRaised: '#f2ebe0',
  oatSunken: '#e8dfd0',
  oatLine: 'rgba(29, 74, 53, 0.18)',
  forest: '#1d4a35',
  forestMuted: 'rgba(29, 74, 53, 0.8)',
  tomato: '#f2462e',
  tomatoAction: '#bc341f',
  tomatoPressed: '#c73622',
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
  control: 8,
  card: 16,
  sheet: 28,
} as const;

export const playColors = {
  meadow: '#0f7a45',
  sunSoft: '#ffe1c2',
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
  cta: 56,
} as const;

export const tabularNums = { fontVariant: ['tabular-nums'] as const };

export const fonts = {
  sans: 'IBMPlexSans_400Regular',
  sansSemi: 'IBMPlexSans_600SemiBold',
  sansBold: 'IBMPlexSans_700Bold',
  mono: 'IBMPlexMono_400Regular',
  monoSemi: 'IBMPlexMono_600SemiBold',
} as const;
