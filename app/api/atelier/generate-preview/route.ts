import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import sharp from 'sharp'
import { selectAtelierReferences, type AtelierReference } from '@/lib/atelier/ai-references'

export const maxDuration = 60

const DAILY_LIMIT = 5
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions'
const IMAGE_MODEL = process.env.OPENROUTER_IMAGE_MODEL || 'google/gemini-2.5-flash-image-preview'

const GeneratePreviewSchema = z.object({
  flowers: z.array(z.object({ id: z.string().uuid(), qty: z.number().int().min(1).max(20) })).min(1).max(10),
  greenery: z.array(z.object({ id: z.string().uuid(), qty: z.number().int().min(1).max(20) })).max(10).optional(),
  containerId: z.string().uuid().nullable().optional(),
  sizeKey: z.string().max(50).optional(),
})

const CONTAINER_PROMPT_LABELS: Record<string, string> = {
  basket: 'a woven basket',
  glass_vase: 'a clear glass vase',
  wrap: 'elegant paper wrapping',
  luxury_box: 'a luxury flower box',
}

const FLOWER_VISUALS: Record<string, string> = {
  'Red Rose': 'velvety deep-red garden roses with lush layered petals',
  'White Rose': 'creamy ivory-white roses with soft ruffled petals',
  'Pink Peony': 'lush ruffled blush-pink peonies in full bloom',
  Sunflower: 'golden sunflowers with dark centers',
  Lavender: 'violet lavender sprigs',
}

type FlowerRow = {
  id: string
  name: string
  name_ar: string | null
  color: string | null
  image: string | null
  in_stock: boolean
}
type GreeneryRow = {
  id: string
  name: string
  name_ar: string | null
  image: string | null
  in_stock: boolean
}
type ContainerRow = {
  id: string
  name: string
  name_ar: string | null
  container_type: string | null
  image: string | null
  in_stock: boolean
}
type SizeRow = {
  key: string
  label_ar: string
  stem_count: number
}

function describeFlower(name: string, qty: number, color: string | null) {
  const visual = FLOWER_VISUALS[name]
  return visual ? `${qty} ${visual}` : `${qty} ${name} flowers${color ? ` in ${color}` : ''}`
}

function describeContainer(container: ContainerRow | null) {
  if (!container) return CONTAINER_PROMPT_LABELS.wrap

  const identity = `${container.name} ${container.name_ar || ''}`.toLowerCase()
  if (identity.includes('ceramic') || identity.includes('سيراميك')) {
    return 'a refined ceramic vase'
  }
  if (identity.includes('glass') || identity.includes('زجاج')) {
    return 'a clear glass vase'
  }
  if (identity.includes('basket') || identity.includes('سلة')) {
    return 'a woven flower basket'
  }
  if (identity.includes('box') || identity.includes('صندوق')) {
    return 'a structured luxury flower box'
  }
  if (
    identity.includes('no vase') ||
    identity.includes('بدون مزهرية') ||
    identity.includes('wrap') ||
    identity.includes('تغليف')
  ) {
    return 'elegant luxury bouquet paper wrapping'
  }

  return `${container.name} (${CONTAINER_PROMPT_LABELS[container.container_type || ''] || 'selected flower container'})`
}

function buildPrompt(
  flowerDesc: string,
  greeneryDesc: string,
  containerDesc: string,
  sizeDescription?: string
) {
  return [
    `Create one photorealistic luxury florist arrangement using exactly these selected flowers: ${flowerDesc}.`,
    greeneryDesc
      ? `Include the selected greenery: ${greeneryDesc}. Keep its leaf shape and natural green tone.`
      : 'Do not add prominent greenery that was not selected.',
    `Present the arrangement in this exact selected container: ${containerDesc}.`,
    sizeDescription ? `Bouquet size: ${sizeDescription}.` : '',
    'The attached reference images are category-labelled. Use each flower reference only to match its flower variety, petal shape and colour; use the greenery reference to match foliage; use the container reference to match the vessel or wrapping silhouette and material.',
    'Do not replace the selected flower varieties, greenery or container with visually similar alternatives. Do not invent a different container. Preserve the selected palette and proportions as closely as possible.',
    'High-end editorial product photography, complete arrangement fully visible, centered composition, 85mm lens, soft diffused studio light, warm ivory background, realistic botanical detail, subtle natural shadows.',
    'No text, no logo, no watermark, no people, no hands, no extra bouquets, no split panels, no collage.',
  ].filter(Boolean).join(' ')
}

