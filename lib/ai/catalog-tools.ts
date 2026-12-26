import { z } from 'zod'
import type { SupabaseClient as SupabaseClientType } from '@supabase/supabase-js'

const ProductCategorySchema = z.enum([
  'bouquets',
  'preserved',
  'vases',
  'chocolates',
  'custom',
  'accessories',
  'plants',
])

const SearchProductsSchema = z.object({
  query: z.string().trim().min(2).max(80),
  category: ProductCategorySchema.optional(),
  min_price: z.number().min(0).max(10000).optional(),
  max_price: z.number().min(0).max(10000).optional(),
}).strict().refine(
  (value) => value.min_price === undefined || value.max_price === undefined || value.min_price <= value.max_price,
  { message: 'min_price must not exceed max_price' }
)

const ProductDetailsSchema = z.object({
  product_id: z.string().uuid(),
}).strict()

export const catalogToolDefinitions = [
  {
    type: 'function',
    function: {
      name: 'search_products',
      description:
        'Search the live FLORÉ product catalog. Use this for product recommendations, availability, category, or budget questions. Only products returned by this tool may be presented as matching results.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', minLength: 2, maxLength: 80, description: 'Product name or descriptive search phrase in Arabic or English.' },
          category: { type: 'string', enum: ['bouquets', 'preserved', 'vases', 'chocolates', 'custom', 'accessories', 'plants'] },
          min_price: { type: 'number', minimum: 0, maximum: 10000 },
          max_price: { type: 'number', minimum: 0, maximum: 10000 },
        },
        required: ['query'],
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_product_details',
      description:
        'Get the current public details, price, category, and stock status for one product returned by search_products. Use only with a product UUID from the catalog.',
      parameters: {
        type: 'object',
        properties: {
          product_id: { type: 'string', format: 'uuid' },
        },
        required: ['product_id'],
        additionalProperties: false,
      },
    },
  },
] as const

type SupabaseClient = SupabaseClientType

export async function executeCatalogTool(
  supabase: SupabaseClient,
  name: string,
  rawArguments: unknown
): Promise<Record<string, unknown>> {
  if (name === 'search_products') {
    const parsed = SearchProductsSchema.safeParse(rawArguments)
    if (!parsed.success) return { error: 'Invalid search parameters.' }

    const filters = parsed.data
    const searchTerm = filters.query.replace(/[%_]/g, '').trim()
    if (searchTerm.length < 2) return { count: 0, products: [] }
    const fields = ['name', 'name_en', 'description'] as const
    const results = await Promise.all(fields.map(async (field) => {
      let query = supabase
        .from('products')
        .select('id, name, name_en, category, price, currency, image, description, in_stock')
        .eq('in_stock', true)
        .ilike(field, `%${searchTerm}%`)
        .order('created_at', { ascending: false })
        .limit(5)

      if (filters.category) query = query.eq('category', filters.category)
      if (filters.min_price !== undefined) query = query.gte('price', filters.min_price)
      if (filters.max_price !== undefined) query = query.lte('price', filters.max_price)

      const { data, error } = await query
      if (error) throw new Error('Catalog search failed')
      return data || []
    }))

    const unique = new Map<string, Record<string, unknown>>()
    for (const product of results.flat()) {
      if (product?.id && !unique.has(product.id)) unique.set(product.id, product)
    }

    return {
      count: unique.size,
      products: Array.from(unique.values()).slice(0, 8),
      note: 'Results are live catalog records. Do not infer delivery dates or supplier-confirmed stock from these records.',
    }
  }

  if (name === 'get_product_details') {
    const parsed = ProductDetailsSchema.safeParse(rawArguments)
    if (!parsed.success) return { error: 'Invalid product identifier.' }

    const { data, error } = await supabase
      .from('products')
      .select('id, name, name_en, category, price, currency, image, images, description, description_en, in_stock')
      .eq('id', parsed.data.product_id)
      .maybeSingle()

    if (error) throw new Error('Product lookup failed')
    if (!data) return { error: 'Product not found.' }
    return { product: data }
  }

  return { error: 'Tool is not available.' }
}
