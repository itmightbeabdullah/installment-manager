import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { en } from './en';
import type { Dict } from './en';
import { ur } from './ur';

export type Lang = 'en' | 'ur';
const LANG_KEY = 'im_lang';

const DICTS: Record<Lang, Dict> = { en, ur };

interface I18nCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  /** Translate a key; `{n}` in the string is replaced by params.n. */
  t: (key: keyof Dict, params?: { n?: number | string }) => string;
  /** Pick the label for the current language from a config label pair. */
  L: (labelEn: string, labelUr: string) => string;
}

const Ctx = createContext<I18nCtx | null>(null);

function readLang(): Lang {
  try {
    return localStorage.getItem(LANG_KEY) === 'ur' ? 'ur' : 'en';
  } catch {
    return 'en';
  }
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(readLang);

  useEffect(() => {
    // Language drives document direction: en → ltr, ur → rtl.
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      /* storage unavailable — language still applies for this session */
    }
  }, [lang]);

  const value = useMemo<I18nCtx>(
    () => ({
      lang,
      setLang: setLangState,
      t: (key, params) => {
        const s = DICTS[lang][key] ?? en[key] ?? key;
        return params?.n !== undefined ? s.replace('{n}', String(params.n)) : s;
      },
      L: (labelEn, labelUr) => (lang === 'ur' ? labelUr : labelEn),
    }),
    [lang],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18nCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