function getAllowedReferenceHosts() {
  const hosts = new Set([
    'images.unsplash.com',
    'plus.unsplash.com',
    'i.pinimg.com',
    'images.pexels.com',
    'z-cdn.chatglm.cn',
    'upload.wikimedia.org',
  ])

  try {
    const supabaseHost = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || '').hostname
    if (supabaseHost) hosts.add(supabaseHost)
  } catch {
    // Missing or invalid Supabase URL is handled by the route's config guard.
  }

  for (const entry of (process.env.ATELIER_AI_REFERENCE_HOSTS || '').split(',')) {
    const value = entry.trim()
    if (!value) continue
    try {
      hosts.add(new URL(value.includes('://') ? value : `https://${value}`).hostname)
    } catch {
      // Ignore malformed optional host entries.
    }
  }

  return [...hosts]
}

async function generateWithOpenRouter(
  prompt: string,
  references: AtelierReference[],
  timeoutMs: number
): Promise<Buffer | null> {
  const apiKey = process.env.OPENROUTER_API_KEY
  if (!apiKey || apiKey.includes('...')) return null
  const content: Array<Record<string, unknown>> = [{ type: 'text', text: prompt }]
  for (const reference of references.slice(0, 3)) {
    content.push({
      type: 'text',
      text: `REFERENCE CATEGORY: ${reference.purpose}. Selected item: ${reference.label}. Match this item's appearance only.`,
    })
    content.push({
      type: 'image_url',
      image_url: { url: reference.url },
    })
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(OPENROUTER_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'https://flore.jo',
        'X-Title': 'FLORÉ Luxury Atelier',
      },
      body: JSON.stringify({
        model: IMAGE_MODEL,
        modalities: ['image', 'text'],
        messages: [{ role: 'user', content }],
      }),
    })
    if (!response.ok) {
      console.error('[atelier] OpenRouter image generation failed:', response.status)
      return null
    }
    const data = await response.json()
    const imageUrl = data?.choices?.[0]?.message?.images?.[0]?.image_url?.url
    if (typeof imageUrl !== 'string' || !imageUrl.startsWith('data:image/')) return null
    const base64 = imageUrl.split(',')[1]
    if (!base64) return null
    return Buffer.from(base64, 'base64')
  } catch (error) {
    console.error('[atelier] OpenRouter request failed:', error instanceof Error ? error.message : 'unknown')
    return null
  } finally {
    clearTimeout(timeout)
  }
}

async function generateWithPollinations(
  prompt: string,
  references: AtelierReference[],
  timeoutMs: number
): Promise<Buffer> {
  const seed = Math.floor(Math.random() * 1_000_000)
  const referenceUrls = references.slice(0, 3).map((reference) => reference.url)
  const model = referenceUrls.length > 0 ? 'gptimage' : 'flux'
  const imageQuery = referenceUrls.length
    ? `&image=${referenceUrls.map(encodeURIComponent).join(',')}`
    : ''
  const referer = (() => {
    try {
      return new URL(process.env.NEXT_PUBLIC_APP_URL || 'https://flore.jo').origin
    } catch {
      return 'https://flore.jo'
    }
  })()
  const url =
    `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt.slice(0, 1_600))}/?model=${model}` +
    `${imageQuery}&width=1024&height=1024&seed=${seed}` +
    '&nologo=true&enhance=true&referer=flore-atelier'
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'image/*',
        Referer: referer,
        'User-Agent': 'FLORE-Atelier/1.0',
      },
    })
    const contentType = response.headers.get('content-type') || ''
    if (!response.ok || !contentType.startsWith('image/')) {
      throw new Error(`Image fallback failed with status ${response.status}`)
    }
    const length = Number(response.headers.get('content-length') || 0)
    if (length > 12 * 1024 * 1024) throw new Error('Generated image is too large')
    const buffer = Buffer.from(await response.arrayBuffer())
    if (buffer.length === 0 || buffer.length > 12 * 1024 * 1024) {
      throw new Error('Generated image is too large')
    }
    return buffer
  } finally {
    clearTimeout(timeout)
  }
}

