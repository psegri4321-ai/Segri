import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, useColorScheme as useDeviceScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { palette, ColorScheme, ThemeColors } from './theme';

type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeCtx {
  mode: ThemeMode;
  scheme: ColorScheme;
  colors: ThemeColors;
  setMode: (m: ThemeMode) => void;
}

const Ctx = createContext<ThemeCtx | null>(null);
const KEY = 'estuda.theme.mode';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const device = useDeviceScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    AsyncStorage.getItem(KEY).then(v => {
      if (v === 'light' || v === 'dark' || v === 'system') {
        setModeState(v);
      }
    });
  }, []);

  const setMode = (m: ThemeMode) => {
    setModeState(m);
    AsyncStorage.setItem(KEY, m).catch(() => {});
  };

  const scheme: ColorScheme = useMemo(() => {
    if (mode === 'system') {
      return (device || Appearance.getColorScheme() || 'light') as ColorScheme;
    }
    return mode;
  }, [mode, device]);

  const colors = palette[scheme];

  return (
    <Ctx.Provider value={{ mode, scheme, colors, setMode }}>
      {children}
    </Ctx.Provider>
  );
}

export function useTheme() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useTheme must be used within ThemeProvider');
  return v;
}
