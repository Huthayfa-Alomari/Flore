import { beforeEach, describe, expect, it, vi } from 'vitest'
import { executeCatalogTool } from '@/lib/ai/catalog-tools'

const product = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'باقة ورد أحمر',
  name_en: 'Red Rose Bouquet',
  category: 'bouquets',
  price: 45,
  currency: 'JOD',
  image: 'https://example.com/rose.jpg',
  description: 'باقة ورد أحمر',
  in_stock: true,
}

function createQuery(data = [product]) {
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    ilike: vi.fn(() => query),
    order: vi.fn(() => query),
    limit: vi.fn(() => query),
    gte: vi.fn(() => query),
    lte: vi.fn(() => query),
    maybeSingle: vi.fn().mockResolvedValue({ data: product, error: null }),
    then: (resolve: (value: { data: typeof data; error: null }) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve({ data, error: null }).then(resolve, reject),
  }
  return query
}

describe('AI catalog tools', () => {
  beforeEach(() => vi.clearAllMocks())

  it('rejects malformed search arguments before querying Supabase', async () => {
    const from = vi.fn()
    const result = await executeCatalogTool({ from } as any, 'search_products', {
      query: 'x',
      unexpected: 'select * from orders',
    })

    expect(result).toEqual({ error: 'Invalid search parameters.' })
    expect(from).not.toHaveBeenCalled()
  })

  it('searches only in-stock products and applies category and price filters', async () => {
    const queries = [createQuery(), createQuery(), createQuery()]
    const from = vi.fn(() => queries[from.mock.calls.length - 1])
    const result = await executeCatalogTool({ from } as any, 'search_products', {
      query: 'ورد',
      category: 'bouquets',
      max_price: 50,
    })

    expect(from).toHaveBeenCalledTimes(3)
    expect(queries[0].eq).toHaveBeenCalledWith('in_stock', true)
    expect(queries[0].eq).toHaveBeenCalledWith('category', 'bouquets')
    expect(queries[0].lte).toHaveBeenCalledWith('price', 50)
    expect(result).toMatchObject({ count: 1, products: [product] })
  })

  it('validates product UUIDs before looking up details', async () => {
    const from = vi.fn()
    const result = await executeCatalogTool({ from } as any, 'get_product_details', {
      product_id: 'not-a-uuid',
    })

    expect(result).toEqual({ error: 'Invalid product identifier.' })
    expect(from).not.toHaveBeenCalled()
  })

  it('returns a safe error for unknown tools', async () => {
    const result = await executeCatalogTool({ from: vi.fn() } as any, 'delete_order', {})
    expect(result).toEqual({ error: 'Tool is not available.' })
  })
})
