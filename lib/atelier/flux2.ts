const BFL_API_BASE = 'https://api.bfl.ai'
const MAX_REFERENCES = 8

type Flux2Response = {
  id?: string
  polling_url?: string
  status?: string
  result?: { sample?: string }
  error?: string
}

function isHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password
  } catch {
    return false
  }
}

async function readJson(response: Response): Promise<Flux2Response> {
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(`FLUX.2 request failed with status ${response.status}`)
  }
  return data as Flux2Response
}

/**
 * FLUX.2 native multi-reference image editing.
 * The first selected reference is the composition anchor; the remaining
 * references identify the selected flower varieties, foliage and vessel.
 */
export async function generateWithFlux2(
  prompt: string,
  references: Array<{ url: string; label: string; purpose: string }>,
  options: {
    apiKey: string
    endpoint?: string
    timeoutMs?: number
    fetchImpl?: typeof fetch
  }
): Promise<Buffer> {
  const fetchImpl = options.fetchImpl || fetch
  const endpoint = options.endpoint || process.env.ATELIER_FLUX2_ENDPOINT || `${BFL_API_BASE}/v1/flux-2-pro`
  const endpointUrl = new URL(endpoint)
  if (endpointUrl.protocol !== 'https:' || endpointUrl.hostname !== 'api.bfl.ai') {
    throw new Error('Invalid FLUX.2 API endpoint')
  }
  if (!options.apiKey || options.apiKey.includes('...')) {
    throw new Error('FLUX.2 API key is not configured')
  }

  const selected = references.slice(0, MAX_REFERENCES)
  if (selected.length === 0) throw new Error('At least one reference image is required')

  const payload: Record<string, string | number> = {
    prompt,
    width: 1024,
    height: 1280,
    output_format: 'jpeg',
    safety_tolerance: 2,
  }
  selected.forEach((reference, index) => {
    payload[index === 0 ? 'input_image' : `input_image_${index + 1}`] = reference.url
  })

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs || 42_000)
  try {
    const createResponse = await fetchImpl(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        accept: 'application/json',
        'x-key': options.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })
    const created = await readJson(createResponse)
    if (!created.id || !created.polling_url || !isHttpsUrl(created.polling_url)) {
      throw new Error('FLUX.2 returned an invalid task response')
    }

    const pollingUrl = new URL(created.polling_url)
    if (pollingUrl.hostname !== 'api.bfl.ai') {
      throw new Error('FLUX.2 returned an untrusted polling URL')
    }

    const deadline = Date.now() + (options.timeoutMs || 42_000)
    let sampleUrl: string | undefined
    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 900))
      const pollResponse = await fetchImpl(pollingUrl.toString(), {
        method: 'GET',
        signal: controller.signal,
        headers: { accept: 'application/json', 'x-key': options.apiKey },
      })
      const result = await readJson(pollResponse)
      const candidateSample = result.result?.sample
      if (result.status === 'Ready' && isHttpsUrl(candidateSample)) {
        sampleUrl = candidateSample
        break
      }
      if (result.status === 'Error' || result.status === 'Failed') {
        throw new Error(result.error || 'FLUX.2 generation failed')
      }
    }
    if (!sampleUrl) throw new Error('FLUX.2 generation timed out')

    const imageResponse = await fetchImpl(sampleUrl, {
      method: 'GET',
      signal: controller.signal,
      headers: { accept: 'image/*' },
    })
    const contentType = imageResponse.headers.get('content-type') || ''
    if (!imageResponse.ok || !contentType.startsWith('image/')) {
      throw new Error('FLUX.2 returned an invalid image')
    }
    const buffer = Buffer.from(await imageResponse.arrayBuffer())
    if (!buffer.length || buffer.length > 12 * 1024 * 1024) {
      throw new Error('FLUX.2 image size is invalid')
    }
    return buffer
  } finally {
    clearTimeout(timeout)
  }
}
