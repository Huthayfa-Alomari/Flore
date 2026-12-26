import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

const UnsubscribeSchema = z.object({
  endpoint: z.string().url().max(2048).refine((value) => value.startsWith('https://')),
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

  const parsed = UnsubscribeSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  }

  const { error } = await supabase
    .from('push_subscriptions')
    .delete()
    .eq('user_id', user.id)
    .eq('endpoint', parsed.data.endpoint)

  if (error) {
    console.error('[push/unsubscribe] Database error:', error)
    return NextResponse.json({ error: 'Could not remove push subscription' }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}
