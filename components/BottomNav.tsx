'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, Search, Sparkles, ShoppingBag, User } from 'lucide-react'
import { useCart } from '@/lib/store/cart-store'
import { useLanguage } from '@/lib/i18n/LanguageProvider'
import type { LucideIcon } from 'lucide-react'

type NavItem = { href: string; labelKey: 'nav.home' | 'nav.explore' | 'nav.design' | 'nav.cart' | 'nav.account'; icon: LucideIcon }

const navItems: NavItem[] = [
  { href: '/', labelKey: 'nav.home', icon: Home },
  { href: '/catalog', labelKey: 'nav.explore', icon: Search },
  { href: '/atelier', labelKey: 'nav.design', icon: Sparkles },
  { href: '/cart', labelKey: 'nav.cart', icon: ShoppingBag },
  { href: '/profile', labelKey: 'nav.account', icon: User },
]

/**
 * The bar renders its full shell during SSR and stays in the DOM before
 * hydration, so mobile first paint never jumps when it appears.
 * Only the cart badge waits for mount (localStorage rehydrates on the
 * client), which changes no layout - the badge is absolutely positioned.
 */
export function BottomNav() {
  const pathname = usePathname()
  const [mounted, setMounted] = useState(false)
  const { t } = useLanguage()

  // نقرأ الـ Store كاملاً بدون استدعاء getCount مباشرة لمنع انهيار الخادم
  const cartStore = useCart()
  const [itemCount, setItemCount] = useState(0)

  useEffect(() => {
    setMounted(true)
    // الحساب الفعلي لعدد العناصر لا يتم إلا على المتصفح بعد التحميل
    setItemCount(cartStore.getCount())
  }, [cartStore])

  return (
    <nav
      className="
        fixed bottom-0 left-0 right-0 z-50 md:hidden
        bg-flore-bg/90 backdrop-blur-xl
        border-t border-flore-border
        safe-area-pb
      "
      aria-label={t('nav.quick')}
    >
      <div className="flex items-center justify-around h-[68px] max-w-lg mx-auto px-2">
        {navItems.map((item) => {
          const isActive = pathname === item.href
          const Icon = item.icon

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={t(item.labelKey)}
              aria-current={isActive ? 'page' : undefined}
              className="relative flex flex-col items-center justify-center gap-1 w-16 h-full cursor-pointer"
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-[2.5px] w-8 rounded-full bg-flore-gold-dark"
                />
              )}

              <span
                className={`
                  relative flex items-center justify-center h-8 w-12 rounded-full
                  transition-colors duration-200 ease-flore
                  ${isActive ? 'bg-flore-subtle' : ''}
                `}
              >
                <Icon
                  className={`
                    h-[19px] w-[19px] transition-colors duration-200
                    ${isActive ? 'text-flore-primary' : 'text-flore-text-secondary'}
                  `}
                  strokeWidth={isActive ? 2 : 1.75}
                />
                {item.href === '/cart' && mounted && itemCount > 0 && (
                  <span className="absolute -top-1 -left-1.5 bg-flore-primary text-white text-[10px] font-bold min-w-[16px] h-4 px-0.5 rounded-full flex items-center justify-center">
                    {itemCount}
                  </span>
                )}
              </span>

              <span
                className={`
                  text-[10px] leading-none transition-colors duration-200
                  ${isActive ? 'text-flore-primary font-medium' : 'text-flore-text-secondary'}
                `}
              >
                {t(item.labelKey)}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  )
}
