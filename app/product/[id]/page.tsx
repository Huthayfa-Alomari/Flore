import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import ProductDetailClient from './ProductDetailClient'
import type { Product } from '@/types'
import type { Metadata } from 'next'

export const dynamic = 'force-dynamic'

interface ProductPageProps {
  params: { id: string }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

async function getProduct(id: string): Promise<Product | null> {
  // Cheap guard: never send a malformed identifier to PostgREST.
  if (!UUID_RE.test(id)) return null

  try {
    const supabase = createClient()
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('id', id)
      .maybeSingle()

    if (error) {
      console.error('[product] query failed:', error.message)
      return null
    }
    return (data as Product) || null
  } catch (error) {
    console.error('[product] request failed:', error)
    return null
  }
}

// Per-product SEO — the shop's main organic landing surface finally gets
// its own title, description, and shareable preview image (audit I-21).
export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const product = await getProduct(params.id)
  if (!product) {
    return { title: 'المنتج غير موجود' }
  }

  const description =
    product.description?.slice(0, 155) ||
    'باقة فاخرة من FLORÉ — هدية تُصمَّم حول لحظة واحدة.'
  const title = `${product.name} | FLORÉ Luxury`

  return {
    title: product.name,
    description,
    openGraph: {
      title,
      description,
      images: [{ url: product.image, alt: product.name }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [product.image],
    },
  }
}

export default async function ProductPage({ params }: ProductPageProps) {
  const product = await getProduct(params.id)
  if (!product) notFound()

  return <ProductDetailClient product={product} />
}
