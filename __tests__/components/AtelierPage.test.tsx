import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'

// ─────────────────────────────────────────────────────────────
// Fixture data — mirrors the Supabase tables the Atelier reads.
// ─────────────────────────────────────────────────────────────

const FLOWERS = [
  { id: 'f1', name: 'Red Rose', name_ar: 'وردة حمراء', price: 8, image: null, color: '#e11d48', in_stock: true },
  { id: 'f2', name: 'White Rose', name_ar: 'وردة بيضاء', price: 6, image: null, color: '#f8fafc', in_stock: true },
  { id: 'f3', name: 'Pink Peony', name_ar: 'بيونيا وردية', price: 10, image: null, color: '#ff6b9d', in_stock: true },
]

const GREENERY = [
  { id: 'g1', name: 'Eucalyptus', name_ar: 'أوكاليبتوس', price: 2, image: null, in_stock: true },
  { id: 'g2', name: 'Ruscus', name_ar: 'روسكس', price: 1.5, image: null, in_stock: true },
]

const CONTAINERS = [
  { id: 'c-vase', name: 'Glass Vase', name_ar: 'مزهرية زجاجية', price: 7, image: null, in_stock: true, container_type: 'glass_vase' as const },
  { id: 'c-wrap', name: 'Bouquet Wrap', name_ar: 'تغليف باقة', price: 0, image: null, in_stock: true, container_type: 'wrap' as const },
  { id: 'c-basket', name: 'Wicker Basket', name_ar: 'سلة خوص', price: 12, image: null, in_stock: true, container_type: 'basket' as const },
  { id: 'c-box', name: 'Luxury Box', name_ar: 'صندوق فاخر', price: 15, image: null, in_stock: true, container_type: 'luxury_box' as const },
]

const SIZES = [
  { id: 's1', key: 'petite', label_ar: 'صغيرة', desc_ar: 'لمسة لطيفة', stem_count: 10, price_multiplier: 1.0 },
  { id: 's2', key: 'classic', label_ar: 'كلاسيكية', desc_ar: 'الخيار الأمثل', stem_count: 20, price_multiplier: 1.5 },
  { id: 's3', key: 'grand', label_ar: 'كبيرة', desc_ar: 'حضور فاخر', stem_count: 35, price_multiplier: 2.2 },
  { id: 's4', key: 'luxury', label_ar: 'فاخرة', desc_ar: 'تجربة كاملة', stem_count: 50, price_multiplier: 3.0 },
]

const TABLES: Record<string, unknown[]> = {
  flower_types: FLOWERS,
  greenery_options: GREENERY,
  vase_options: CONTAINERS,
  bouquet_sizes: SIZES,
}

// ─────────────────────────────────────────────────────────────
// Mocks
// ─────────────────────────────────────────────────────────────

vi.mock('@/lib/supabase/client', () => {
  function chainFor(table: string) {
    const rows = (TABLES as Record<string, unknown[]>)[table] || []
    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: () => chain,
      order: () => Promise.resolve({ data: rows, error: null }),
    }
    return chain
  }

  return {
    createClient: () => ({
      from: (table: string) => chainFor(table),
    }),
  }
})

import AtelierPage from '@/app/atelier/page'
import { useCart } from '@/lib/store/cart-store'
import { LanguageProvider } from '@/lib/i18n/LanguageProvider'

function clickNext() {
  // Both the desktop nav row and the mobile sticky bar render a Next
  // button; the first in DOM order is the desktop one.
  const nextButtons = screen.getAllByRole('button', { name: /التالي/ })
  expect(nextButtons.length).toBeGreaterThan(0)
  fireEvent.click(nextButtons[0])
}

function totalFromCard() {
  const el = screen.getByTestId('atelier-total-desktop')
  return (el.textContent || '').trim()
}

