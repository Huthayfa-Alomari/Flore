import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface WishlistState {
  productIds: string[]
  toggle: (productId: string) => void
  has: (productId: string) => boolean
  clear: () => void
}

/**
 * Persisted local wishlist. Mirrors the cart store's two-line pattern so the
 * heart buttons on cards and product pages finally do something real,
 * without inventing new server surface or auth requirements.
 */
export const useWishlist = create<WishlistState>()(
  persist(
    (set, get) => ({
      productIds: [],
      toggle: (productId) => {
        const current = get().productIds
        set({
          productIds: current.includes(productId)
            ? current.filter((id) => id !== productId)
            : [...current, productId],
        })
      },
      has: (productId) => get().productIds.includes(productId),
      clear: () => set({ productIds: [] }),
    }),
    {
      name: 'flore-wishlist',
    }
  )
)
