"use client"

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { Menu, X, ShoppingBag, User } from 'lucide-react'
import { useCart } from '@/lib/store/cart-store'
import { ThemeSwitch } from '@/components/ThemeSwitch'
import { DeliveryCitySelector } from '@/components/DeliveryCitySelector'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { useLanguage } from '@/lib/i18n/LanguageProvider'

/* One hit-area class for every icon control in the bar: 44px minimum. */
const ICON_CONTROL =
  'flex h-11 w-11 items-center justify-center rounded-full border border-transparent text-flore-text-secondary transition-all duration-200 ease-flore hover:border-flore-border hover:bg-flore-card hover:text-flore-primary active:scale-95'

export function Navbar() {
  const [isOpen, setIsOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const pathname = usePathname()
  const { getCount } = useCart()
  const { t } = useLanguage()

  useEffect(() => {
    setMounted(true)
  }, [])

  // إغلاق القائمة عند التنقل
  useEffect(() => {
    setIsOpen(false)
  }, [pathname])

  // Escape يغلق قائمة الموبايل
  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [isOpen])

  const count = mounted ? getCount() : 0

  const links = [
    { href: '/', label: t('nav.home') },
    { href: '/catalog', label: t('nav.catalog') },
    { href: '/accessories', label: t('nav.accessories') },
    { href: '/plants', label: t('nav.plants') },
    { href: '/atelier', label: t('nav.atelier') },
  ]

  return (
    <nav className="flore-site-nav fixed top-0 left-0 right-0 z-50 bg-flore-bg/85 backdrop-blur-xl border-b border-flore-border/70 font-noto">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">

          {/* الشعار */}
          <Link href="/" className="flex items-baseline gap-2 group shrink-0" aria-label={t('brand.home')}>
            <span className="font-display italic text-2xl font-semibold tracking-wide text-flore-text-primary">
              Floré
            </span>
            <span className="hidden sm:block w-1 h-1 rounded-full bg-flore-gold-dark mb-1.5" />
          </Link>

          {/* اختيار المدينة — وسط الشاشة على الديسكتوب */}
          <div className="hidden md:block">
            <DeliveryCitySelector />
          </div>

          {/* روابط الشاشات الكبيرة — AR بقى في صفحة كل منتج فقط */}
          <div className="hidden md:flex items-center gap-7">
            {links.map((link) => {
              const isActive = pathname === link.href
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`
                    relative text-sm font-medium transition-colors duration-200 ease-flore py-1
                    ${isActive
                      ? 'text-flore-primary'
                      : 'text-flore-text-secondary hover:text-flore-text-primary'}
                  `}
                >
                  {link.label}
                  <span
                    className={`
                      absolute -bottom-0.5 right-0 left-0 mx-auto rounded-full
                      bg-flore-gold-dark transition-all duration-250 ease-flore
                      ${isActive ? 'opacity-100 h-[1.5px]' : 'opacity-0 h-px'}
                    `}
                  />
                </Link>
              )
            })}
          </div>

          {/* أزرار التحكم — أهداف لمس 44px */}
          <div className="flex items-center gap-1">

            <ThemeSwitch />
            <LanguageSwitch />

            {/* السلة */}
            <Link
              href="/cart"
              aria-label={t('nav.cartWithCount', { count })}
              className={`${ICON_CONTROL} relative`}
            >
              <ShoppingBag className="h-[18px] w-[18px]" />
              {count > 0 && (
                <span className="absolute -top-1 -left-1 bg-flore-primary text-white text-[10px] font-bold min-w-[16px] h-4 px-0.5 rounded-full flex items-center justify-center">
                  {count}
                </span>
              )}
            </Link>

            {/* الحساب */}
            <Link
              href="/profile"
              aria-label={t('nav.account')}
              className={ICON_CONTROL}
            >
              <User className="h-[18px] w-[18px]" />
            </Link>

            {/* قائمة الموبايل */}
            <button
              onClick={() => setIsOpen(!isOpen)}
              className={`md:hidden ${ICON_CONTROL} border-flore-border bg-flore-card text-flore-text-primary`}
              aria-label={isOpen ? t('nav.menu.close') : t('nav.menu.open')}
              aria-expanded={isOpen}
              aria-controls="flore-mobile-menu"
            >
              {isOpen ? <X className="h-[18px] w-[18px]" /> : <Menu className="h-[18px] w-[18px]" />}
            </button>
          </div>
        </div>
      </div>

      {/* قائمة الموبايل المنسدلة */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            id="flore-mobile-menu"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 0.61, 0.36, 1] }}
            className="md:hidden bg-flore-bg/95 backdrop-blur-xl border-b border-flore-border overflow-hidden"
          >
            <div className="px-4 py-4 space-y-1">
              {/* اختيار المدينة متاح للموبايل أيضًا */}
              <div className="px-4 pb-3 border-b border-flore-border/60">
                <DeliveryCitySelector />
              </div>

              {links.map((link) => {
                const isActive = pathname === link.href
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setIsOpen(false)}
                    className={`
                      flex min-h-11 items-center justify-between py-3 px-4 rounded-xl text-[15px] font-medium transition-colors duration-200
                      ${isActive
                        ? 'bg-flore-subtle text-flore-primary'
                        : 'text-flore-text-primary hover:bg-flore-subtle/60'}
                    `}
                  >
                    {link.label}
                    <span className={`w-1 h-1 rounded-full ${isActive ? 'bg-flore-gold-dark' : 'bg-transparent'}`} />
                  </Link>
                )
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  )
}
