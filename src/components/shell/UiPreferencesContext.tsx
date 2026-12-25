'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

export type UiLang = 'ar' | 'en';
export type UiTheme = 'light' | 'dark';

interface UiPrefs {
  lang: UiLang;
  theme: UiTheme;
  workspaceId: string;
  setLang: (lang: UiLang) => void;
  setTheme: (theme: UiTheme) => void;
  setWorkspaceId: (id: string) => void;
}

const UiPreferencesContext = createContext<UiPrefs>({
  lang: 'ar',
  theme: 'light',
  workspaceId: 'ws_mghal_main',
  setLang: () => undefined,
  setTheme: () => undefined,
  setWorkspaceId: () => undefined,
});

export function UiPreferencesProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<UiLang>('ar');
  const [theme, setThemeState] = useState<UiTheme>('light');
  const [workspaceId, setWorkspaceIdState] = useState<string>('ws_mghal_main');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const savedLang = window.localStorage.getItem('mghal_lang') as UiLang | null;
      const savedTheme = window.localStorage.getItem('mghal_theme') as UiTheme | null;
      const savedWs = window.localStorage.getItem('mghal_ws');
      if (savedLang === 'ar' || savedLang === 'en') setLangState(savedLang);
      if (savedTheme === 'light' || savedTheme === 'dark') setThemeState(savedTheme);
      if (savedWs) setWorkspaceIdState(savedWs);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.setAttribute('data-theme', theme);
  }, [lang, theme]);

  const setLang = (next: UiLang) => {
    setLangState(next);
    window.localStorage.setItem('mghal_lang', next);
  };

  const setTheme = (next: UiTheme) => {
    setThemeState(next);
    window.localStorage.setItem('mghal_theme', next);
  };

  const setWorkspaceId = (id: string) => {
    setWorkspaceIdState(id);
    window.localStorage.setItem('mghal_ws', id);
  };

  return (
    <UiPreferencesContext.Provider
      value={{ lang, theme, workspaceId, setLang, setTheme, setWorkspaceId }}
    >
      {children}
    </UiPreferencesContext.Provider>
  );
}

export function useUiPreferences() {
  return useContext(UiPreferencesContext);
}