export async function POST(request: NextRequest) {
  // Distributed per-minute limiting is applied when Upstash is configured.
  // The atomic database quota below remains the authoritative hard cap (5 generations
  // per identifier per UTC day), so missing optional Upstash credentials alone must
  // not disable the Atelier preview feature in production.
  try {
    const rateLimitResponse = await checkRateLimit(getClientIp(request), 'strict')
    if (rateLimitResponse) return rateLimitResponse
  } catch (error) {
    // Fail closed if a configured limiter errors; do not silently bypass it.
    console.error('[atelier] Rate-limit check failed:', error instanceof Error ? error.message : 'unknown')
    return NextResponse.json({ error: 'خدمة المعاينة مشغولة مؤقتًا. حاول بعد قليل.' }, { status: 503 })
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error('[atelier] Missing required server-side Supabase environment configuration')
    return NextResponse.json({ error: 'خدمة المعاينة غير مكتملة الإعداد. يرجى التواصل مع الدعم.' }, { status: 503 })
  }

  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const identifier = user?.id || getClientIp(request)

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }
  const parsed = GeneratePreviewSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.format() }, { status: 400 })

  const { flowers, greenery = [], containerId, sizeKey } = parsed.data
  const serviceClient = createServiceClient()

  const flowerIds = flowers.map((flower) => flower.id)
  const greeneryIds = greenery.map((item) => item.id)

  if (
    new Set(flowerIds).size !== flowerIds.length ||
    new Set(greeneryIds).size !== greeneryIds.length
  ) {
    return NextResponse.json({ error: 'لا تكرر المكوّن نفسه في الاختيارات.' }, { status: 400 })
  }

  const [flowersRes, greeneryRes, containerRes, sizeRes] = await Promise.all([
    serviceClient
      .from('flower_types')
      .select('id, name, name_ar, color, image, in_stock')
      .in('id', flowerIds),
    greeneryIds.length
      ? serviceClient
          .from('greenery_options')
          .select('id, name, name_ar, image, in_stock')
          .in('id', greeneryIds)
      : Promise.resolve({ data: [] as GreeneryRow[], error: null }),
    containerId
      ? serviceClient
          .from('vase_options')
          .select('id, name, name_ar, container_type, image, in_stock')
          .eq('id', containerId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    sizeKey
      ? serviceClient
          .from('bouquet_sizes')
          .select('key, label_ar, stem_count')
          .eq('key', sizeKey)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ])

  const flowerRows = (flowersRes.data || []) as FlowerRow[]
  const greeneryRows = (greeneryRes.data || []) as GreeneryRow[]
  const containerRow = (containerRes.data || null) as ContainerRow | null
  const sizeRow = (sizeRes.data || null) as SizeRow | null

  if (flowersRes.error || flowerRows.length !== new Set(flowerIds).size) {
    return NextResponse.json({ error: 'اختيار الزهور غير صالح أو لم يعد متاحًا.' }, { status: 400 })
  }
  if (flowerRows.some((flower) => !flower.in_stock)) {
    return NextResponse.json({ error: 'إحدى الزهور المختارة لم تعد متاحة.' }, { status: 409 })
  }
  if (greeneryRes.error || greeneryRows.length !== new Set(greeneryIds).size) {
    return NextResponse.json({ error: 'اختيار الخضرة غير صالح أو لم يعد متاحًا.' }, { status: 400 })
  }
  if (greeneryRows.some((item) => !item.in_stock)) {
    return NextResponse.json({ error: 'إحدى اللمسات الخضراء لم تعد متاحة.' }, { status: 409 })
  }
  if (containerId && (containerRes.error || !containerRow)) {
    return NextResponse.json({ error: 'طريقة التقديم المختارة غير صالحة.' }, { status: 400 })
  }
  if (containerRow && !containerRow.in_stock) {
    return NextResponse.json({ error: 'طريقة التقديم المختارة لم تعد متاحة.' }, { status: 409 })
  }
  if (sizeKey && (sizeRes.error || !sizeRow)) {
    return NextResponse.json({ error: 'حجم الباقة المختار غير صالح.' }, { status: 400 })
  }
  if (sizeRow) {
    const selectedStemCount = flowers.reduce((sum, item) => sum + item.qty, 0)
    if (selectedStemCount !== sizeRow.stem_count) {
      return NextResponse.json({
        error: `الحجم المختار يتطلب ${sizeRow.stem_count} ساقاً من الزهور.`,
      }, { status: 400 })
    }
  }

  const flowerDesc = flowers.map((selected) => {
    const row = flowerRows.find((flower) => flower.id === selected.id)!
    return describeFlower(row.name, selected.qty, row.color)
  }).join(', ')

  const greeneryDesc = greenery.map((selected) => {
    const row = greeneryRows.find((item) => item.id === selected.id)!
    return `${selected.qty} ${row.name}`
  }).join(', ')

  const containerDesc = describeContainer(containerRow)
  const sizeDescription = sizeRow
    ? `${sizeRow.stem_count} stems, ${sizeKey || 'selected'} size`
    : sizeKey

  const prompt = buildPrompt(flowerDesc, greeneryDesc, containerDesc, sizeDescription)
  const referenceImages = selectAtelierReferences({
    flowers: [...flowers]
      .sort((left, right) => right.qty - left.qty)
      .map((selected) => flowerRows.find((flower) => flower.id === selected.id))
      .filter((flower): flower is FlowerRow => Boolean(flower))
      .map((flower) => ({
        url: flower.image,
        label: flower.name_ar || flower.name,
        purpose: 'flower' as const,
      })),
    greenery: greenery.map((selected) => greeneryRows.find((item) => item.id === selected.id))
      .filter((item): item is GreeneryRow => Boolean(item))
      .map((item) => ({
        url: item.image,
        label: item.name_ar || item.name,
        purpose: 'greenery' as const,
      })),
    container: containerRow
      ? {
          url: containerRow.image,
          label: containerRow.name_ar || containerRow.name,
          purpose: 'container' as const,
        }
      : null,
  }, getAllowedReferenceHosts())

  // Validate all selected ingredients before reserving quota. Invalid or out-of-stock
  // selections should not consume one of the customer's daily AI previews.
  const { data: remaining, error: quotaError } = await serviceClient.rpc('claim_ai_generation', {
    p_identifier: identifier,
    p_daily_limit: DAILY_LIMIT,
  })
  if (quotaError || typeof remaining !== 'number') {
    console.error('[atelier] Quota reservation failed:', quotaError?.message || 'invalid response')
    return NextResponse.json({ error: 'تعذر التحقق من حد المعاينات. حاول لاحقًا.' }, { status: 503 })
  }
  if (remaining < 0) {
    return NextResponse.json({ error: 'وصلت للحد الأقصى من المعاينات اليوم، حاول غدًا 🌸', remaining: 0 }, { status: 429 })
  }

  // Keep both providers inside the route's 60-second execution budget,
  // leaving time for image normalization and Supabase Storage upload.
  const generationDeadline = Date.now() + 50_000
  let imageBuffer = await generateWithOpenRouter(prompt, referenceImages, 34_000)
  if (!imageBuffer) {
    const fallbackTimeout = Math.min(14_000, generationDeadline - Date.now())
    if (fallbackTimeout < 1_500) {
      return NextResponse.json({ error: 'انتهى وقت المعاينة. حاول مرة أخرى.' }, { status: 504 })
    }

    try {
      imageBuffer = await generateWithPollinations(prompt, referenceImages, fallbackTimeout)
    } catch (error) {
      console.error('[atelier] Fallback image generation failed:', error instanceof Error ? error.message : 'unknown')
      return NextResponse.json({ error: 'تعذر توليد الصورة الآن. حاول مرة أخرى لاحقًا.' }, { status: 502 })
    }
  }

  let normalizedBuffer: Buffer
  try {
    normalizedBuffer = await sharp(imageBuffer, { limitInputPixels: 40_000_000 })
      .resize({ width: 1400, height: 1800, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 88, mozjpeg: true })
      .toBuffer()
  } catch (error) {
    console.error('[atelier] Image normalization failed:', error instanceof Error ? error.message : 'unknown')
    return NextResponse.json({ error: 'تعذر معالجة صورة المعاينة.' }, { status: 502 })
  }

  const fileName = `preview-${Date.now()}-${crypto.randomUUID()}.jpg`
  const { error: uploadError } = await serviceClient.storage
    .from('atelier-previews')
    .upload(fileName, normalizedBuffer, { contentType: 'image/jpeg', upsert: false })
  if (uploadError) {
    console.error('[atelier] Preview upload failed:', uploadError.message)
    return NextResponse.json({ error: 'فشل حفظ صورة المعاينة.' }, { status: 500 })
  }

  const { data: { publicUrl } } = serviceClient.storage.from('atelier-previews').getPublicUrl(fileName)
  const { error: logError } = await serviceClient.from('ai_generation_logs').insert({ identifier })
  if (logError) console.error('[atelier] Usage log insert failed:', logError.message)

  return NextResponse.json({ imageUrl: publicUrl, remaining })
}
