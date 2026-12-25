import { createServiceClient } from '@/lib/supabase/service'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'
import { NextRequest, NextResponse } from 'next/server'

const MAX_SIZE = 15 * 1024 * 1024
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export async function POST(request: NextRequest, { params }: { params: { orderId: string } }) {
    const rateLimitResponse = await checkRateLimit(getClientIp(request), 'strict')
    if (rateLimitResponse) return rateLimitResponse

    // The path segment is a high-entropy tracking capability, not the database order ID.
    const accessToken = params.orderId
    if (!UUID_RE.test(accessToken)) {
        return NextResponse.json({ error: 'Invalid order access token' }, { status: 404 })
    }

    let formData: FormData
    try {
        formData = await request.formData()
    } catch {
        return NextResponse.json({ error: 'Invalid multipart form data' }, { status: 400 })
    }

    const mediaEntry = formData.get('media')
    const file = mediaEntry instanceof File ? mediaEntry : null
    if (!file) return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    if (file.size <= 0 || file.size > MAX_SIZE) {
        return NextResponse.json({ error: 'File must be between 1 byte and 15MB' }, { status: 400 })
    }

    const mimeType = file.type.toLowerCase()
    const mediaType: 'audio' | 'video' | null = mimeType.startsWith('audio/webm')
        ? 'audio'
        : mimeType.startsWith('video/webm')
            ? 'video'
            : null
    if (!mediaType) return NextResponse.json({ error: 'Invalid file type' }, { status: 400 })

    const serviceClient = createServiceClient()
    const { data: order, error: orderError } = await serviceClient
        .from('orders')
        .select('id, gift_token, gift_media_url')
        .eq('tracking_token', accessToken)
        .maybeSingle()

    if (orderError) {
        console.error('[gift-media] Order lookup failed:', orderError)
        return NextResponse.json({ error: 'Unable to verify order' }, { status: 500 })
    }
    if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 })
    if (order.gift_media_url) {
        return NextResponse.json({ error: 'Gift media has already been uploaded for this order' }, { status: 409 })
    }

    const appOrigin = new URL(request.url).origin
    const filePath = `${order.id}/${crypto.randomUUID()}.webm`
    const { error: uploadError } = await serviceClient.storage
        .from('gift-media')
        .upload(filePath, await file.arrayBuffer(), { contentType: file.type, upsert: false })

    if (uploadError) {
        console.error('[gift-media] Upload error:', uploadError)
        return NextResponse.json({ error: 'Failed to upload media' }, { status: 500 })
    }

    const { error: updateError } = await serviceClient
        .from('orders')
        .update({ gift_media_url: filePath, gift_media_type: mediaType })
        .eq('id', order.id)

    if (updateError) {
        await serviceClient.storage.from('gift-media').remove([filePath])
        console.error('[gift-media] Update error:', updateError)
        return NextResponse.json({ error: 'Failed to save media reference' }, { status: 500 })
    }

    return NextResponse.json({
        success: true,
        giftUrl: `${appOrigin}/gift/${order.gift_token}`,
    })
}
