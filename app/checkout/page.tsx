"use client"

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import { MapPin, User, MessageSquare, CreditCard, Banknote, MessageCircle, ArrowLeft, Clock, Mic } from 'lucide-react'
import { useCart } from '@/lib/store/cart-store'
import { Button } from '@/components/ui/Button'
import { formatPrice, generateWhatsAppMessage } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'
import { GiftMediaRecorder } from '@/components/checkout/GiftMediaRecorder'
import { useLanguage } from '@/lib/i18n/LanguageProvider'
import type { TranslationKey } from '@/lib/i18n/dictionaries'

type FieldKey = 'name' | 'phone' | 'address' | 'recipientName' | 'recipientPhone'

const FIELD_LABELS: Record<FieldKey, TranslationKey> = {
  name: 'checkout.name',
  phone: 'checkout.phone',
  address: 'checkout.address',
  recipientName: 'checkout.recipientName',
  recipientPhone: 'checkout.recipientPhone',
}

/** Mirrors the server's zod rules exactly (name 1-100, phone 10-20 chars, address 5-500). */
function validateField(field: FieldKey, form: {
  name: string
  phone: string
  address: string
  askRecipientAddress: boolean
  recipientName: string
  recipientPhone: string
}): TranslationKey | undefined {
  switch (field) {
    case 'name':
      return form.name.trim() ? undefined : 'error.required.name'
    case 'phone': {
      const value = form.phone.trim()
      if (!value) return 'error.required.phone'
      if (value.length < 10 || value.length > 20) return 'error.phone.length'
      return undefined
    }
    case 'address': {
      if (form.askRecipientAddress) return undefined
      const value = form.address.trim()
      if (!value) return 'error.required.address'
      if (value.length < 5) return 'error.short.address'
      return undefined
    }
    case 'recipientName':
      if (!form.askRecipientAddress) return undefined
      return form.recipientName.trim() ? undefined : 'error.required.recipientName'
    case 'recipientPhone': {
      if (!form.askRecipientAddress) return undefined
      const value = form.recipientPhone.trim()
      if (!value) return 'error.required.recipientPhone'
      if (value.length < 10 || value.length > 20) return 'error.phone.length'
      return undefined
    }
  }
}

const VALIDATED_FIELDS: FieldKey[] = ['name', 'phone', 'address', 'recipientName', 'recipientPhone']

