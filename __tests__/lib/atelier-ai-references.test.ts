import { describe, expect, it } from 'vitest'
import { selectAtelierReferences } from '@/lib/atelier/ai-references'

const allowedHosts = ['images.unsplash.com', 'images.pexels.com', 'upload.wikimedia.org', 'cdn.flore.jo', 'z-cdn.chatglm.cn']

describe('selectAtelierReferences', () => {
  it('prioritizes a flower, greenery and container reference', () => {
    const references = selectAtelierReferences({
      flowers: [
        { url: 'https://images.unsplash.com/rose.jpg', label: 'Red rose', purpose: 'flower' },
        { url: 'https://images.unsplash.com/peony.jpg', label: 'Pink peony', purpose: 'flower' },
      ],
      greenery: [
        { url: 'https://cdn.flore.jo/eucalyptus.jpg', label: 'Eucalyptus', purpose: 'greenery' },
      ],
      container: {
        url: 'https://cdn.flore.jo/vase.jpg',
        label: 'Glass vase',
        purpose: 'container',
      },
    }, allowedHosts)

    expect(references.map((item) => item.purpose)).toEqual([
      'flower',
      'greenery',
      'container',
    ])
    expect(references).toHaveLength(3)
  })

  it('fills unused reference slots with additional flower varieties', () => {
    const references = selectAtelierReferences({
      flowers: [
        { url: 'https://images.unsplash.com/rose.jpg', label: 'Rose', purpose: 'flower' },
        { url: 'https://images.unsplash.com/peony.jpg', label: 'Peony', purpose: 'flower' },
        { url: 'https://images.unsplash.com/lily.jpg', label: 'Lily', purpose: 'flower' },
      ],
      greenery: [],
      container: null,
    }, allowedHosts)

    expect(references.map((item) => item.label)).toEqual(['Rose', 'Peony', 'Lily'])
  })

  it('rejects non-HTTPS and untrusted reference hosts', () => {
    const references = selectAtelierReferences({
      flowers: [
        { url: 'http://images.unsplash.com/rose.jpg', label: 'Insecure', purpose: 'flower' },
        { url: 'https://attacker.example/rose.jpg', label: 'Untrusted', purpose: 'flower' },
        { url: 'https://images.unsplash.com/real.jpg', label: 'Trusted', purpose: 'flower' },
      ],
      greenery: [],
      container: null,
    }, allowedHosts)

    expect(references).toEqual([
      {
        url: 'https://images.unsplash.com/real.jpg',
        label: 'Trusted',
        purpose: 'flower',
      },
    ])
  })

  it('accepts the existing FLORÉ flower image CDN', () => {
    const references = selectAtelierReferences({
      flowers: [{
        url: 'https://z-cdn.chatglm.cn/image-search-mcp/images-ppt/rose.jpg',
        label: 'Red rose',
        purpose: 'flower',
      }],
      greenery: [],
      container: null,
    }, allowedHosts)

    expect(references).toHaveLength(1)
    expect(references[0].url).toContain('z-cdn.chatglm.cn')
  })

  it('accepts approved Pexels and Wikimedia reference hosts', () => {
    const references = selectAtelierReferences({
      flowers: [{
        url: 'https://images.pexels.com/photos/11257587/pexels-photo-11257587.jpeg',
        label: 'Pittosporum',
        purpose: 'greenery',
      }],
      greenery: [],
      container: {
        url: 'https://upload.wikimedia.org/wikipedia/commons/0/07/ruscus.jpg',
        label: 'Ruscus',
        purpose: 'container',
      },
    }, allowedHosts)

    expect(references.map((item) => item.url)).toEqual([
      'https://images.pexels.com/photos/11257587/pexels-photo-11257587.jpeg',
      'https://upload.wikimedia.org/wikipedia/commons/0/07/ruscus.jpg',
    ])
  })

  it('deduplicates the same URL across ingredient categories', () => {
    const shared = 'https://images.unsplash.com/shared.jpg'
    const references = selectAtelierReferences({
      flowers: [{ url: shared, label: 'Rose', purpose: 'flower' }],
      greenery: [{ url: shared, label: 'Leaf', purpose: 'greenery' }],
      container: { url: shared, label: 'Vase', purpose: 'container' },
    }, allowedHosts)

    expect(references).toHaveLength(1)
    expect(references[0].purpose).toBe('flower')
  })
  it('keeps up to eight distinct selected references for multi-reference models', () => {
    const references = selectAtelierReferences({
      flowers: Array.from({ length: 6 }, (_, index) => ({
        url: `https://images.unsplash.com/flower-${index}.jpg`,
        label: `Flower ${index}`,
        purpose: 'flower' as const,
      })),
      greenery: [{
        url: 'https://images.pexels.com/greenery.jpg',
        label: 'Eucalyptus',
        purpose: 'greenery',
      }],
      container: {
        url: 'https://upload.wikimedia.org/vase.jpg',
        label: 'Ceramic vase',
        purpose: 'container',
      },
    }, allowedHosts)

    expect(references).toHaveLength(8)
    expect(references[0].purpose).toBe('flower')
    expect(references[1].purpose).toBe('greenery')
    expect(references[2].purpose).toBe('container')
    expect(new Set(references.map((item) => item.url)).size).toBe(8)
  })

})