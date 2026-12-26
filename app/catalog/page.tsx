import { createClient } from '@/lib/supabase/server'
import CatalogClient from './CatalogClient'
import type { Product } from '@/types'
import type { Metadata } from 'next'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'المجموعة | FLORÉ Luxury',
  description:
    'تصفح مجموعة FLORÉ الفاخرة: باقات زهور، زهور محفوظة، مزهريات، شوكولاتة، إكسسوارات ونباتات — مع بحث وفرز وتصفح بالصفحات.',
}

const PAGE_SIZE = 12
const CATEGORY_IDS = [
  'bouquets',
  'preserved',
  'vases',
  'chocolates',
  'custom',
  'accessories',
  'plants',
] as const
const SORTS = ['newest', 'price_asc', 'price_desc'] as const

type SortValue = (typeof SORTS)[number]

/** Keep free-text out of PostgREST filter syntax before it reaches the query. */
function sanitizeSearchTerm(raw: string): string {
  return raw.replace(/[%_(),*"'\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80)
}

interface CatalogPageProps {
  searchParams: {
    category?: string
    q?: string
    sort?: string
    page?: string
  }
}

async function getCatalog(params: CatalogPageProps['searchParams']) {
  const category =
    params.category && (CATEGORY_IDS as readonly string[]).includes(params.category)
      ? params.category
      : 'all'
  const q = sanitizeSearchTerm(params.q || '')
  const sort: SortValue =
    params.sort && (SORTS as readonly string[]).includes(params.sort)
      ? (params.sort as SortValue)
      : 'newest'
  const parsedPage = Number.parseInt(params.page || '1', 10)
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1

  try {
    const supabase = createClient()

    let query = supabase
      .from('products')
      .select('*', { count: 'exact' })
      .eq('in_stock', true)

    if (category !== 'all') {
      query = query.eq('category', category)
    }
    if (q) {
      query = query.or(`name.ilike.%${q}%,name_en.ilike.%${q}%`)
    }

    if (sort === 'price_asc') {
      query = query.order('price', { ascending: true })
    } else if (sort === 'price_desc') {
      query = query.order('price', { ascending: false })
    } else {
      query = query.order('created_at', { ascending: false })
    }

    query = query.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1)

    const { data, error, count } = await query

    if (error) {
      console.error('[catalog] query failed:', error.message)
      return {
        products: [] as Product[],
        total: 0,
        page,
        category,
        q,
        sort,
      }
    }

    return {
      products: (data as Product[]) || [],
      total: count ?? 0,
      page,
      category,
      q,
      sort,
    }
  } catch (error) {
    console.error('[catalog] request failed:', error)
    return {
      products: [] as Product[],
      total: 0,
      page,
      category,
      q,
      sort,
    }
  }
}

export default async function CatalogPage({ searchParams }: CatalogPageProps) {
  const { products, total, page, category, q, sort } = await getCatalog(searchParams)

  return (
    <CatalogClient
      products={products}
      total={total}
      page={page}
      pageSize={PAGE_SIZE}
      category={category}
      searchTerm={q}
      sort={sort}
    />
  )
}