export default function CheckoutPage() {
  const router = useRouter()
  const { items, getTotal, clearCart } = useCart()
  const [loading, setLoading] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)
  const { t } = useLanguage()
  const [errors, setErrors] = useState<Partial<Record<FieldKey, TranslationKey>>>({})
  const [triedSubmit, setTriedSubmit] = useState(false)
  const summaryRef = useRef<HTMLDivElement>(null)
  const [form, setForm] = useState({
    name: '',
    phone: '',
    address: '',
    region: 'amman',
    payment: 'whatsapp',
    giftMessage: '',
    notes: '',
    deliveryTimeSlot: '',
    isAnonymousGift: false,
    askRecipientAddress: false,
    recipientName: '',
    recipientPhone: '',
  })

  const [giftMedia, setGiftMedia] = useState<{ blob: Blob; type: 'audio' | 'video' } | null>(null)

  const supabase = createClient()

  useEffect(() => {
    setMounted(true)

    if (items.length === 0) {
      router.push('/cart')
      return
    }

    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (session?.user) {
        setUserId(session.user.id)
        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name, phone')
          .eq('id', session.user.id)
          .single()
        if (profile) {
          const p = profile as { full_name?: string; phone?: string }
          setForm(prev => ({
            ...prev,
            name: p.full_name || '',
            phone: p.phone || '',
          }))
        }
      }
    }
    checkSession()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const savedCity = localStorage.getItem('flore_delivery_city')
    if (savedCity) {
      setForm(prev => ({ ...prev, region: savedCity }))
    }
  }, [])

  if (!mounted) {
    return (
      <div className="min-h-[60vh] bg-flore-bg flex items-center justify-center">
        <div className="h-10 w-10 rounded-full border-2 border-flore-subtle border-t-flore-primary animate-spin" />
      </div>
    )
  }

  if (items.length === 0) return null

  const handleBlur = (field: FieldKey) => {
    const error = validateField(field, form)
    setErrors(prev => ({ ...prev, [field]: error }))
  }

  const validateAll = () => {
    const next: Partial<Record<FieldKey, TranslationKey>> = {}
    for (const field of VALIDATED_FIELDS) {
      const error = validateField(field, form)
      if (error) next[field] = error
    }
    return next
  }

  const fieldErrorProps = (field: FieldKey) => ({
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': errors[field] ? `checkout-${field}-error` : undefined,
  })

  const inlineError = (field: FieldKey) =>
    errors[field] ? (
      <p id={`checkout-${field}-error`} className="mt-1.5 text-xs text-flore-error" aria-live="polite">
        {t(errors[field]!)}
      </p>
    ) : null

  const uploadGiftMedia = async (trackingToken: string) => {
    if (!giftMedia) return

    const formData = new FormData()
    formData.append('media', giftMedia.blob, giftMedia.type === 'video' ? 'gift.webm' : 'gift-audio.webm')

    try {
      const res = await fetch(`/api/orders/${trackingToken}/gift-media`, {
        method: 'POST',
        body: formData,
      })
      if (!res.ok) {
        console.error('Gift media upload failed:', await res.text())
        // ما نوقف عملية الطلب — رفع الرسالة فشل بس الطلب نفسه نجح، نكمل عادي
      }
    } catch (err) {
      console.error('Gift media upload error:', err)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // التحقق أولًا: ملخص أخطاء قابل للتركيز قبل أي طلب شبكة
    const nextErrors = validateAll()
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      setTriedSubmit(true)
      requestAnimationFrame(() => summaryRef.current?.focus())
      return
    }

    if (loading) return
    setLoading(true)

    try {
      const response = await fetch('/api/orders/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map(item => ({
            product_id: item.product.id,
            qty: item.quantity,
            customization: item.customization || null,
            ...(item.bouquetSelection && { bouquet_selection: item.bouquetSelection }),
          })),
          customer_name: form.name,
          customer_phone: form.phone,
          ...(form.askRecipientAddress
            ? { awaiting_recipient_address: true, recipient_name: form.recipientName, recipient_phone: form.recipientPhone }
            : { delivery_address: form.address, delivery_region: form.region.toLowerCase() }),
          gift_message: form.giftMessage || null,
          delivery_notes: form.notes || null,
          payment_method: form.payment.toLowerCase(),
          delivery_time_slot: form.deliveryTimeSlot || null,
          is_anonymous_gift: form.isAnonymousGift,
        }),
      })

      if (!response.ok) {
        const err = await response.json()
        const message = typeof err.error === 'string'
          ? err.error
          : 'بيانات الطلب غير صحيحة، يرجى المراجعة'
        throw new Error(message)
      }

      const { orderId, trackingToken, total: serverTotal, recipientAddressToken } = await response.json()
      const orderTotal = serverTotal || getTotal()

      // ارفع رسالة الإهداء (صوت/فيديو) فور نجاح إنشاء الطلب، قبل أي خطوة دفع
      await uploadGiftMedia(trackingToken)

      if (form.askRecipientAddress) {
        const link = `${window.location.origin}/recipient-address/${recipientAddressToken}`
        const msg = `مرحباً ${form.recipientName}! 🌸 لديك هدية من Floré بانتظارك، الرجاء إدخال عنوانك من هنا: ${link}`
        const waNumber = form.recipientPhone.replace(/^0/, '962')
        window.open(`https://wa.me/${waNumber}?text=${encodeURIComponent(msg)}`, '_blank')
        clearCart()
        router.push(userId ? `/profile?order=${orderId}` : `/tracking/${trackingToken}`)
      } else if (form.payment === 'whatsapp') {
        const message = generateWhatsAppMessage(items, orderTotal)
        const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '962790000000'
        const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`
        window.open(whatsappUrl, '_blank')
        clearCart()
        router.push(userId ? `/profile?order=${orderId}` : `/tracking/${trackingToken}`)

      } else if (form.payment === 'cliq') {
        const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '962790000000'
        const cliqMessage = `مرحباً، حوّلت مبلغ ${formatPrice(orderTotal)} عبر CliQ لطلب رقم #${orderId.slice(0, 8)}\nمرفق لقطة الشاشة للتأكيد 🌸`
        const cliqWhatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(cliqMessage)}`

        toast.success(t('toast.cliqSuccess'), { duration: 9000 })
        window.open(cliqWhatsappUrl, '_blank')
        clearCart()
        router.push(userId ? `/profile?order=${orderId}` : `/tracking/${trackingToken}`)

      } else if (form.payment === 'cash') {
        toast.success(t('toast.cashSuccess'), { duration: 6000 })
        clearCart()
        router.push(userId ? `/profile?order=${orderId}` : `/tracking/${trackingToken}`)
      } else if (form.payment === 'card') {
        const ptRes = await fetch('/api/payment/paytabs/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderId, trackingToken }),
        })
        const ptData = await ptRes.json()

        if (!ptRes.ok) {
          const message = typeof ptData.error === 'string' ? ptData.error : 'فشل بدء عملية الدفع'
          throw new Error(message)
        }

        clearCart()
        if (ptData.redirectUrl) {
          window.location.href = ptData.redirectUrl // توجيه فوري لصفحة PayTabs الآمنة
        } else {
          router.push(userId ? `/profile?order=${orderId}` : `/tracking/${trackingToken}`)
        }
      }

    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'حدث خطأ أثناء معالجة الطلب'
      console.error('Checkout error:', err)
      toast.error(`${message} ${t('toast.errorSuffix')}`, { duration: 7000 })
    } finally {
      setLoading(false)
    }
  }

  const paymentMethods = [
    { id: 'card', labelKey: 'checkout.pay.card' as TranslationKey, descKey: 'checkout.pay.cardDesc' as TranslationKey, icon: CreditCard },
    { id: 'whatsapp', labelKey: 'checkout.pay.whatsapp' as TranslationKey, descKey: 'checkout.pay.whatsappDesc' as TranslationKey, icon: MessageCircle },
    { id: 'cliq', labelKey: 'checkout.pay.cliq' as TranslationKey, descKey: 'checkout.pay.cliqDesc' as TranslationKey, icon: Banknote },
    { id: 'cash', labelKey: 'checkout.pay.cash' as TranslationKey, descKey: 'checkout.pay.cashDesc' as TranslationKey, icon: Banknote },
  ]

  const inputClass =
    'w-full min-h-11 rounded-2xl border border-flore-border bg-flore-bg p-3 text-sm transition-all duration-200 hover:border-flore-sage focus:border-flore-primary/60 focus:ring-4 focus:ring-flore-primary/10 focus:outline-none'

  return (
    <div className="flore-checkout-page min-h-screen bg-flore-bg pb-24 font-noto text-start">
      <div className="max-w-2xl mx-auto px-4 py-10 md:py-14">

        <button
          onClick={() => router.push('/cart')}
          className="flex min-h-11 items-center gap-2 text-flore-text-secondary hover:text-flore-primary mb-8 font-medium text-sm transition-colors duration-200 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4 rotate-180" aria-hidden="true" /> {t('checkout.back')}
        </button>

        <div className="text-center mb-10">
          <p className="flore-eyebrow mb-3">{t('checkout.eyebrow')}</p>
          <h1 className="font-amiri text-3xl md:text-4xl font-bold text-flore-text-primary mb-3">
            {t('checkout.title')}
          </h1>
          <p className="text-flore-text-secondary text-sm">
            {t('checkout.subtitle')}
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-6">

          {/* ملخص الأخطاء — قابل للتركيز، يظهر فقط بعد محاولة إرسال فاشلة */}
          {triedSubmit && Object.keys(errors).length > 0 && (
            <div
              ref={summaryRef}
              role="alert"
              tabIndex={-1}
              className="rounded-2xl border border-flore-error/40 bg-flore-error/10 p-4 outline-none"
            >
              <p className="mb-2 text-sm font-bold text-flore-error">
                {t('checkout.summary.title')}
              </p>
              <ul className="space-y-1 text-sm text-flore-error">
                {(Object.keys(errors) as FieldKey[]).map(field => (
                  <li key={field}>
                    <a href={`#checkout-${field}`} className="underline underline-offset-4">
                      {t(FIELD_LABELS[field])}: {t(errors[field]!)}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* معلومات التواصل */}
          <section className="bg-flore-card rounded-3xl p-6 shadow-luxury-soft border border-flore-border/70">
            <h2 className="font-amiri text-xl font-bold mb-5 flex items-center gap-2.5 text-flore-text-primary">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-flore-subtle">
                <User className="h-4 w-4 text-flore-primary" aria-hidden="true" />
              </span>
              {t('checkout.contact')}
            </h2>
            <div className="space-y-4">
              <div>
                <label htmlFor="checkout-name" className="block text-sm font-medium text-flore-text-primary mb-1.5">{t('checkout.name')}</label>
                <input
                  id="checkout-name"
                  required type="text" value={form.name}
                  onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
                  onBlur={() => handleBlur('name')}
                  className={inputClass}
                  placeholder={t('checkout.namePh')}
                />
                {inlineError('name')}
              </div>
              <div>
                <label htmlFor="checkout-phone" className="block text-sm font-medium text-flore-text-primary mb-1.5">{t('checkout.phone')}</label>
                <input
                  id="checkout-phone"
                  required type="tel" value={form.phone}
                  onChange={e => setForm(prev => ({ ...prev, phone: e.target.value }))}
                  onBlur={() => handleBlur('phone')}
                  className={inputClass}
                  placeholder={t('checkout.phonePh')} dir="ltr"
                  {...fieldErrorProps('phone')}
                />
                {inlineError('phone')}
              </div>
            </div>
          </section>

          {/* عنوان التوصيل */}
          <section className="bg-flore-card rounded-3xl p-6 shadow-luxury-soft border border-flore-border/70">
            <h2 className="font-amiri text-xl font-bold mb-5 flex items-center gap-2.5 text-flore-text-primary">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-flore-subtle">
                <MapPin className="h-4 w-4 text-flore-primary" aria-hidden="true" />
              </span>
              {t('checkout.delivery')}
            </h2>
            <label className="flex min-h-11 items-center justify-between cursor-pointer bg-flore-subtle/50 rounded-2xl p-3.5 border border-flore-border/50 mb-4">
              <div>
                <p className="font-bold text-sm text-flore-text-primary">{t('checkout.askAddress')}</p>
                <p className="text-xs text-flore-text-secondary mt-0.5">{t('checkout.askAddressHint')}</p>
              </div>
              <input
                type="checkbox"
                checked={form.askRecipientAddress}
                onChange={e => setForm(prev => ({ ...prev, askRecipientAddress: e.target.checked }))}
                className="w-5 h-5 rounded accent-flore-primary cursor-pointer"
              />
            </label>

            {form.askRecipientAddress ? (
              <div className="space-y-4">
                <div>
                  <label htmlFor="checkout-recipientName" className="block text-sm font-medium text-flore-text-primary mb-1.5">{t('checkout.recipientName')}</label>
                  <input
                    id="checkout-recipientName"
                    required
                    type="text"
                    value={form.recipientName}
                    onChange={e => setForm(prev => ({ ...prev, recipientName: e.target.value }))}
                    onBlur={() => handleBlur('recipientName')}
                    className={inputClass}
                    {...fieldErrorProps('recipientName')}
                  />
                  {inlineError('recipientName')}
                </div>
                <div>
                  <label htmlFor="checkout-recipientPhone" className="block text-sm font-medium text-flore-text-primary mb-1.5">{t('checkout.recipientPhone')}</label>
                  <input
                    id="checkout-recipientPhone"
                    required
                    type="tel"
                    value={form.recipientPhone}
                    onChange={e => setForm(prev => ({ ...prev, recipientPhone: e.target.value }))}
                    onBlur={() => handleBlur('recipientPhone')}
                    dir="ltr"
                    className={inputClass}
                    {...fieldErrorProps('recipientPhone')}
                  />
                  {inlineError('recipientPhone')}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label htmlFor="checkout-region" className="block text-sm font-medium text-flore-text-primary mb-1.5">{t('checkout.region')}</label>
                  <select
                    id="checkout-region"
                    value={form.region}
                    onChange={e => setForm(prev => ({ ...prev, region: e.target.value }))}
                    className={`${inputClass} cursor-pointer`}
                  >
                    <option value="amman">{t('city.amman')}</option>
                    <option value="zarqa">{t('city.zarqa')}</option>
                    <option value="irbid">{t('city.irbid')}</option>
                    <option value="other">{t('city.other')}</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="checkout-address" className="block text-sm font-medium text-flore-text-primary mb-1.5">{t('checkout.address')}</label>
                  <textarea
                    id="checkout-address"
                    required value={form.address}
                    onChange={e => setForm(prev => ({ ...prev, address: e.target.value }))}
                    onBlur={() => handleBlur('address')}
                    className={`${inputClass} resize-none`}
                    rows={2} placeholder={t('checkout.addressPh')}
                    {...fieldErrorProps('address')}
                  />
                  {inlineError('address')}
                </div>
              </div>
            )}
          </section>

          {/* طريقة الدفع */}
          <section className="bg-flore-card rounded-3xl p-6 shadow-luxury-soft border border-flore-border/70">
            <h2 className="font-amiri text-xl font-bold mb-5 flex items-center gap-2.5 text-flore-text-primary">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-flore-subtle">
                <CreditCard className="h-4 w-4 text-flore-primary" aria-hidden="true" />
              </span>
              {t('checkout.payment')}
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {paymentMethods.map(method => {
                const Icon = method.icon
                const isSelected = form.payment === method.id
                return (
                  <button
                    key={method.id} type="button"
                    onClick={() => setForm(prev => ({ ...prev, payment: method.id }))}
                    aria-pressed={isSelected}
                    className={`rounded-2xl p-4 text-center border min-h-11 transition-all duration-200 ease-flore flex flex-col items-center justify-center gap-2 cursor-pointer ${isSelected
                      ? 'border-flore-primary bg-flore-subtle shadow-luxury-soft'
                      : 'border-flore-border bg-flore-card hover:border-flore-primary/40'
                      }`}
                  >
                    <Icon className={`h-5 w-5 ${isSelected ? 'text-flore-primary' : 'text-flore-text-secondary'}`} aria-hidden="true" />
                    <p className={`font-bold text-xs md:text-sm ${isSelected ? 'text-flore-primary' : 'text-flore-text-primary'}`}>
                      {t(method.labelKey)}
                    </p>
                    <p className="text-[10px] text-flore-text-secondary leading-4 hidden md:block">
                      {t(method.descKey)}
                    </p>
                  </button>
                )
              })}
            </div>

            {form.payment === 'cliq' && (
              <div className="mt-4 p-4 bg-flore-bg rounded-xl border border-flore-border text-center">
                <p className="text-sm text-flore-text-secondary mb-1">{t('checkout.cliqHint1')}</p>
                <p className="font-bold text-flore-primary text-lg" dir="ltr">HUTHYFAO</p>
                <p className="text-xs text-flore-text-secondary mt-2">
                  {t('checkout.cliqHint2')}
                </p>
              </div>
            )}
          </section>

          {/* وقت التوصيل */}
          <section className="bg-flore-card rounded-3xl p-6 shadow-luxury-soft border border-flore-border/70">
            <h2 className="font-amiri text-xl font-bold mb-5 flex items-center gap-2.5 text-flore-text-primary">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-flore-subtle">
                <Clock className="h-4 w-4 text-flore-primary" aria-hidden="true" />
              </span>
              {t('checkout.time')}
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { value: '09:00-13:00', labelKey: 'checkout.slot.morning' as TranslationKey, descKey: 'checkout.slot.morningDesc' as TranslationKey },
                { value: '13:00-17:00', labelKey: 'checkout.slot.noon' as TranslationKey, descKey: 'checkout.slot.noonDesc' as TranslationKey },
                { value: '17:00-21:00', labelKey: 'checkout.slot.evening' as TranslationKey, descKey: 'checkout.slot.eveningDesc' as TranslationKey },
                { value: '', labelKey: 'checkout.slot.any' as TranslationKey, descKey: 'checkout.slot.anyDesc' as TranslationKey },
              ].map(slot => (
                <button
                  key={slot.value || 'any'}
                  type="button"
                  aria-pressed={form.deliveryTimeSlot === slot.value}
                  onClick={() => setForm(prev => ({ ...prev, deliveryTimeSlot: slot.value }))}
                  className={`p-3 rounded-2xl border min-h-11 text-center transition-all duration-200 ease-flore cursor-pointer ${form.deliveryTimeSlot === slot.value
                    ? 'border-flore-primary bg-flore-subtle'
                    : 'border-flore-border bg-flore-bg hover:border-flore-primary/40'
                    }`}
                >
                  <p className="font-bold text-sm text-flore-text-primary">{t(slot.labelKey)}</p>
                  <p className="text-[11px] text-flore-text-secondary mt-0.5 flore-price" dir="ltr">{t(slot.descKey)}</p>
                </button>
              ))}
            </div>
          </section>

          {/* هدية مجهولة المصدر */}
          <section className="bg-flore-card rounded-3xl p-6 shadow-luxury-soft border border-flore-border/70">
            <label className="flex min-h-11 items-center justify-between cursor-pointer">
              <div>
                <p className="font-bold text-flore-text-primary">{t('checkout.anonymous')}</p>
                <p className="text-xs text-flore-text-secondary mt-1">{t('checkout.anonymousHint')}</p>
              </div>
              <input
                type="checkbox"
                checked={form.isAnonymousGift}
                onChange={e => setForm(prev => ({ ...prev, isAnonymousGift: e.target.checked }))}
                className="w-5 h-5 rounded accent-flore-primary cursor-pointer"
              />
            </label>
          </section>

          {/* رسالة الإهداء */}
          <section className="bg-flore-card rounded-3xl p-6 shadow-luxury-soft border border-flore-border/70">
            <h2 className="font-amiri text-xl font-bold mb-5 flex items-center gap-2.5 text-flore-text-primary">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-flore-subtle">
                <MessageSquare className="h-4 w-4 text-flore-primary" aria-hidden="true" />
              </span>
              {t('checkout.giftCard')}
            </h2>
            <label htmlFor="checkout-giftMessage" className="sr-only">{t('checkout.giftCard')}</label>
            <textarea
              id="checkout-giftMessage"
              value={form.giftMessage}
              onChange={e => setForm(prev => ({ ...prev, giftMessage: e.target.value }))}
              className={`${inputClass} resize-none mb-4`}
              rows={2} placeholder={t('checkout.giftPlaceholder')}
            />

            <p className="text-sm text-flore-text-secondary mb-3 flex items-center gap-1.5">
              <Mic className="h-4 w-4 text-flore-primary shrink-0" aria-hidden="true" />
              {t('checkout.giftAudioHint')}
            </p>
            <GiftMediaRecorder onRecorded={(blob, type) => setGiftMedia({ blob, type })} />
          </section>

          {/* ملاحظات */}
          <section className="bg-flore-card rounded-3xl p-6 shadow-luxury-soft border border-flore-border/70">
            <h2 className="font-amiri text-xl font-bold mb-5 flex items-center gap-2.5 text-flore-text-primary">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-flore-subtle">
                <MessageCircle className="h-4 w-4 text-flore-primary" aria-hidden="true" />
              </span>
              {t('checkout.notes')}
            </h2>
            <label htmlFor="checkout-notes" className="sr-only">{t('checkout.notes')}</label>
            <textarea
              id="checkout-notes"
              value={form.notes}
              onChange={e => setForm(prev => ({ ...prev, notes: e.target.value }))}
              className={`${inputClass} resize-none`}
              rows={2} placeholder={t('checkout.notesPlaceholder')}
            />
          </section>

          {/* الملخص وزر الإرسال */}
          <motion.div
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
            className="relative overflow-hidden bg-gradient-to-bl from-flore-primary to-flore-primary-dark text-white rounded-3xl p-6 md:p-8 shadow-luxury"
          >
            <div aria-hidden="true" className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-flore-gold/15 blur-3xl" />
            <div className="relative">
            <div className="flex justify-between items-center mb-3 text-sm">
              <span className="text-white/75">{t('checkout.items')}</span>
              <span className="font-bold text-base"><span className="flore-price" dir="ltr">{items.reduce((s, i) => s + i.quantity, 0)}</span></span>
            </div>
            <div className="flex justify-between items-center mb-1">
              <span className="text-white/75 text-sm">{t('checkout.total')}</span>
              <span className="text-3xl font-bold flore-price" dir="ltr">{formatPrice(getTotal())}</span>
            </div>
            <p className="text-white/60 text-[11px] mb-6">
              {t('checkout.serverPrices')}
            </p>
            <Button
              type="submit" disabled={loading} size="lg"
              className="w-full bg-white text-flore-primary hover:bg-flore-gold hover:text-[#2B2B27] transition-all font-bold text-base py-4"
            >
              {loading ? t('checkout.submitting') : t('checkout.submit')}
            </Button>
            </div>
          </motion.div>

        </form>
      </div>
    </div>
  )
}
