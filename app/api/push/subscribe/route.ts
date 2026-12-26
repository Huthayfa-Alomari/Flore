import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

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

const SubscriptionSchema = z.object({
  endpoint: z.string().url().max(2048).refine(isTrustedPushEndpoint, 'Unsupported push service endpoint'),
  keys: z.object({
    p256dh: z.string().min(20).max(256),
    auth: z.string().min(10).max(256),
  }),
})

export async function POST(request: Request) {
  const limited = await checkRateLimit(getClientIp(request), 'strict')
  if (limited) return limited

  const supabase = createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const parsed = SubscriptionSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid push subscription' }, { status: 400 })
  }

  const { endpoint, keys } = parsed.data
  const { error } = await supabase
    .from('push_subscriptions')
    .upsert({
      user_id: user.id,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      subscription: parsed.data,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id,endpoint' })

  if (error) {
    console.error('[push/subscribe] Database error:', error)
    return NextResponse.json({ error: 'Could not save push subscription' }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}
