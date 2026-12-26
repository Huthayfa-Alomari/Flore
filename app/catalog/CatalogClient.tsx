'use client'

import { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { Search, SlidersHorizontal, ChevronRight, ChevronLeft } from 'lucide-react'
import { ProductCard } from '@/components/catalog/ProductCard'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { categories, debounce } from '@/lib/utils'
import { useLanguage } from '@/lib/i18n/LanguageProvider'
import type { TranslationKey } from '@/lib/i18n/dictionaries'
import type { Product } from '@/types'

type SortOption = 'newest' | 'price_asc' | 'price_desc'

interface CatalogClientProps {
  products: Product[]
  total: number
  page: number
  pageSize: number
  category: string
  searchTerm: string
  sort: SortOption
}

/** Build the canonical catalog URL for the given filter state (clean, shareable, no dead params). */
function catalogUrl(
  state: { category: string; q: string; sort: SortOption; page: number },
  overrides: Partial<typeof state> = {}
) {
  const next = { ...state, ...overrides }
  const params = new URLSearchParams()
  if (next.category !== 'all') params.set('category', next.category)
  if (next.q) params.set('q', next.q)
  if (next.sort !== 'newest') params.set('sort', next.sort)
  if (next.page > 1) params.set('page', String(next.page))
  const qs = params.toString()
  return qs ? `/catalog?${qs}` : '/catalog'
}

export default function CatalogClient({
  products,
  total,
  page,
  pageSize,
  category,
  searchTerm,
  sort,
}: CatalogClientProps) {
  const router = useRouter()
  const [searchInput, setSearchInput] = useState(searchTerm)
  const { t } = useLanguage()

  // Keep the field in sync when the URL changes (e.g. browser back, category chips)
  useEffect(() => {
    setSearchInput(searchTerm)
  }, [searchTerm])

  const state = useMemo(
    () => ({ category, q: searchTerm, sort, page }),
    [category, searchTerm, sort, page]
  )

  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  const debouncedSearch = useMemo(
    () =>
      debounce((value: string) => {
        router.push(catalogUrl(state, { q: value, page: 1 }), { scroll: false })
      }, 350),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [router, state.category, state.sort]
  )

  const goToPage = (nextPage: number) => {
    router.push(catalogUrl(state, { page: nextPage }))
  }

  return (
    <div className="flore-catalog-page flore-container py-10 md:py-14">
      {/* Header */}
      <div className="text-center mb-10 md:mb-14">
        <p className="flore-eyebrow mb-4">{t('catalog.eyebrow')}</p>
        <h1 className="font-amiri text-4xl md:text-5xl font-bold text-flore-text-primary mb-4">
          {t('catalog.title')}
        </h1>
        <p className="text-flore-text-secondary max-w-2xl mx-auto leading-loose">
          {t('catalog.subtitle')}
        </p>
      </div>

      {/* Filters */}
      <div className="space-y-5 mb-10 md:mb-14">
        {/* Search — labeled for screen readers, not placeholder-only */}
        <div className="relative max-w-md mx-auto">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-flore-text-secondary pointer-events-none" aria-hidden="true" />
          <Input
            type="search"
            aria-label={t('catalog.searchLabel')}
            placeholder={t('catalog.searchPlaceholder')}
            value={searchInput}
            className="pr-12 rounded-full"
            onChange={(e) => {
              setSearchInput(e.target.value)
              debouncedSearch(e.target.value)
            }}
          />
        </div>

        {/* Category Tabs + Sort */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex flex-wrap justify-center gap-2">
            {categories.map((cat) => (
              <Button
                key={cat.id}
                variant={category === cat.id ? 'primary' : 'outline'}
                size="sm"
                aria-pressed={category === cat.id}
                onClick={() =>
                  router.push(catalogUrl(state, { category: cat.id, page: 1 }), { scroll: false })
                }
              >
                {t(`category.${cat.id}` as TranslationKey)}
              </Button>
            ))}
          </div>

          <div className="flex justify-center items-center gap-2 shrink-0">
            <SlidersHorizontal className="h-4 w-4 text-flore-text-secondary" aria-hidden="true" />
            <select
              value={sort}
              onChange={(e) =>
                router.push(catalogUrl(state, { sort: e.target.value as SortOption, page: 1 }), { scroll: false })
              }
              className="min-h-11 bg-flore-card border border-flore-border rounded-full px-4 py-2 text-sm text-flore-text-primary cursor-pointer transition-colors duration-200 hover:border-flore-sage focus:outline-none focus:ring-4 focus:ring-flore-primary/10"
              aria-label={t('catalog.sortLabel')}
            >
              <option value="newest">{t('catalog.sort.newest')}</option>
              <option value="price_asc">{t('catalog.sort.priceAsc')}</option>
              <option value="price_desc">{t('catalog.sort.priceDesc')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Products Grid */}
      {products.length > 0 ? (
        <>
          <p className="text-center text-sm text-flore-text-secondary mb-6" role="status">
            {total > pageSize
              ? t('catalog.resultsPaged', { count: total, page, pages: totalPages })
              : t('catalog.results', { count: total })}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <nav className="mt-12 flex items-center justify-center gap-2" aria-label={t('catalog.pagination')}>
              <Button
                variant="outline"
                size="icon"
                aria-label={t('catalog.prevPage')}
                disabled={page <= 1}
                onClick={() => goToPage(page - 1)}
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              {Array.from({ length: totalPages }, (_, index) => index + 1)
                // Compact window around the current page
                .filter(
                  (p) =>
                    p === 1 ||
                    p === totalPages ||
                    Math.abs(p - page) <= 1
                )
                .map((p, index, arr) => (
                  <span key={p} className="flex items-center gap-2">
                    {index > 0 && p - arr[index - 1] > 1 && (
                      <span className="text-flore-text-secondary" aria-hidden="true">…</span>
                    )}
                    <Button
                      variant={p === page ? 'primary' : 'outline'}
                      size="sm"
                      aria-label={t('catalog.pageLabel', { page: p })}
                      aria-current={p === page ? 'page' : undefined}
                      onClick={() => goToPage(p)}
                    >
                      <span className="flore-price">{p}</span>
                    </Button>
                  </span>
                ))}
              <Button
                variant="outline"
                size="icon"
                aria-label={t('catalog.nextPage')}
                disabled={page >= totalPages}
                onClick={() => goToPage(page + 1)}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </Button>
            </nav>
          )}
        </>
      ) : (
        <div className="text-center py-20">
          <div className="bg-flore-subtle rounded-full h-20 w-20 mx-auto mb-6 flex items-center justify-center">
            <Search className="h-8 w-8 text-flore-primary" aria-hidden="true" />
          </div>
          <h2 className="font-amiri text-2xl font-bold text-flore-text-primary mb-2">
            {t('catalog.empty.title')}
          </h2>
          <p className="text-flore-text-secondary mb-6">
            {t('catalog.empty.text')}
          </p>
          <Button
            variant="outline"
            onClick={() => router.push('/catalog', { scroll: false })}
          >
            {t('catalog.empty.reset')}
          </Button>
        </div>
      )}
    </div>
  )
}
