import { Platform } from 'react-native';

export type ColorScheme = 'light' | 'dark';

export const palette = {
  light: {
    background: '#F5F7FA',
    surface: '#FFFFFF',
    surfaceElevated: '#FFFFFF',
    surfaceMuted: '#EEF1F6',
    textPrimary: '#111827',
    textSecondary: '#6B7280',
    textMuted: '#9CA3AF',
    primary: '#FF5A5F',
    primaryHover: '#E0484D',
    primarySoft: '#FFE7E8',
    secondary: '#2B2D42',
    accent: '#FBBF24',
    accentSoft: '#FEF3C7',
    success: '#22C55E',
    successSoft: '#DCFCE7',
    error: '#EF4444',
    errorSoft: '#FEE2E2',
    warning: '#F97316',
    info: '#3B82F6',
    border: '#E5E7EB',
    overlay: 'rgba(17,24,39,0.5)',
  },
  dark: {
    background: '#0F1115',
    surface: '#1A1D24',
    surfaceElevated: '#252A33',
    surfaceMuted: '#1E222A',
    textPrimary: '#F9FAFB',
    textSecondary: '#9CA3AF',
    textMuted: '#6B7280',
    primary: '#FF8787',
    primaryHover: '#FF6B6B',
    primarySoft: '#3A1F22',
    secondary: '#E5E7EB',
    accent: '#FDE047',
    accentSoft: '#3A3318',
    success: '#4ADE80',
    successSoft: '#1B3A24',
    error: '#F87171',
    errorSoft: '#3A1F1F',
    warning: '#FB923C',
    info: '#60A5FA',
    border: '#2D3748',
    overlay: 'rgba(0,0,0,0.6)',
  },
};

export const subjectColor = (
  scheme: ColorScheme,
  category?: string
): string => {
  const map: Record<string, { light: string; dark: string }> = {
    math: { light: '#FFD6A5', dark: '#5C3F1F' },
    languages: { light: '#FDFFB6', dark: '#544F1B' },
    sciences: { light: '#CAFFBF', dark: '#2F4D2A' },
    humanities: { light: '#9BF6FF', dark: '#1B4F58' },
    arts: { light: '#A0C4FF', dark: '#1F3A6B' },
    other: { light: '#FFC6FF', dark: '#5A2D5A' },
  };
  return (map[category || 'other'] || map.other)[scheme];
};

export const subjectAccent = (category?: string): string => {
  const map: Record<string, string> = {
    math: '#F97316',
    languages: '#EAB308',
    sciences: '#10B981',
    humanities: '#06B6D4',
    arts: '#3B82F6',
    other: '#A855F7',
  };
  return map[category || 'other'] || map.other;
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  full: 9999,
};

export const typography = {
  h1: { fontSize: 30, lineHeight: 36, fontWeight: '800' as const, letterSpacing: -0.5 },
  h2: { fontSize: 24, lineHeight: 30, fontWeight: '700' as const, letterSpacing: -0.3 },
  h3: { fontSize: 20, lineHeight: 26, fontWeight: '700' as const },
  h4: { fontSize: 17, lineHeight: 22, fontWeight: '600' as const },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' as const },
  bodyBold: { fontSize: 15, lineHeight: 22, fontWeight: '600' as const },
  small: { fontSize: 13, lineHeight: 18, fontWeight: '400' as const },
  caption: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700' as const,
    letterSpacing: 0.8,
    textTransform: 'uppercase' as const,
  },
};

export const fontFamily = Platform.select({
  ios: 'System',
  android: 'sans-serif',
  default: 'System',
});

export const shadow = {
  card: Platform.select({
    ios: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.08,
      shadowRadius: 12,
    },
    android: { elevation: 2 },
    default: {},
  }),
  fab: Platform.select({
    ios: {
      shadowColor: '#FF5A5F',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.35,
      shadowRadius: 16,
    },
    android: { elevation: 8 },
    default: {},
  }),
};

export type ThemeColors = typeof palette.light;
