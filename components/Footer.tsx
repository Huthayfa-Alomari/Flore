"use client"

import Link from 'next/link'
import { Instagram, Phone, MapPin, Snowflake } from 'lucide-react'
import { useLanguage } from '@/lib/i18n/LanguageProvider'

export function Footer() {
  const currentYear = new Date().getFullYear()
  const { t } = useLanguage()

  return (
    <footer className="flore-site-footer bg-flore-bg-alt border-t border-flore-border font-noto" dir="rtl">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 md:py-16">

        <div className="grid md:grid-cols-12 gap-10 md:gap-8 text-right">

          {/* الهوية */}
          <div className="md:col-span-4 space-y-4">
            <div className="flex items-baseline gap-2">
              <span className="font-display italic text-[28px] font-semibold tracking-wide text-flore-text-primary">
                Floré
              </span>
              <span className="w-1 h-1 rounded-full bg-flore-gold-dark" />
            </div>
            <p className="text-flore-text-secondary text-sm leading-7 max-w-xs">
              {t('footer.tagline')}
            </p>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-flore-subtle text-flore-text-secondary rounded-full text-[11px]">
              <Snowflake className="h-3 w-3 text-flore-primary" />
              {t('footer.currency')}
            </div>
          </div>

          {/* روابط سريعة */}
          <div className="md:col-span-2">
            <h3 className="flore-eyebrow flore-eyebrow-right !text-[10px] mb-5">{t('footer.explore')}</h3>
            <div className="space-y-3 text-sm">
              <Link href="/catalog" className="block text-flore-text-secondary hover:text-flore-primary transition-colors duration-200">{t('footer.catalog')}</Link>
              <Link href="/atelier" className="block text-flore-text-secondary hover:text-flore-primary transition-colors duration-200">{t('footer.atelier')}</Link>
              <Link href="/ar" className="block text-flore-text-secondary hover:text-flore-primary transition-colors duration-200">{t('footer.ar')}</Link>
            </div>
          </div>

          {/* تواصل معنا */}
          <div className="md:col-span-3">
            <h3 className="flore-eyebrow flore-eyebrow-right !text-[10px] mb-5">{t('footer.contact')}</h3>
            <div className="space-y-3 text-sm">
              <a href="tel:+962788570246" className="flex items-center gap-2.5 text-flore-text-secondary hover:text-flore-primary transition-colors duration-200">
                <Phone className="h-[15px] w-[15px] shrink-0 text-flore-sage" />
                <span className="flore-price" dir="ltr">0788 570 246</span>
              </a>
              <a href="https://instagram.com/flore_jor" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 text-flore-text-secondary hover:text-flore-primary transition-colors duration-200">
                <Instagram className="h-[15px] w-[15px] shrink-0 text-flore-sage" />
                <span dir="ltr">@flore_jor</span>
              </a>
            </div>
          </div>

          {/* الموقع */}
          <div className="md:col-span-3">
            <h3 className="flore-eyebrow flore-eyebrow-right !text-[10px] mb-5">{t('footer.location')}</h3>
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-2.5 text-flore-text-secondary">
                <MapPin className="h-[15px] w-[15px] shrink-0 text-flore-sage" />
                <span>{t('footer.locationText')}</span>
              </div>
              <p className="text-flore-text-secondary text-xs leading-6">
                {t('footer.coolCars')}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* خط الحقوق */}
      <div className="border-t border-flore-border">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="text-flore-text-secondary text-xs">
            {t('footer.rights', { year: currentYear })}
          </p>
          <p className="text-flore-text-secondary text-[11px]">
            {t('footer.madeIn')}
            <span className="inline-block w-1 h-1 rounded-full bg-flore-gold-dark mx-2 align-middle" />
            <span className="font-display italic">Luxury in every detail</span>
          </p>
        </div>
      </div>
    </footer>
  )
}
