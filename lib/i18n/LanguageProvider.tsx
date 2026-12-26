'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { dictionaries, type TranslationKey } from './dictionaries'

export type Lang = 'ar' | 'en'

const STORAGE_KEY = 'flore-lang'
const COOKIE_KEY = 'flore-lang'

interface LanguageContextValue {
  lang: Lang
  dir: 'rtl' | 'ltr'
  /** Translate a key, interpolating `{token}` placeholders. Falls back to Arabic, then the key itself. */
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
  setLang: (lang: Lang) => void
  toggle: () => void
}

const LanguageContext = createContext<LanguageContextValue | null>(null)

function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (match, token: string) =>
    token in vars ? String(vars[token]) : match
  )
}

/**
 * Arabic fallback for anything rendered outside the provider (e.g. unit
 * tests): the UI never crashes and stays Arabic-first by default.
 */
const arabicFallback: LanguageContextValue = {
  lang: 'ar',
  dir: 'rtl',
  t: (key, vars) => interpolate(dictionaries.ar[key] ?? key, vars),
  setLang: () => {},
  toggle: () => {},
}

/**
 * Arabic-first language provider.
 * - The server always renders Arabic/RTL (first visit = full Arabic experience).
 * - On mount, a saved preference (localStorage + cookie) is applied instantly;
 *   every shopper-facing client component re-renders in the chosen language
 *   and <html lang/dir> flip to LTR for English.
 * - The cookie makes the preference available to any future server-side work
 *   without changing any route or URL.
 */
export function LanguageProvider({ children }: { children: ReactNode }) {
  // SSR and first paint are always Arabic — no hydration mismatch.
  const [lang, setLangState] = useState<Lang>('ar')

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved === 'en' || saved === 'ar') {
        setLangState(saved)
      }
    } catch {
      // Private browsing: stay Arabic, the switcher still works in-session.
    }
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.lang = lang
    root.dir = lang === 'ar' ? 'rtl' : 'ltr'
  }, [lang])

  const setLang = useCallback((next: Lang) => {
    setLangState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
      document.cookie = `${COOKIE_KEY}=${next};path=/;max-age=31536000;samesite=lax`
    } catch {
      // Private browsing: in-session switch only.
    }
  }, [])

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) => {
      const entry = dictionaries[lang][key] ?? dictionaries.ar[key] ?? key
      return interpolate(entry, vars)
    },
    [lang]
  )

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      dir: lang === 'ar' ? ('rtl' as const) : ('ltr' as const),
      t,
      setLang,
      toggle: () => setLang(lang === 'ar' ? 'en' : 'ar'),
    }),
    [lang, t, setLang]
  )

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage(): LanguageContextValue {
  const context = useContext(LanguageContext)
  return context ?? arabicFallback
}
