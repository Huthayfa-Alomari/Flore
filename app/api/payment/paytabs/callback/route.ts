import { createServiceClient } from '@/lib/supabase/service'
import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { z } from 'zod'

const CallbackSchema = z.object({
    cart_id: z.string().uuid(),
    cart_amount: z.union([z.string(), z.number()]),
    cart_currency: z.string(),
    tran_ref: z.string().min(1).max(128),
    payment_result: z.object({
        response_status: z.enum(['A', 'H', 'P', 'V', 'E', 'D', 'X']),
    }),
})

function hasValidSignature(rawBody: string, signature: string | null, serverKey: string) {
    if (!signature || !/^[a-f0-9]{64}$/i.test(signature)) return false
    const expected = crypto.createHmac('sha256', serverKey).update(rawBody, 'utf8').digest()
    const received = Buffer.from(signature, 'hex')
    return received.length === expected.length && crypto.timingSafeEqual(received, expected)
}

export async function POST(request: NextRequest) {
    const serverKey = process.env.PAYTABS_SERVER_KEY
    if (!serverKey) {
        console.error('[paytabs/callback] PAYTABS_SERVER_KEY is not configured')
        return NextResponse.json({ error: 'Payment gateway is not configured' }, { status: 503 })
    }

    const rawBody = await request.text()
    const signature = request.headers.get('signature')

    // PayTabs signs the exact raw JSON body and sends the HMAC in the Signature header.
    if (!hasValidSignature(rawBody, signature, serverKey)) {
        console.error('[paytabs/callback] Invalid Signature header')
        return NextResponse.json({ error: 'Invalid signature' }, { status: 403 })
    }

    let payload: unknown
    try {
        payload = JSON.parse(rawBody)
    } catch {
        return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 })
    }

    const parsed = CallbackSchema.safeParse(payload)
    if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid PayTabs callback payload' }, { status: 400 })
    }

    const callback = parsed.data
    const amount = Number(callback.cart_amount)
    if (!Number.isFinite(amount) || amount < 0) {
        return NextResponse.json({ error: 'Invalid transaction amount' }, { status: 400 })
    }

    const serviceClient = createServiceClient()
    const { data: order, error: lookupError } = await serviceClient
        .from('orders')
        .select('id, total, payment_status')
        .eq('id', callback.cart_id)
        .maybeSingle()

    if (lookupError) {
        console.error('[paytabs/callback] Order lookup error:', lookupError)
        return NextResponse.json({ error: 'Unable to verify order' }, { status: 500 })
    }
    if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 })

    // Never accept a validly signed transaction for a different amount or currency.
    if (
        callback.cart_currency !== 'JOD' ||
        Math.round(amount * 1000) !== Math.round(Number(order.total) * 1000)
    ) {
        console.error('[paytabs/callback] Amount or currency mismatch', {
            orderId: order.id,
            currency: callback.cart_currency,
            amount,
        })
        return NextResponse.json({ error: 'Transaction does not match order' }, { status: 400 })
    }

    const responseStatus = callback.payment_result.response_status
    // A callback retry must never downgrade an already-paid order.
    if (order.payment_status === 'paid') {
        return NextResponse.json({ success: true, duplicate: true })
    }

    const paymentStatus =
        responseStatus === 'A'
            ? 'paid'
            : ['D', 'E', 'V', 'X'].includes(responseStatus)
                ? 'failed'
                : 'pending'

    const { error: updateError } = await serviceClient
        .from('orders')
        .update({
            payment_status: paymentStatus,
            payment_transaction_id: callback.tran_ref,
            payment_method: 'card',
            updated_at: new Date().toISOString(),
        })
        .eq('id', order.id)

    if (updateError) {
        console.error('[paytabs/callback] Update error:', updateError)
        return NextResponse.json({ error: 'Failed to update order' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
}
