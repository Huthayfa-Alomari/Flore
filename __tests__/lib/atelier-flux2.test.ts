import { describe, expect, it, vi } from 'vitest'
import { generateWithFlux2 } from '@/lib/atelier/flux2'

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

describe('generateWithFlux2', () => {
  it('sends up to eight selected images as distinct FLUX.2 references and downloads the result', async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(jsonResponse({
        id: 'task-1',
        polling_url: 'https://api.bfl.ai/v1/get_result?id=task-1',
      }))
      .mockResolvedValueOnce(jsonResponse({
        status: 'Ready',
        result: { sample: 'https://cdn.example.com/result.jpg' },
      }))
      .mockResolvedValueOnce(new Response(new Uint8Array([1, 2, 3]), {
        headers: { 'content-type': 'image/jpeg' },
      }))

    const references = Array.from({ length: 10 }, (_, index) => ({
      url: `https://images.example.com/ref-${index + 1}.jpg`,
      label: `Reference ${index + 1}`,
      purpose: index === 0 ? 'flower' : 'greenery',
    }))

    const result = await generateWithFlux2('Create a luxury bouquet', references, {
      apiKey: 'test-key',
      fetchImpl: fetchImpl as typeof fetch,
      timeoutMs: 3_000,
    })

    expect(result).toEqual(Buffer.from([1, 2, 3]))
    const request = JSON.parse(fetchImpl.mock.calls[0][1].body as string)
    expect(request.input_image).toBe(references[0].url)
    expect(request.input_image_8).toBe(references[7].url)
    expect(request.input_image_9).toBeUndefined()
    expect(fetchImpl).toHaveBeenCalledTimes(3)
  })

  it('rejects an untrusted polling URL', async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(jsonResponse({
      id: 'task-1',
      polling_url: 'https://attacker.example/poll',
    }))

    await expect(generateWithFlux2('prompt', [{
      url: 'https://images.example.com/rose.jpg',
      label: 'Rose',
      purpose: 'flower',
    }], {
      apiKey: 'test-key',
      fetchImpl: fetchImpl as typeof fetch,
      timeoutMs: 1_000,
    })).rejects.toThrow('untrusted polling URL')
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('rejects a non-BFL endpoint', async () => {
    await expect(generateWithFlux2('prompt', [{
      url: 'https://images.example.com/rose.jpg',
      label: 'Rose',
      purpose: 'flower',
    }], {
      apiKey: 'test-key',
      endpoint: 'https://attacker.example/generate',
      fetchImpl: vi.fn() as typeof fetch,
    })).rejects.toThrow('Invalid FLUX.2 API endpoint')
  })
})
