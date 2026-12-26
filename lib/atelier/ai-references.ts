export type AtelierReferencePurpose = 'flower' | 'greenery' | 'container'

export type AtelierReferenceCandidate = {
  url: string | null
  label: string
  purpose: AtelierReferencePurpose
}

export type AtelierReference = {
  url: string
  label: string
  purpose: AtelierReferencePurpose
}

function isAllowedHttpsImage(urlValue: string, allowedHosts: string[]) {
  try {
    const url = new URL(urlValue)
    if (url.protocol !== 'https:' || url.username || url.password) return false
    if (url.port && url.port !== '443') return false

    const hostname = url.hostname.toLowerCase()
    return allowedHosts.some((allowedHost) => {
      const normalized = allowedHost.trim().toLowerCase()
      return normalized.length > 0 && (
        hostname === normalized || hostname.endsWith(`.${normalized}`)
      )
    })
  } catch {
    return false
  }
}

/**
 * Keep the reference set small and intentional:
 * one flower, one greenery and one container image when available.
 * Remaining slots are filled with other selected flower references.
 */
export function selectAtelierReferences(
  input: {
    flowers: AtelierReferenceCandidate[]
    greenery: AtelierReferenceCandidate[]
    container?: AtelierReferenceCandidate | null
  },
  allowedHosts: string[],
  maxReferences = 3
): AtelierReference[] {
  const firstValid = (items: AtelierReferenceCandidate[]) =>
    items.find((item) => item.url && isAllowedHttpsImage(item.url, allowedHosts))

  const primary = [
    firstValid(input.flowers),
    firstValid(input.greenery),
    input.container?.url && isAllowedHttpsImage(input.container.url, allowedHosts)
      ? input.container
      : undefined,
  ].filter((item): item is AtelierReferenceCandidate => Boolean(item))

  const remainingFlowers = input.flowers.filter((item) =>
    item.url &&
    isAllowedHttpsImage(item.url, allowedHosts) &&
    !primary.some((selected) => selected.url === item.url)
  )
  const remainingGreenery = input.greenery.filter((item) =>
    item.url &&
    isAllowedHttpsImage(item.url, allowedHosts) &&
    !primary.some((selected) => selected.url === item.url)
  )

  const seen = new Set<string>()
  return [...primary, ...remainingFlowers, ...remainingGreenery]
    .filter((item): item is AtelierReferenceCandidate & { url: string } => {
      if (!item.url || seen.has(item.url)) return false
      seen.add(item.url)
      return true
    })
    .slice(0, Math.max(0, Math.min(3, maxReferences)))
    .map(({ url, label, purpose }) => ({ url, label, purpose }))
}
