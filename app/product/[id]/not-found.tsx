'use client'

import Link from 'next/link'
import { SearchX } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useLanguage } from '@/lib/i18n/LanguageProvider'

export default function ProductNotFound() {
  const { t } = useLanguage()

  return (
    <div className="flore-container animate-fade-up py-20 text-center">
      <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-flore-subtle">
        <SearchX className="h-8 w-8 text-flore-primary" aria-hidden="true" />
      </div>
      <h1 className="font-amiri text-3xl font-bold text-flore-text-primary mb-3">
        {t('product.notFound.title')}
      </h1>
      <p className="text-flore-text-secondary mb-8">
        {t('product.notFound.text')}
      </p>
      <Link href="/catalog">
        <Button variant="primary">{t('product.notFound.cta')}</Button>
      </Link>
    </div>
  )
}
