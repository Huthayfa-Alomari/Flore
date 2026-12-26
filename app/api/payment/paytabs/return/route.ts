import { createServiceClient } from '@/lib/supabase/service'
import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'

function verifyReturnSignature(fields: Record<string, string>, serverKey: string) {
    const signature = fields.signature
    if (!signature || !/^[a-f0-9]{64}$/i.test(signature)) return false

    const unsignedFields = Object.fromEntries(
        Object.entries(fields).filter(([key, value]) => key !== 'signature' && value !== '')
    )
    // Match PHP http_build_query / application/x-www-form-urlencoded encoding used in PayTabs examples.
    const formEncode = (value: string) => encodeURIComponent(value)
        .replace(/[!'()*~]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)
        .replace(/%20/g, '+')
    const query = Object.keys(unsignedFields)
        .sort()
        .map((key) => `${formEncode(key)}=${formEncode(unsignedFields[key])}`)
        .join('&')

    const expected = crypto.createHmac('sha256', serverKey).update(query, 'utf8').digest()
    const received = Buffer.from(signature, 'hex')
    return received.length === expected.length && crypto.timingSafeEqual(received, expected)
}

export async function POST(request: NextRequest) {
    const serverKey = process.env.PAYTABS_SERVER_KEY
    if (!serverKey) {
        return NextResponse.json({ error: 'Payment gateway is not configured' }, { status: 503 })
    }

    let formData: FormData
    try {
        formData = await request.formData()
    } catch {
        return NextResponse.json({ error: 'Invalid return payload' }, { status: 400 })
    }

    const fields: Record<string, string> = {}
    formData.forEach((value, key) => {
        if (typeof value === 'string') fields[key] = value
    })

    if (!verifyReturnSignature(fields, serverKey)) {
        console.error('[paytabs/return] Invalid return signature')
        return NextResponse.json({ error: 'Invalid signature' }, { status: 403 })
    }

    const orderId = fields.cartId
    if (!orderId) return NextResponse.json({ error: 'Missing order reference' }, { status: 400 })

    const serviceClient = createServiceClient()
    const { data: order, error } = await serviceClient
        .from('orders')
        .select('tracking_token')
        .eq('id', orderId)
        .maybeSingle()

    if (error) {
        console.error('[paytabs/return] Order lookup failed:', error)
        return NextResponse.json({ error: 'Unable to locate order' }, { status: 500 })
    }
    if (!order?.tracking_token) {
        return NextResponse.json({ error: 'Order not found' }, { status: 404 })
    }

    // The server-to-server callback is the source of truth for payment status.
    // The browser return only verifies the signed return payload and navigates to tracking.
    return NextResponse.redirect(new URL(`/tracking/${order.tracking_token}`, request.url), 303)
}
