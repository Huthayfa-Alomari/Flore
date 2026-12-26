import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'
import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'

// يعمل فقط إذا توفّرت بيانات اعتماد Upstash **بصيغة صحيحة**. أي قيمة placeholder
// (مثل "...") من .env.example يجب أن تُتجاهل بصمت بدل تفجير البناء بـ invalid URL.
function isValidUpstashUrl(url: string): boolean {
    try {
        const parsed = new URL(url)
        return (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
            parsed.hostname.length > 0 &&
            !url.includes('...')
    } catch {
        return false
    }
}

const upstashUrl = process.env.UPSTASH_REDIS_REST_URL
const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN

const redis =
    upstashUrl && upstashToken && isValidUpstashUrl(upstashUrl)
        ? new Redis({
              url: upstashUrl,
              token: upstashToken,
          })
        : null

if (
    !redis &&
    process.env.NODE_ENV === 'production' &&
    (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY)
) {
    console.error('[rate-limit] No Redis or Supabase service credentials are configured; protected requests will fail closed.')
}

// حدود مختلفة حسب حساسية المسار
const limiters = {
    // مسارات كتابة حساسة (طلبات، دفع): صارمة
    strict: redis
        ? new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(10, '1 m'), prefix: 'rl:strict' })
        : null,
    // مسارات إدارية: معتدلة (المستخدم موثّق أصلاً كأدمن، لكن لمنع سكربتات آلية عبثية)
    admin: redis
        ? new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(30, '1 m'), prefix: 'rl:admin' })
        : null,
    // الذكاء الاصطناعي: للحد من استهلاك تكلفة OpenRouter
    ai: redis
        ? new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(20, '1 h'), prefix: 'rl:ai' })
        : null,
}

export type RateLimitTier = keyof typeof limiters

/**
 * يتحقق من حد الطلبات لمعرّف معيّن (IP أو user id) ضمن فئة معينة.
 * يرجع null إذا كان الطلب مسموحًا، أو NextResponse بحالة 429 إذا تم تجاوز الحد.
 */
export async function checkRateLimit(
    identifier: string,
    tier: RateLimitTier
): Promise<NextResponse | null> {
    const limiter = limiters[tier]

    if (limiter) {
        const { success, limit, remaining, reset } = await limiter.limit(identifier)
        if (success) return null

        return NextResponse.json(
            { error: 'Too many requests. Please try again later.' },
            {
                status: 429,
                headers: {
                    'X-RateLimit-Limit': limit.toString(),
                    'X-RateLimit-Remaining': remaining.toString(),
                    'X-RateLimit-Reset': reset.toString(),
                },
            }
        )
    }

    // Supabase provides an atomic fixed-window fallback when Upstash is absent.
    try {
        const supabase = createServiceClient()
        const { data, error } = await supabase.rpc('consume_api_rate_limit', {
            p_identifier: identifier || 'unknown',
            p_tier: tier,
        })
        if (error) throw error

        const result = Array.isArray(data) ? data[0] : data
        if (!result) throw new Error('Rate limit RPC returned no result')
        if (result.allowed) return null

        const resetAt = Number(result.reset_at)
        const retryAfter = Math.max(1, resetAt - Math.floor(Date.now() / 1000))
        return NextResponse.json(
            { error: 'Too many requests. Please try again later.' },
            {
                status: 429,
                headers: {
                    'Retry-After': retryAfter.toString(),
                    'X-RateLimit-Limit': String(result.limit_count),
                    'X-RateLimit-Remaining': String(result.remaining),
                    'X-RateLimit-Reset': String(resetAt),
                },
            }
        )
    } catch (error) {
        console.error('[rate-limit] Database fallback failed:', error)
        if (process.env.NODE_ENV === 'production') {
            return NextResponse.json(
                { error: 'Request protection is temporarily unavailable. Please try again later.' },
                { status: 503 }
            )
        }
        // Local development can proceed without rate-limit credentials.
        return null
    }
}

/** استخراج عنوان IP الحقيقي للعميل خلف بروكسي Vercel */
export function getClientIp(request: Request): string {
    // Prefer the platform-set single-hop address; never trust a client-supplied first X-Forwarded-For value.
    const realIp = request.headers.get('x-real-ip')
    if (realIp) return realIp.trim()

    const forwardedFor = request.headers.get('x-forwarded-for')
    if (forwardedFor) return forwardedFor.split(',').pop()?.trim() || 'unknown'
    return 'unknown'
}

/** True when either Upstash or the Supabase database fallback is available. */
export function isRateLimitConfigured(): boolean {
    return redis !== null || Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY)
}
