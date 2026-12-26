'use client'

import { useLanguage } from '@/lib/i18n/LanguageProvider'

/** Skip-to-content link — the first focusable element on every page. */
export function SkipLink() {
  const { t } = useLanguage()

  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:right-3 focus:z-[100] focus:rounded-xl focus:bg-flore-card focus:px-5 focus:py-3 focus:text-sm focus:font-medium focus:text-flore-primary focus:shadow-luxury"
    >
      {t('a11y.skipToContent')}
    </a>
  )
}
