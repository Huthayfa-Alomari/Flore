import { createClient } from '@/lib/supabase/server'
import { chatWithAI } from '@/lib/ai/openrouter'
import { executeCatalogTool } from '@/lib/ai/catalog-tools'
import { checkRateLimit, isRateLimitConfigured } from '@/lib/rate-limit'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const MAX_MESSAGE_LENGTH = 1000
const MAX_MESSAGES = 10

const MessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
})

const ChatRequestSchema = z.object({
  messages: z.array(MessageSchema).min(1).max(MAX_MESSAGES),
})

export async function POST(request: Request) {
  // Never run a billable AI endpoint without distributed rate limiting in production.
  if (process.env.NODE_ENV === 'production' && !isRateLimitConfigured()) {
    return NextResponse.json(
      { error: 'خدمة المساعد غير متاحة مؤقتًا. يرجى المحاولة لاحقًا.' },
      { status: 503 }
    )
  }

  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const rateLimitResponse = await checkRateLimit(user.id, 'ai')
  if (rateLimitResponse) return rateLimitResponse

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const parsed = ChatRequestSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.format() }, { status: 400 })
  }

  try {
    const reply = await chatWithAI(
      parsed.data.messages,
      (name, args) => executeCatalogTool(supabase, name, args)
    )
    return NextResponse.json(
      { reply },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (error) {
    console.error('[ai/chat] Provider or catalog request failed:', error instanceof Error ? error.message : 'unknown error')
    return NextResponse.json({ error: 'AI service error' }, { status: 502 })
  }
}
