'use client'

import { useLanguage } from '@/lib/i18n/LanguageProvider'

/**
 * The real language switch: Arabic ⇄ English.
 * Flips <html lang/dir> via the provider, persists the choice, and every
 * shopper-facing component re-renders in the chosen language.
 */
export function LanguageSwitch() {
  const { lang, toggle } = useLanguage()

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
      title={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
      className="flex h-11 min-w-11 cursor-pointer items-center justify-center rounded-full border border-flore-border bg-flore-card px-2 text-xs font-bold tracking-wide text-flore-text-secondary transition-all duration-200 ease-flore hover:border-flore-primary/40 hover:text-flore-primary active:scale-95"
    >
      {lang === 'ar' ? 'EN' : 'ع'}
    </button>
  )
}
