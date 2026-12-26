import { toast } from 'sonner'

/**
 * Short confirmation for the single most important shop action (audit I-07).
 * Labels are passed in by the caller so the toast speaks the active language.
 */
export function notifyAddedToCart(addedLabel: string, viewCartLabel: string) {
  toast.success(addedLabel, {
    action: {
      label: viewCartLabel,
      onClick: () => {
        window.location.assign('/cart')
      },
    },
  })
}
