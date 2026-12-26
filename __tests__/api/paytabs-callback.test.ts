import { beforeEach, describe, expect, it, vi } from 'vitest'
import crypto from 'crypto'
import { POST } from '@/app/api/payment/paytabs/callback/route'
import { createServiceClient } from '@/lib/supabase/service'

vi.mock('@/lib/supabase/service')

const SERVER_KEY = 'test-paytabs-server-key'
const ORDER_ID = '11111111-1111-4111-8111-111111111111'

function signedRequest(payload: Record<string, unknown>, overrides: Record<string, string> = {}) {
  const rawBody = JSON.stringify(payload)
  const signature = crypto.createHmac('sha256', SERVER_KEY).update(rawBody, 'utf8').digest('hex')

  return new Request('https://flore.example/api/payment/paytabs/callback', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      signature,
      ...overrides,
    },
    body: rawBody,
  })
}

function callbackPayload(overrides: Record<string, unknown> = {}) {
  return {
    cart_id: ORDER_ID,
    cart_amount: '25.000',
    cart_currency: 'JOD',
    tran_ref: 'TST-123456',
    payment_result: { response_status: 'A' },
    ...overrides,
  }
}

function mockOrder(order: { id: string; total: number; payment_status: string }) {
  const maybeSingle = vi.fn().mockResolvedValue({ data: order, error: null })
  const selectEq = vi.fn().mockReturnValue({ maybeSingle })
  const select = vi.fn().mockReturnValue({ eq: selectEq })
  const updateEq = vi.fn().mockResolvedValue({ error: null })
  const update = vi.fn().mockReturnValue({ eq: updateEq })

  vi.mocked(createServiceClient).mockReturnValue({
    from: vi.fn().mockReturnValue({ select, update }),
  } as any)

  return { maybeSingle, update, updateEq }
}

describe('POST /api/payment/paytabs/callback', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.PAYTABS_SERVER_KEY = SERVER_KEY
  })

  it('rejects a missing or invalid signature before accessing the database', async () => {
    const request = new Request('https://flore.example/api/payment/paytabs/callback', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(callbackPayload()),
    })

    const response = await POST(request as any)

    expect(response.status).toBe(403)
    expect(createServiceClient).not.toHaveBeenCalled()
  })

  it('rejects a payload changed after its signature was calculated', async () => {
    const request = signedRequest(callbackPayload(), { signature: '0'.repeat(64) })
    const response = await POST(request as any)

    expect(response.status).toBe(403)
    expect(createServiceClient).not.toHaveBeenCalled()
  })

  it('rejects a signed callback when amount or currency differs from the stored order', async () => {
    const db = mockOrder({ id: ORDER_ID, total: 25, payment_status: 'pending' })
    const response = await POST(signedRequest(callbackPayload({ cart_amount: '24.000' })) as any)

    expect(response.status).toBe(400)
    expect(db.update).not.toHaveBeenCalled()
  })

  it('marks a verified, matching approved transaction as paid', async () => {
    const db = mockOrder({ id: ORDER_ID, total: 25, payment_status: 'pending' })
    const response = await POST(signedRequest(callbackPayload()) as any)

    expect(response.status).toBe(200)
    expect(db.update).toHaveBeenCalledWith(expect.objectContaining({
      payment_status: 'paid',
      payment_transaction_id: 'TST-123456',
      payment_method: 'card',
    }))
    expect(db.updateEq).toHaveBeenCalledWith('id', ORDER_ID)
  })

  it('does not downgrade an order that is already paid when PayTabs retries the callback', async () => {
    const db = mockOrder({ id: ORDER_ID, total: 25, payment_status: 'paid' })
    const response = await POST(signedRequest(callbackPayload({
      payment_result: { response_status: 'D' },
    })) as any)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data.duplicate).toBe(true)
    expect(db.update).not.toHaveBeenCalled()
  })
})
