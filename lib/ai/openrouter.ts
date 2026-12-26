// Unified AI provider via OpenRouter. Never expose provider errors or credentials to clients.
import { conciergeSystemPrompt } from './prompts'
import { catalogToolDefinitions } from './catalog-tools'

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions'
const MODEL = process.env.OPENROUTER_CHAT_MODEL || 'anthropic/claude-3.5-sonnet'

type ChatMessage = { role: 'user' | 'assistant'; content: string }
type ToolCall = {
  id: string
  type: 'function'
  function: { name: string; arguments: string }
}
type ProviderMessage = {
  role: 'assistant'
  content?: string | null
  tool_calls?: ToolCall[]
}
type ToolExecutor = (name: string, args: unknown) => Promise<unknown>

async function requestCompletion(messages: Array<Record<string, unknown>>, useTools: boolean) {
  const apiKey = process.env.OPENROUTER_API_KEY
  if (!apiKey || apiKey.startsWith('sk-or-v1-...')) {
    throw new Error('AI provider is not configured')
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 25_000)
  try {
    const response = await fetch(OPENROUTER_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'https://flore.jo',
        'X-Title': 'FLORÉ Luxury',
      },
      body: JSON.stringify({
        model: MODEL,
        messages,
        ...(useTools ? { tools: catalogToolDefinitions, tool_choice: 'auto' } : { tool_choice: 'none' }),
        max_tokens: 700,
        temperature: 0.35,
      }),
    })

    if (!response.ok) throw new Error(`OpenRouter request failed with status ${response.status}`)
    const data = await response.json() as {
      choices?: Array<{ message?: ProviderMessage }>
    }
    const message = data?.choices?.[0]?.message
    if (!message) throw new Error('AI provider returned an empty response')
    return message
  } finally {
    clearTimeout(timeout)
  }
}

export async function chatWithAI(messages: ChatMessage[], executeTool: ToolExecutor) {
  const conversation: Array<Record<string, unknown>> = [
    { role: 'system', content: conciergeSystemPrompt },
    ...messages,
  ]

  // Two bounded tool rounds, followed by one final answer with tools disabled.
  for (let round = 0; round < 3; round += 1) {
    const assistantMessage = await requestCompletion(conversation, round < 2)
    const toolCalls = assistantMessage.tool_calls || []

    if (toolCalls.length === 0 || round === 2) {
      const content = assistantMessage.content
      if (typeof content !== 'string' || !content.trim()) {
        throw new Error('AI provider returned an empty response')
      }
      return content.trim()
    }

    conversation.push(assistantMessage)
    for (const [index, call] of toolCalls.entries()) {
      let result: unknown
      if (index >= 3) {
        result = { error: 'Tool call limit reached for this response.' }
      } else {
        try {
          const args: unknown = JSON.parse(call.function.arguments)
          result = await executeTool(call.function.name, args)
        } catch {
          result = { error: 'The requested catalog lookup could not be completed.' }
        }
      }

      conversation.push({
        role: 'tool',
        tool_call_id: call.id,
        content: JSON.stringify(result),
      })
    }
  }

  throw new Error('AI tool loop ended unexpectedly')
}
