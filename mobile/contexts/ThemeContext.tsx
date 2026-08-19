import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme as useSystemColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabase';
import { useOptionalAuth } from '@/contexts/AuthContext';
import {
  parseFontScale,
  parseThemePalette,
  resolveTheme,
  scaleFontSizes,
  scaleTypography,
  ScaledFontSize,
  ScaledTypography,
  ThemeColors,
  ThemeMode,
  ThemePalette,
  FontScalePreset,
} from '@/constants/theme';

type ThemeContextType = {
  colors: ThemeColors;
  mode: ThemeMode;
  palette: ThemePalette;
  isDark: boolean;
  setMode: (mode: ThemeMode) => void;
  setPalette: (palette: ThemePalette) => void;
  fontSize: ScaledFontSize;
  typography: ScaledTypography;
  fontScale: FontScalePreset | 'custom';
  fontMultiplier: number;
  setFontScale: (scale: FontScalePreset | `custom:${number}`) => Promise<void>;
};

const STORAGE_KEY = '@studly_theme_mode';
const PALETTE_STORAGE_KEY = '@studly_theme_palette';
const FONT_STORAGE_KEY = '@studly_font_scale';
const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useSystemColorScheme();
  const { user } = useOptionalAuth() ?? { user: null };
  const [mode, setModeState] = useState<ThemeMode>('system');
  const [palette, setPaletteState] = useState<ThemePalette>('academicBlue');
  const [fontScaleStored, setFontScaleStored] = useState('moderate');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(STORAGE_KEY),
      AsyncStorage.getItem(PALETTE_STORAGE_KEY),
      AsyncStorage.getItem(FONT_STORAGE_KEY),
    ]).then(([storedTheme, storedPalette, storedFont]) => {
      if (storedTheme === 'light' || storedTheme === 'dark' || storedTheme === 'system') {
        setModeState(storedTheme);
      }
      setPaletteState(parseThemePalette(storedPalette));
      if (storedFont) setFontScaleStored(storedFont);
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    supabase
      .from('user_settings')
      .select('theme_mode, font_scale, theme_palette')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.theme_mode) setModeState(data.theme_mode as ThemeMode);
        if (data?.font_scale) setFontScaleStored(data.font_scale);
        if (data?.theme_palette) setPaletteState(parseThemePalette(data.theme_palette));
      });
  }, [user]);

  const isDark = mode === 'dark' || (mode === 'system' && systemScheme === 'dark');
  const colors = useMemo(() => resolveTheme(isDark, palette), [isDark, palette]);

  const { preset: fontScale, multiplier: fontMultiplier } = useMemo(
    () => parseFontScale(fontScaleStored),
    [fontScaleStored]
  );
  const fontSize = useMemo(() => scaleFontSizes(fontMultiplier), [fontMultiplier]);
  const typography = useMemo(() => scaleTypography(fontMultiplier), [fontMultiplier]);

  const persistSettings = async (patch: Record<string, string>) => {
    if (!user) return;
    await supabase.from('user_settings').upsert({
      user_id: user.id,
      ...patch,
      updated_at: new Date().toISOString(),
    });
  };

  const setMode = async (newMode: ThemeMode) => {
    setModeState(newMode);
    await AsyncStorage.setItem(STORAGE_KEY, newMode);
    await persistSettings({ theme_mode: newMode });
  };

  const setPalette = async (newPalette: ThemePalette) => {
    setPaletteState(newPalette);
    await AsyncStorage.setItem(PALETTE_STORAGE_KEY, newPalette);
    await persistSettings({ theme_palette: newPalette });
  };

  const setFontScale = async (scale: FontScalePreset | `custom:${number}`) => {
    const value = typeof scale === 'string' && scale.startsWith('custom:') ? scale : scale;
    setFontScaleStored(value);
    await AsyncStorage.setItem(FONT_STORAGE_KEY, value);
    await persistSettings({ font_scale: value });
  };

  if (!loaded) {
    return (
      <ThemeContext.Provider
        value={{
          colors: resolveTheme(true, 'academicBlue'),
          mode: 'system',
          palette: 'academicBlue',
          isDark: true,
          setMode: async () => {},
          setPalette: async () => {},
          fontSize: scaleFontSizes(1),
          typography: scaleTypography(1),
          fontScale: 'moderate',
          fontMultiplier: 1,
          setFontScale: async () => {},
        }}>
        {children}
      </ThemeContext.Provider>
    );
  }

  return (
    <ThemeContext.Provider
      value={{
        colors,
        mode,
        palette,
        isDark,
        setMode,
        setPalette,
        fontSize,
        typography,
        fontScale,
        fontMultiplier,
        setFontScale,
      }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}

/** @deprecated import FontSize from useTheme().fontSize instead */
export function useFontSize() {
  return useTheme().fontSize;
}
