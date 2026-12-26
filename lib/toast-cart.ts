import { toast } from 'sonner'

/**
 * Short Arabic confirmation for the single most important shop action.
 * Mirrors audit I-07: add-to-cart used to mutate the store silently.
 */
export function notifyAddedToCart(productName: string) {
  toast.success(`أُضيف «${productName}» إلى سلة المشتريات`, {
    action: {
      label: 'عرض السلة',
      onClick: () => {
        window.location.assign('/cart')
      },
    },
  })
}
