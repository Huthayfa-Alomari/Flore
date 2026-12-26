'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import { Heart, ScanEye, ArrowLeft, Check, Copy, MessageCircle } from 'lucide-react'
import { useCart } from '@/lib/store/cart-store'
import { useWishlist } from '@/lib/store/wishlist-store'
import { notifyAddedToCart } from '@/lib/toast-cart'
import { preloadARViewer } from '@/lib/preload-ar'
import { useLanguage } from '@/lib/i18n/LanguageProvider'
import { Button } from '@/components/ui/Button'
import { FlowerAddButton } from '@/components/ui/FlowerAddButton'
import { Badge } from '@/components/ui/Badge'
import { ARFlowerViewer } from '@/components/catalog/ARFlowerViewer'
import { ProductImageCarousel } from '@/components/catalog/ProductImageCarousel'
import { formatPrice } from '@/lib/utils'
import { EASE_FLORE } from '@/components/ui/Reveal'
import type { Product } from '@/types'

export default function ProductDetailClient({ product }: { product: Product }) {
  const [showAR, setShowAR] = useState(false)
  const [quantity, setQuantity] = useState(1)
  const [copied, setCopied] = useState(false)
  const [mounted, setMounted] = useState(false)
  const arButtonRef = useRef<HTMLButtonElement>(null)
  const { t, lang } = useLanguage()

  const addItem = useCart((state) => state.addItem)
  const wishlistHas = useWishlist((state) => state.has)
  const toggleWishlist = useWishlist((state) => state.toggle)

  useEffect(() => {
    setMounted(true)
  }, [])

  const isWishlisted = mounted ? wishlistHas(product.id) : false
  const displayName = lang === 'en' ? (product.name_en || product.name) : product.name
  const displayDescription =
    lang === 'en' ? (product.description_en || product.description) : product.description

  const handleShare = async () => {
    const url = window.location.href
    if (navigator.share) {
      await navigator.share({
        title: product?.name || 'FLORÉ',
        url,
      })
    } else {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const handleWhatsAppShare = () => {
    const text = `مرحباً! أعجبني هذا المنتج من فلوري: ${product?.name} - ${window.location.href}`
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank')
  }

  const allImages = [product.image, ...(product.images || [])]

  return (
    <div className="flore-container py-8 md:py-12">
      {/* العودة للمجموعة */}
      <Link
        href="/catalog"
        className="group mb-8 inline-flex items-center gap-2.5 text-sm text-flore-text-secondary transition-colors duration-200 ease-flore hover:text-flore-primary"
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-full border border-flore-border/70 bg-flore-card shadow-luxury-soft transition-all duration-200 ease-flore group-hover:border-flore-primary/40">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </span>
        {t('product.backToCatalog')}
      </Link>

      <div className="grid items-start gap-10 md:grid-cols-2 lg:gap-14">
        {/* الصور */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: EASE_FLORE }}
          className="relative"
        >
          <ProductImageCarousel images={allImages} alt={product.name} />
          {product.badge && (
            <div className="absolute top-4 right-4 z-10">
              <Badge
                style={{ backgroundColor: product.badge_color || 'var(--flore-primary)' }}
                className="text-white shadow-luxury-soft backdrop-blur-sm"
              >
                {product.badge}
              </Badge>
            </div>
          )}
        </motion.div>

        {/* التفاصيل */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.08, ease: EASE_FLORE }}
          className="space-y-7"
        >
          {/* العنوان */}
          <header>
            <p className="flore-eyebrow flore-eyebrow-right mb-3">{t('product.eyebrow')}</p>
            <h1 className="font-amiri text-3xl font-bold leading-snug text-flore-text-primary md:text-4xl" dir="auto">
              {displayName}
            </h1>
            {product.name_en && (
              <p className="mt-1.5 font-display text-lg italic tracking-wide text-flore-text-secondary" dir="ltr">
                {product.name_en}
              </p>
            )}
          </header>

          {/* السعر */}
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="font-amiri text-3xl font-bold text-flore-primary">
              <span className="flore-price" dir="ltr">{formatPrice(product.price, '')}</span>
              <span className="mr-1.5 text-base font-medium text-flore-text-secondary">{t('common.currency')}</span>
            </p>
            <span className="text-sm text-flore-text-secondary">{t('product.taxIncluded')}</span>
          </div>

          {/* الوصف */}
          {displayDescription && (
            <div className="rounded-3xl border border-flore-border/70 bg-flore-card p-6 shadow-luxury-soft">
              <p className="text-[15px] leading-loose text-flore-text-secondary" dir="auto">
                {displayDescription}
              </p>
            </div>
          )}

          {/* الكمية */}
          <div className="flex items-center gap-4">
            <span className="text-sm font-medium text-flore-text-primary">{t('product.quantity')}</span>
            <div className="flex items-center rounded-full border border-flore-border/70 bg-flore-card p-1 shadow-luxury-soft">
              <button
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                aria-label={t('product.decrease')}
                disabled={quantity <= 1}
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-flore-text-primary transition-colors duration-200 ease-flore hover:bg-flore-subtle active:scale-95 disabled:opacity-40"
              >
                −
              </button>
              <span className="w-10 text-center text-sm font-bold text-flore-text-primary" aria-live="polite">
                <span className="flore-price">{quantity}</span>
              </span>
              <button
                onClick={() => setQuantity(quantity + 1)}
                aria-label={t('product.increase')}
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-flore-text-primary transition-colors duration-200 ease-flore hover:bg-flore-subtle active:scale-95"
              >
                +
              </button>
            </div>
          </div>

          {/* الإجراءات */}
          <div className="flex flex-col gap-3">
            <FlowerAddButton
              variant="primary"
              onClick={() => {
                addItem({ product, quantity })
                notifyAddedToCart(t('toast.added', { name: displayName }), t('toast.viewCart'))
              }}
            >
              {t('product.addToGift')} — <span className="flore-price">{formatPrice(product.price * quantity, '')}</span> {t('common.currency')}
            </FlowerAddButton>

            <div className="flex gap-3">
              <Button
                variant={isWishlisted ? 'secondary' : 'outline'}
                aria-pressed={isWishlisted}
                className="flex-1 gap-2"
                onClick={() => toggleWishlist(product.id)}
              >
                <Heart
                  className={`h-4 w-4 ${isWishlisted ? 'fill-current text-flore-primary' : ''}`}
                  aria-hidden="true"
                />
                {isWishlisted ? t('card.wishlisted') : t('card.wishlist')}
              </Button>

              {product.ar_enabled && (
                <Button
                  ref={arButtonRef}
                  variant="outline"
                  className="flex-1 gap-2"
                  onMouseEnter={preloadARViewer}
                  onFocus={preloadARViewer}
                  onClick={() => setShowAR(true)}
                >
                  <ScanEye className="h-4 w-4" aria-hidden="true" />
                  {t('card.ar')}
                </Button>
              )}
            </div>
          </div>

          {/* المشاركة */}
          <div className="flex items-center gap-2 border-t border-flore-border/70 pt-5">
            <span className="text-sm text-flore-text-secondary">{t('product.share')}</span>
            <Button variant="ghost" size="sm" onClick={handleShare} className="gap-2">
              {copied ? <Check className="h-4 w-4 text-flore-success" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
              {copied ? t('product.copied') : t('product.copy')}
            </Button>
            <Button variant="ghost" size="sm" onClick={handleWhatsAppShare} className="gap-2">
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              {t('product.whatsapp')}
            </Button>
          </div>

          {/* المزايا */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(['benefit.1', 'benefit.2', 'benefit.3', 'benefit.4'] as const).map((key) => (
              <div key={key} className="flex items-center gap-2.5 rounded-2xl bg-flore-subtle/60 px-4 py-3">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-flore-sage/30">
                  <Check className="h-3 w-3 text-flore-primary" aria-hidden="true" />
                </span>
                <span className="text-sm text-flore-text-secondary">{t(key)}</span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* نافذة الواقع المعزز — يعود التركيز لزر التجربة عند الإغلاق */}
      <AnimatePresence>
        {showAR && (
          <ARFlowerViewer
            modelUrl={product.model_url}
            posterUrl={product.image}
            onClose={() => {
              setShowAR(false)
              arButtonRef.current?.focus()
            }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
