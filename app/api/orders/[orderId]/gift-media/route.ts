import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'
import { NextRequest, NextResponse } from 'next/server'

const MAX_SIZE = 15 * 1024 * 1024 // 15MB

export async function POST(request: NextRequest, { params }: { params: { orderId: string } }) {
    const rateLimitResponse = await checkRateLimit(getClientIp(request), 'strict')
    if (rateLimitResponse) return rateLimitResponse

    const { orderId } = params
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()

    let formData: FormData
    try {
        formData = await request.formData()
    } catch {
        return NextResponse.json({ error: 'Invalid multipart form data' }, { status: 400 })
    }

    const mediaEntry = formData.get('media')
    const customerPhoneEntry = formData.get('customerPhone')
    const file = mediaEntry instanceof File ? mediaEntry : null
    const customerPhone = typeof customerPhoneEntry === 'string' ? customerPhoneEntry : ''

    if (!file) {
        return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    if (file.size <= 0 || file.size > MAX_SIZE) {
        return NextResponse.json({ error: 'File must be between 1 byte and 15MB' }, { status: 400 })
    }

    const mediaType: 'audio' | 'video' | null = file.type.startsWith('audio/')
        ? 'audio'
        : file.type.startsWith('video/')
            ? 'video'
            : null

    if (!mediaType) {
        return NextResponse.json({ error: 'Invalid file type' }, { status: 400 })
    }

    // Guest orders are read only with service role. Ownership is verified here
    // before any storage or database mutation.
    const serviceClient = createServiceClient()
    const { data: order, error: orderError } = await serviceClient
        .from('orders')
        .select('id, user_id, customer_phone, gift_token')
        .eq('id', orderId)
        .maybeSingle()

    if (orderError) {
        console.error('[gift-media] Order lookup failed:', orderError)
        return NextResponse.json({ error: 'Unable to verify order' }, { status: 500 })
    }

    if (!order) {
        return NextResponse.json({ error: 'Order not found' }, { status: 404 })
    }

    const submittedPhone = customerPhone.replace(/\D/g, '')
    const storedPhone = String(order.customer_phone || '').replace(/\D/g, '')
    const isOwner = order.user_id
        ? order.user_id === user?.id
        : Boolean(submittedPhone && storedPhone && submittedPhone === storedPhone)

    if (!isOwner) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const filePath = `${orderId}/${crypto.randomUUID()}.webm`
    const arrayBuffer = await file.arrayBuffer()

    const { error: uploadError } = await serviceClient.storage
        .from('gift-media')
        .upload(filePath, arrayBuffer, { contentType: file.type, upsert: false })

    if (uploadError) {
        console.error('[gift-media] Upload error:', uploadError)
        return NextResponse.json({ error: 'Failed to upload media' }, { status: 500 })
    }

    const { error: updateError } = await serviceClient
        .from('orders')
        .update({ gift_media_url: filePath, gift_media_type: mediaType })
        .eq('id', orderId)

    if (updateError) {
        await serviceClient.storage.from('gift-media').remove([filePath])
        console.error('[gift-media] Update error:', updateError)
        return NextResponse.json({ error: 'Failed to save media reference' }, { status: 500 })
    }

    return NextResponse.json({
        success: true,
        giftUrl: `${process.env.NEXT_PUBLIC_APP_URL}/gift/${order.gift_token}`,
    })
}
