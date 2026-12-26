"use client"

import { useState, useEffect } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { Trash2, Plus, Minus, ShoppingBag, ArrowLeft } from 'lucide-react'
import { useCart } from '@/lib/store/cart-store'
import { useLanguage } from '@/lib/i18n/LanguageProvider'
import { Button } from '@/components/ui/Button'
import { formatPrice } from '@/lib/utils'

export default function CartPage() {
  const router = useRouter()
  const { items, removeItem, updateQuantity, getTotal } = useCart()
  const [mounted, setMounted] = useState(false)
  const { t, lang } = useLanguage()

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return (
      <div className="min-h-[60vh] bg-flore-bg flex items-center justify-center">
        <div className="flex flex-col items-center gap-4" aria-label="جاري التحميل">
          <span className="relative flex h-12 w-12">
            <span className="absolute inline-flex h-full w-full rounded-full bg-flore-subtle opacity-60" />
            <ShoppingBag className="relative h-6 w-6 m-3 text-flore-primary" />
          </span>
        </div>
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center bg-flore-bg px-4">
        <div className="text-center max-w-sm">
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-flore-subtle flex items-center justify-center">
            <ShoppingBag className="h-9 w-9 text-flore-primary" strokeWidth={1.5} />
          </div>
          <p className="flore-eyebrow mb-3">{t('cart.eyebrow')}</p>
          <h1 className="font-amiri text-3xl font-bold text-flore-text-primary mb-3">{t('cart.empty.title')}</h1>
          <p className="text-flore-text-secondary mb-8 leading-loose">
            {t('cart.empty.text')}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/catalog">
              <Button size="lg" className="gap-2 w-full">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {t('cart.empty.cta1')}
              </Button>
            </Link>
            <Link href="/atelier">
              <Button size="lg" variant="outline" className="gap-2 w-full">
                {t('cart.empty.cta2')}
              </Button>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flore-cart-page min-h-screen bg-flore-bg pb-24">
      <div className="max-w-3xl mx-auto px-4 py-10 md:py-14">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="text-center mb-10">
            <p className="flore-eyebrow mb-3">{t('cart.eyebrow')}</p>
            <h1 className="font-amiri text-4xl font-bold text-flore-text-primary">
              {t('cart.title')}
              <span className="text-flore-text-secondary text-2xl font-normal mr-2">
                {t('cart.items', { count: items.length })}
              </span>
            </h1>
          </div>

          <div className="space-y-4">
            {items.map((item) => (
              <div
                key={item.product.id}
                className="bg-flore-card rounded-3xl border border-flore-border/70 p-4 shadow-luxury-soft flex gap-4"
              >
                <div className="relative w-24 h-24 rounded-2xl overflow-hidden flex-shrink-0">
                  <Image
                    src={item.product.image || '/placeholder.png'}
                    alt={item.product.name}
                    fill
                    className="object-cover"
                  />
                </div>
                <div className="flex-1 text-start min-w-0">
                  <div className="flex justify-between items-start gap-2">
                    <div className="min-w-0">
                      <h3 className="font-amiri text-lg font-bold text-flore-text-primary truncate" dir="auto">
                        {lang === 'en' ? (item.product.name_en || item.product.name) : item.product.name}
                      </h3>
                      <p className="text-flore-text-secondary text-sm mt-0.5">
                        <span className="flore-price" dir="ltr">{formatPrice(item.product.price)}</span> {t('cart.unit')}
                      </p>
                    </div>
                    <button
                      onClick={() => removeItem(item.product.id)}
                      aria-label={t('cart.delete', { name: item.product.name })}
                      className="flex h-11 w-11 items-center justify-center rounded-full text-flore-text-secondary/70 hover:text-flore-error transition-colors duration-200 cursor-pointer"
                    >
                      <Trash2 className="h-[18px] w-[18px]" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between mt-4">
                    <div className="flex items-center gap-0.5 rounded-full bg-flore-subtle p-0.5">
                      <button
                        onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                        aria-label={t('cart.decrease')}
                        disabled={item.quantity <= 1}
                        className="flex h-11 w-11 items-center justify-center rounded-full transition-colors duration-200 cursor-pointer text-flore-text-secondary hover:bg-flore-card/70 hover:text-flore-primary disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="w-10 text-center text-sm font-bold flore-price" dir="ltr" aria-live="polite">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                        aria-label={t('cart.increase')}
                        className="flex h-11 w-11 items-center justify-center rounded-full transition-colors duration-200 cursor-pointer text-flore-text-secondary hover:bg-flore-card/70 hover:text-flore-primary"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="text-lg font-bold text-flore-primary">
                      <span className="flore-price" dir="ltr">{formatPrice(item.product.price * item.quantity)}</span>
                      <span className="text-flore-text-secondary text-xs font-normal mr-1">{t('common.currency')}</span>
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 bg-flore-card rounded-3xl border border-flore-border/70 p-6 shadow-luxury-soft">
            <div className="flex justify-between items-center py-3 px-4 mb-2 text-start bg-flore-subtle/60 rounded-2xl">
              <span className="text-flore-text-secondary text-sm">{t('cart.subtotal')}</span>
              <span className="text-2xl font-bold text-flore-primary">
                <span className="flore-price" dir="ltr">{formatPrice(getTotal())}</span>
                <span className="text-flore-text-secondary text-sm font-normal mr-1">{t('common.currency')}</span>
              </span>
            </div>
            <p className="text-[11px] text-flore-text-secondary text-center mb-4">
              {t('cart.shippingNote')}
            </p>
            <Button
              size="lg"
              className="w-full gap-2 justify-center"
              onClick={() => router.push('/checkout')}
            >
              {t('cart.checkout')}
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </motion.div>
      </div>
    </div>
  )
}
