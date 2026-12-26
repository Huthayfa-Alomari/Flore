# FLORÉ Atelier image generation providers

## Preferred provider: Black Forest Labs FLUX.2

Set the following Vercel **Preview** environment variable to enable native multi-reference editing:

- `BFL_API_KEY`: API key from Black Forest Labs.
- `ATELIER_FLUX2_ENDPOINT` (optional): defaults to `https://api.bfl.ai/v1/flux-2-pro`. Use a documented FLUX.2 endpoint only.

The route sends up to eight selected, category-labelled HTTPS image references as `input_image` through `input_image_8`, polls the task URL returned by BFL, downloads the generated image, normalizes it, and stores it in the existing `atelier-previews` bucket.

FLUX.2 is the primary provider because its official API documents multi-reference image editing. The provider validates the API and polling hosts, enforces a timeout, and rejects non-image or oversized results.

## Secondary provider: OpenRouter

If FLUX.2 is not configured or fails, the existing OpenRouter image model is attempted:

- `OPENROUTER_API_KEY`
- `OPENROUTER_IMAGE_MODEL` (defaults to the existing Gemini image model)

The OpenRouter provider receives the same selected references, up to eight. Verify that the configured model/provider combination supports image editing and image output before enabling it for customers.

## Deliberate quality gate

Pollinations has been removed as a customer-facing fallback. If the configured providers fail, the endpoint returns an error instead of displaying an unpredictable image or a third-party watermark.

## Reference selection and limitations

- The reference selector prioritizes one selected flower, one greenery item, and the selected container, then fills remaining slots with other selected flower/greenery references, up to eight.
- FLUX.2's multi-reference support improves visual guidance; it does not guarantee exact stem counts, exact inventory identity, or perfect preservation of every cultivar.
- Database validation remains authoritative for selected item IDs, availability, quantities, size and pricing.
- Before production, run a controlled comparison with five distinct flower varieties, one greenery reference and one container reference. Inspect output quality, item fidelity, composition, latency and provider cost.
- Configure and test credentials in Preview first. No Production environment change is part of this code change.
