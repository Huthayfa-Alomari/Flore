import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import webpush from 'web-push'

export const runtime = 'nodejs'

const ALLOWED_PUSH_HOSTS = ['fcm.googleapis.com', 'push.services.mozilla.com', 'notify.windows.com', 'push.apple.com']

function isTrustedPushEndpoint(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && ALLOWED_PUSH_HOSTS.some((host) =>
      url.hostname === host || url.hostname.endsWith(`.${host}`)
    )
  } catch {
    return false
  }
}

let vapidConfigured = false

function ensureVapidConfigured() {
  if (vapidConfigured) return
  const publicKey = process.env.VAPID_PUBLIC_KEY || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  const privateKey = process.env.VAPID_PRIVATE_KEY
  if (!publicKey || !privateKey) throw new Error('VAPID keys not configured')
  webpush.setVapidDetails('mailto:admin@flore.jo', publicKey, privateKey)
  vapidConfigured = true
}

const SendSchema = z.object({
  userId: z.string().uuid(),
  title: z.string().min(1).max(120),
  body: z.string().min(1).max(500),
  url: z.string().max(500).optional(),
})

export async function POST(request: Request) {
  const limited = await checkRateLimit(getClientIp(request), 'admin')
  if (limited) return limited

  const authClient = createClient()
  const { data: { user }, error: authError } = await authClient.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { data: adminRole, error: roleError } = await authClient
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)
    .eq('role', 'admin')
    .maybeSingle()

  if (roleError || !adminRole) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const parsed = SendSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid notification payload' }, { status: 400 })
  }

  let targetUrl = '/'
  if (parsed.data.url) {
    try {
      const origin = new URL(request.url).origin
      const candidate = new URL(parsed.data.url, origin)
      if (candidate.origin !== origin) {
        return NextResponse.json({ error: 'Notification URL must be same-origin' }, { status: 400 })
      }
      targetUrl = candidate.pathname + candidate.search + candidate.hash
    } catch {
      return NextResponse.json({ error: 'Invalid notification URL' }, { status: 400 })
    }
  }

  try {
    ensureVapidConfigured()
    const service = createServiceClient()
    const { data: subscriptions, error } = await service
      .from('push_subscriptions')
      .select('endpoint, p256dh, auth')
      .eq('user_id', parsed.data.userId)

    if (error) {
      console.error('[push/send] Subscription lookup failed:', error)
      return NextResponse.json({ error: 'Could not load subscriptions' }, { status: 500 })
    }
    if (!subscriptions?.length) {
      return NextResponse.json({ error: 'No push subscription found' }, { status: 404 })
    }

    const trustedSubscriptions = subscriptions.filter((sub) => isTrustedPushEndpoint(sub.endpoint))
    if (trustedSubscriptions.length !== subscriptions.length) {
      console.error('[push/send] Ignored untrusted subscription endpoint(s)')
    }
    if (!trustedSubscriptions.length) {
      return NextResponse.json({ error: 'No valid push subscription found' }, { status: 404 })
    }

    const payload = JSON.stringify({
      title: parsed.data.title,
      body: parsed.data.body,
      url: targetUrl,
    })

    const results = await Promise.allSettled(trustedSubscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification({
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        }, payload)
        return 'sent' as const
      } catch (error) {
        const statusCode = (error as { statusCode?: number }).statusCode
        if (statusCode === 404 || statusCode === 410) {
          await service.from('push_subscriptions')
            .delete()
            .eq('user_id', parsed.data.userId)
            .eq('endpoint', sub.endpoint)
          return 'expired' as const
        }
        throw error
      }
    }))

    const sent = results.filter((result) => result.status === 'fulfilled' && result.value === 'sent').length
    const expired = results.filter((result) => result.status === 'fulfilled' && result.value === 'expired').length
    const failed = results.length - sent - expired

    return NextResponse.json({ success: sent > 0, sent, expired, failed })
  } catch (error) {
    console.error('[push/send] Delivery failed:', error)
    return NextResponse.json({ error: 'Failed to send push notification' }, { status: 500 })
  }
}
