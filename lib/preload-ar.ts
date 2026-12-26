/**
 * Preload-on-intent for the AR experience (audit I-32).
 * Hovering or focusing an AR entry point warms the model-viewer module so
 * the first modal open feels instant on mobile networks.
 */
export function preloadARViewer() {
  if (typeof window === 'undefined') return
  if (!customElements.get('model-viewer')) {
    void import('@google/model-viewer')
  }
}