beforeEach(() => {
  useCart.setState({ items: [] })
  window.localStorage.clear()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

// ─────────────────────────────────────────────────────────────
// Tests
// ─────────────────────────────────────────────────────────────

describe('AtelierPage', () => {
  it('renders the guided five-step flow in Arabic by default', async () => {
    render(<AtelierPage />)

    // Loading resolves into the first step
    expect(await screen.findByText('اختر زهورك')).toBeInTheDocument()

    // Stepper labels are present (they also appear in the summary rows)
    expect(screen.getAllByText('الزهور').length).toBeGreaterThan(0)
    expect(screen.getAllByText('الأخضرية').length).toBeGreaterThan(0)
    expect(screen.getAllByText('الوعاء').length).toBeGreaterThan(0)
    expect(screen.getAllByText('الحجم').length).toBeGreaterThan(0)
    expect(screen.getAllByText('الإهداء').length).toBeGreaterThan(0)

    // Summary card is present with the illustrative CTA
    expect(screen.getByText('اختياراتك')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /اعرضني باقتي/ })).toBeInTheDocument()
  })

  it('blocks advancing from step 1 until a flower is chosen', async () => {
    render(<AtelierPage />)

    expect(await screen.findByText('اختر زهورك')).toBeInTheDocument()

    clickNext()

    // Still on the first step; the next step's heading never appears
    expect(screen.getByText('اختر زهورك')).toBeInTheDocument()
    expect(screen.queryByText('أضف الأخضرية')).not.toBeInTheDocument()
  })

  it('walks the full journey and prices with the server formula (subtotal × size multiplier)', async () => {
    render(<AtelierPage />)

    expect(await screen.findByText('اختر زهورك')).toBeInTheDocument()

    // 1) Ten red roses exactly fill the Petite size selected later.
    const increaseRoses = screen.getByRole('button', { name: 'زيادة كمية وردة حمراء' })
    for (let i = 0; i < 10; i++) fireEvent.click(increaseRoses)
    await waitFor(() => expect(totalFromCard()).toBe('120.00'))

    // 2) One eucalyptus: (80 + 2) × 1.5 = 123.00
    clickNext()
    expect(await screen.findByText('أضف الأخضرية')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'زيادة كمية أوكاليبتوس' }))
    await waitFor(() => expect(totalFromCard()).toBe('123.00'))

    // 3) Glass vase container: (80 + 2 + 7) × 1.5 = 133.50
    clickNext()
    expect(await screen.findByText('اختر الوعاء')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /مزهرية زجاجية/ }))
    await waitFor(() => expect(totalFromCard()).toBe('133.50'))

    // 4) Petite size ×1.0: 80 + 2 + 7 = 89.00
    clickNext()
    expect(await screen.findByText('اختر الحجم')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /صغيرة/ }))
    await waitFor(() => expect(totalFromCard()).toBe('89.00'))

    // 5) Gift message, then add to cart
    clickNext()
    expect(await screen.findByText('كرت الإهداء')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('رسالة الإهداء'), {
      target: { value: 'مبروك' },
    })

    const addButtons = screen.getAllByRole('button', { name: /أضف لهديتك/ })
    fireEvent.click(addButtons[0])

    await waitFor(() => {
      const items = useCart.getState().items
      expect(items).toHaveLength(1)

      const item = items[0]
      // The client estimate equals the server's recompute:
      // (10×8 + 1×2 + 7) × 1.0
      expect(item.product.price).toBe(89)
      expect(item.product.currency).toBe('JOD')
      expect(item.bouquetSelection?.sizeKey).toBe('petite')

      // The unified container travels through vaseId — the field the
      // orders route prices and validates. wrapId is never used.
      expect(item.bouquetSelection?.vaseId).toBe('c-vase')
      expect(item.bouquetSelection?.wrapId).toBeNull()

      expect(item.bouquetSelection?.flowers).toEqual([{ id: 'f1', qty: 10 }])
      expect(item.bouquetSelection?.greenery).toEqual([{ id: 'g1', qty: 1 }])
      expect(item.customization?.message).toBe('مبروك')
    })

    // Back-navigation keeps selections (petite + flowers intact)
    const backButtons = screen.getAllByRole('button', { name: /السابق/ })
    fireEvent.click(backButtons[0])
    expect(await screen.findByText('اختر الحجم')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /صغيرة/ })).toHaveAttribute('aria-pressed', 'true')
    expect(totalFromCard()).toBe('89.00')
  })

  it('prevents advancing when the selected size and flower stem count do not match', async () => {
    render(<AtelierPage />)

    expect(await screen.findByText('اختر زهورك')).toBeInTheDocument()

    const increaseRoses = screen.getByRole('button', { name: 'زيادة كمية وردة حمراء' })
    for (let i = 0; i < 9; i++) fireEvent.click(increaseRoses)

    clickNext()
    expect(await screen.findByText('أضف الأخضرية')).toBeInTheDocument()
    clickNext()
    expect(await screen.findByText('اختر الوعاء')).toBeInTheDocument()
    clickNext()
    expect(await screen.findByText('اختر الحجم')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /صغيرة/ }))
    clickNext()

    expect(screen.getByText('اختر الحجم')).toBeInTheDocument()
    expect(screen.queryByText('كرت الإهداء')).not.toBeInTheDocument()
    expect(screen.getAllByText(/أضف 1 ساقاً/).length).toBeGreaterThan(0)
  })

  it('caps quantities at the API limit of 20 stems per type', async () => {
    render(<AtelierPage />)

    expect(await screen.findByText('اختر زهورك')).toBeInTheDocument()

    // 21 clicks: the 21st is refused by the client cap (max 20)
    const increase = screen.getByRole('button', { name: 'زيادة كمية وردة حمراء' })
    for (let i = 0; i < 21; i++) {
      fireEvent.click(increase)
    }

    // The quantity badge and the stepper counter both show exactly 20, never 21
    await waitFor(() => {
      expect(screen.getAllByText('20').length).toBeGreaterThanOrEqual(2)
    })
    expect(screen.queryByText('21')).not.toBeInTheDocument()
  })

  it('shows the AI quota-exhausted state after the server refuses a generation', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: false,
          json: async () => ({ error: 'انتهت المحاولات', remaining: 0 }),
        })
      )
    )

    render(<AtelierPage />)

    await screen.findByText('اختر زهورك')

    const increaseRoses = screen.getByRole('button', { name: 'زيادة كمية وردة حمراء' })
    for (let i = 0; i < 20; i++) fireEvent.click(increaseRoses)
    fireEvent.click(screen.getByRole('button', { name: /اعرضني باقتي/ }))

    await waitFor(() => {
      // Quota text switches to the exhausted copy
      expect(screen.getAllByText('انتهت معاينات اليوم — نراك غداً.').length).toBeGreaterThan(0)
    })

    const cta = screen.getAllByRole('button', { name: /اعرضني باقتي|إعادة المحاولة/ })[0]
    expect(cta).toBeDisabled()
  })

  it('renders the realistic AI image on success and invalidates it on selection change', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: async () => ({ imageUrl: 'https://example.com/preview.jpg', remaining: 4 }),
        })
      )
    )

    render(<AtelierPage />)

    await screen.findByText('اختر زهورك')

    const increaseRoses = screen.getByRole('button', { name: 'زيادة كمية وردة حمراء' })
    for (let i = 0; i < 20; i++) fireEvent.click(increaseRoses)
    fireEvent.click(screen.getByRole('button', { name: /اعرضني باقتي/ }))

    const image = await screen.findByAltText('معاينة بالذكاء الاصطناعي لباقتك المخصصة')
    expect(image).toBeInTheDocument()

    // The AI badge distinguishes the realistic preview
    expect(screen.getAllByText('معاينة AI').length).toBeGreaterThan(0)

    // Changing a selection invalidates the generated preview — it is
    // never left showing a stale or fake image
    fireEvent.click(screen.getByRole('button', { name: 'زيادة كمية وردة حمراء' }))
    await waitFor(() => {
      expect(screen.queryByAltText('معاينة بالذكاء الاصطناعي لباقتك المخصصة')).not.toBeInTheDocument()
    })
  })

  it('switches to English LTR when the saved preference says so', async () => {
    window.localStorage.setItem('flore-lang', 'en')

    function Wrapper({ children }: { children: ReactNode }) {
      return <LanguageProvider>{children}</LanguageProvider>
    }

    render(<AtelierPage />, { wrapper: Wrapper })

    expect(await screen.findByText('Choose your flowers')).toBeInTheDocument()

    // The provider flips the document direction for English
    await waitFor(() => {
      expect(document.documentElement.dir).toBe('ltr')
    })

    expect(screen.getByText('Design your own bouquet')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Show me my bouquet/ })).toBeInTheDocument()
  })
})
