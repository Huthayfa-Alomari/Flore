"use client"

import { useEffect, useState } from 'react'
import { Bell, BellOff, Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

export function PushNotification() {
  const [isSupported, setIsSupported] = useState(false)
  const [isSubscribed, setIsSubscribed] = useState(false)
  const [loading, setLoading] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  useEffect(() => {
    setMounted(true)
    if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) {
      return
    }

    setIsSupported(true)
    const supabase = createClient()
    void supabase.auth.getUser().then(({ data }) => {
      setIsAuthenticated(!!data.user)
      if (data.user) void checkSubscription()
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsAuthenticated(!!session?.user)
      if (session?.user) void checkSubscription()
    })
    return () => subscription.unsubscribe()
  }, [])

  const getPushRegistration = async () => {
    await navigator.serviceWorker.register('/sw.js', { scope: '/' })
    return navigator.serviceWorker.ready
  }

  const checkSubscription = async () => {
    try {
      const registration = await getPushRegistration()
      const subscription = await registration.pushManager.getSubscription()
      setIsSubscribed(!!subscription)
    } catch (error) {
      console.error('[push] Could not inspect browser subscription:', error)
    }
  }

  const subscribe = async () => {
    if (loading || !isSupported) return
    setLoading(true)
    try {
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') {
        throw new Error('تم رفض إذن الإشعارات. يمكنك تفعيله من إعدادات المتصفح.')
      }

      const keyResponse = await fetch('/api/push/vapid-public-key', { cache: 'no-store' })
      if (!keyResponse.ok) throw new Error('تعذر تحميل إعدادات الإشعارات.')
      const { publicKey } = await keyResponse.json()
      if (!publicKey) throw new Error('مفتاح الإشعارات العام غير مضبوط على الخادم.')

      const registration = await getPushRegistration()
      const existing = await registration.pushManager.getSubscription()
      const subscription = existing || await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToArrayBuffer(publicKey),
      })

      const response = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(subscription),
      })
      if (!response.ok) {
        const result = await response.json().catch(() => null)
        throw new Error(result?.error || 'تعذر حفظ اشتراك الإشعارات.')
      }
      setIsSubscribed(true)
    } catch (error) {
      console.error('[push] Subscribe failed:', error)
      alert(error instanceof Error ? error.message : 'تعذر تفعيل الإشعارات.')
    } finally {
      setLoading(false)
    }
  }

  const unsubscribe = async () => {
    if (loading) return
    setLoading(true)
    try {
      const registration = await getPushRegistration()
      const subscription = await registration.pushManager.getSubscription()
      if (!subscription) {
        setIsSubscribed(false)
        return
      }

      const response = await fetch('/api/push/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      })
      if (!response.ok) throw new Error('تعذر حذف الاشتراك من الحساب. حاول مرة أخرى.')

      await subscription.unsubscribe()
      setIsSubscribed(false)
    } catch (error) {
      console.error('[push] Unsubscribe failed:', error)
      alert(error instanceof Error ? error.message : 'تعذر إيقاف الإشعارات.')
    } finally {
      setLoading(false)
    }
  }

  if (!mounted || !isSupported || !isAuthenticated) return null

  return (
    <button
      type="button"
      onClick={isSubscribed ? unsubscribe : subscribe}
      disabled={loading}
      aria-label={isSubscribed ? 'إيقاف الإشعارات' : 'تفعيل الإشعارات'}
      title={isSubscribed ? 'إيقاف الإشعارات' : 'تفعيل الإشعارات'}
      className={`fixed bottom-40 left-6 z-40 flex h-12 w-12 min-h-[48px] min-w-[48px] items-center justify-center rounded-full border shadow-luxury transition-all duration-200 ease-flore active:scale-95 cursor-pointer disabled:cursor-not-allowed md:bottom-24 ${
        isSubscribed
          ? 'border-flore-border/70 bg-flore-card text-flore-text-secondary hover:border-flore-primary/40 hover:bg-flore-subtle hover:text-flore-text-primary'
          : 'border-flore-primary/30 bg-flore-card text-flore-primary hover:border-flore-primary/60 hover:bg-flore-subtle'
      }`}
    >
      {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : isSubscribed ? <BellOff className="h-5 w-5" /> : (
        <span className="relative flex items-center justify-center">
          <Bell className="h-5 w-5" />
          <span className="absolute -left-1 -top-1 h-2 w-2 rounded-full bg-flore-gold" />
        </span>
      )}
    </button>
  )
}

function urlBase64ToArrayBuffer(base64String: string): ArrayBuffer {
  const padding = '='.repeat((4 - base64String.length % 4) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const buffer = new ArrayBuffer(rawData.length)
  const output = new Uint8Array(buffer)
  for (let index = 0; index < rawData.length; index += 1) {
    output[index] = rawData.charCodeAt(index)
  }
  return buffer
}
