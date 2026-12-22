import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme, type ViewStyle } from 'react-native';
import type { Theme } from './types';

/**
 * "Sun & Ink", taken from the app icon: sun yellow for the hero and highlights, ink for text and
 * primary actions (sun in dark mode), teal for money in, coral for money out.
 */
const light = {
  scheme: 'light' as 'light' | 'dark',
  background: '#FBF9F4',
  surface: '#FFFFFF',
  surfaceMuted: '#F3F1EA',
  border: '#E8E5DC',
  text: '#1A1A2E',
  textMuted: '#5A5D6E',
  textFaint: '#767887',
  primary: '#1A1A2E',
  primaryPressed: '#2C2C45',
  onPrimary: '#FFFFFF',
  primarySoft: '#ECECF2',
  accent: '#FFC83D',
  accentPressed: '#F0B826',
  onAccent: '#1A1A2E',
  accentSoft: '#FFF3D1',
  income: '#0B806D',
  incomeSoft: '#D6F2EC',
  expense: '#D63A40',
  warning: '#B86E00',
  warningSoft: '#FFF0D6',
  danger: '#D63A40',
  dangerSoft: '#FFE3E4',
  /** The yellow balance card; same in both themes. Text on it uses the on-hero colors. */
  hero: '#FFC83D',
  onHero: '#1A1A2E',
  heroPositive: '#075E50',
  heroNegative: '#A11F24',
  tabPill: '#FFC83D',
  tabActive: '#1A1A2E',
  chartIncome: '#13A88F',
  chartExpense: '#FF5A5F',
  overlay: 'rgba(15,15,30,0.45)',
};

const dark: typeof light = {
  scheme: 'dark',
  background: '#12121F',
  surface: '#1C1C2E',
  surfaceMuted: '#26263A',
  border: '#2F2F45',
  text: '#F4F3EE',
  textMuted: '#A9AABB',
  textFaint: '#8A8CA0',
  primary: '#FFC83D',
  primaryPressed: '#F0B826',
  onPrimary: '#1A1A2E',
  primarySoft: '#3A3324',
  accent: '#FFC83D',
  accentPressed: '#F0B826',
  onAccent: '#1A1A2E',
  accentSoft: '#3A3324',
  income: '#3DD9B4',
  incomeSoft: '#1B3838',
  expense: '#FF8085',
  warning: '#F2B84B',
  warningSoft: '#3A3020',
  danger: '#FF8085',
  dangerSoft: '#3D2330',
  hero: '#FFC83D',
  onHero: '#1A1A2E',
  heroPositive: '#075E50',
  heroNegative: '#A11F24',
  tabPill: 'rgba(255,200,61,0.16)',
  tabActive: '#FFC83D',
  chartIncome: '#3DD9B4',
  chartExpense: '#FF7A7E',
  overlay: 'rgba(0,0,0,0.6)',
};

export type Colors = typeof light;

export const font = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
};

export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

/**
 * Soft elevation. In light mode a low, ink-tinted shadow lifts the surface; in dark mode shadows
 * don't read, so surfaces keep a hairline border instead (see Card).
 */
export function elevation(isDark: boolean, level: 1 | 2 = 1): ViewStyle {
  if (isDark) return {};
  return level === 1
    ? { shadowColor: '#1A1A2E', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 }
    : { shadowColor: '#1A1A2E', shadowOpacity: 0.12, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 6 };
}

type ThemeValue = { colors: Colors; isDark: boolean };
const ThemeContext = createContext<ThemeValue>({ colors: light, isDark: false });

/** The user's stored preference wins; "system" follows the device. Light is the default. */
export function ThemeProvider({ preference, children }: { preference?: Theme; children: ReactNode }) {
  const system = useColorScheme();
  const isDark = preference === 'dark' || (preference === 'system' && system === 'dark');
  const value = useMemo(() => ({ colors: isDark ? dark : light, isDark }), [isDark]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
export const useColors = () => useContext(ThemeContext).colors;
