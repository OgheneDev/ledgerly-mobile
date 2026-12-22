import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import type { Theme } from './types';

/** Premium, minimal: off-white / charcoal, deep forest green, muted lime. */
const light = {
  scheme: 'light' as 'light' | 'dark',
  background: '#F7F7F4',
  surface: '#FFFFFF',
  surfaceMuted: '#F0F1EC',
  border: '#E4E5DF',
  text: '#16181A',
  textMuted: '#5E6460',
  textFaint: '#8E948F',
  primary: '#1F4D3A',
  primaryPressed: '#173B2C',
  onPrimary: '#FFFFFF',
  primarySoft: '#E3ECE6',
  accent: '#B5C97A',
  accentSoft: '#EEF3DC',
  income: '#2E7D57',
  expense: '#B5483B',
  warning: '#B7791F',
  warningSoft: '#FBF1DD',
  danger: '#B5483B',
  dangerSoft: '#F8E5E2',
  chartIncome: '#1F4D3A',
  chartExpense: '#B5C97A',
  overlay: 'rgba(10,12,11,0.4)',
};

const dark: typeof light = {
  scheme: 'dark',
  background: '#17181A',
  surface: '#1F2123',
  surfaceMuted: '#26292B',
  border: '#2F3335',
  text: '#F1F2EE',
  textMuted: '#A7ADA8',
  textFaint: '#767C78',
  primary: '#7FB89A',
  primaryPressed: '#6AA587',
  onPrimary: '#0F1A15',
  primarySoft: '#21332A',
  accent: '#C3D68A',
  accentSoft: '#2C3320',
  income: '#7FC29E',
  expense: '#E58B7E',
  warning: '#E0AD5C',
  warningSoft: '#3A3020',
  danger: '#E58B7E',
  dangerSoft: '#3A2522',
  chartIncome: '#7FB89A',
  chartExpense: '#C3D68A',
  overlay: 'rgba(0,0,0,0.55)',
};

export type Colors = typeof light;

export const font = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
};

export const radius = { sm: 8, md: 12, lg: 14, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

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
