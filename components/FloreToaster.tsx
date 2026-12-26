'use client'

import { Toaster } from 'sonner'
import { useLanguage } from '@/lib/i18n/LanguageProvider'

/** RTL in Arabic, LTR in English — the toasts follow the active language. */
export function FloreToaster() {
  const { dir } = useLanguage()

  return <Toaster position="bottom-center" dir={dir} closeButton />
}
