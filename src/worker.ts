import { aiConfig } from './config/ai'

interface Env {
  AI_PROVIDER?: string
  AI: {
    run(
      model: string,
      input: {
        messages: Array<{ role: 'system' | 'user'; content: string }>
        temperature: number
        max_completion_tokens: number
        chat_template_kwargs: { enable_thinking: boolean }
        response_format?: { type: 'json_object' }
      },
    ): Promise<{
      response?: string
      choices?: Array<{ message?: { content?: string } }>
    }>
  }
  AI_MODEL: string
  OLLAMA_BASE_URL?: string
  OLLAMA_MODEL?: string
  ASSETS: { fetch(request: Request): Promise<Response> }
}

type AiRequest =
  | { type: 'dailyQuestion'; language: 'zh-CN' | 'en-US' }
  | { type: 'quickReplies'; language: 'zh-CN' | 'en-US'; question: string }
  | { type: 'comment'; language: 'zh-CN' | 'en-US'; question: string; thought: string }

const maxRequestBytes = 64 * 1024
const maxQuestionLength = 500
const maxThoughtLength = 12_000

class InvalidRequestError extends Error {}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

async function readJsonBody(request: Request): Promise<unknown> {
  const reader = request.body?.getReader()
  if (!reader) throw new InvalidRequestError('A request body is required.')

  const chunks: Uint8Array[] = []
  let totalBytes = 0

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    totalBytes += value.byteLength
    if (totalBytes > maxRequestBytes) {
      await reader.cancel()
      throw new InvalidRequestError('The request body is too large.')
    }
    chunks.push(value)
  }

  const body = new Uint8Array(totalBytes)
  let offset = 0
  for (const chunk of chunks) {
    body.set(chunk, offset)
    offset += chunk.byteLength
  }

  try {
    return JSON.parse(new TextDecoder().decode(body)) as unknown
  } catch {
    throw new InvalidRequestError('The request body must be valid JSON.')
  }
}

function validateRequest(value: unknown): AiRequest {
  if (typeof value !== 'object' || value === null)
    throw new InvalidRequestError('The request body must be an object.')

  const request = value as Record<string, unknown>
  if (request.language !== 'zh-CN' && request.language !== 'en-US')
    throw new InvalidRequestError('The language is not supported.')

  if (request.type === 'dailyQuestion')
    return { type: 'dailyQuestion', language: request.language }

  if (request.type === 'quickReplies') {
    if (typeof request.question !== 'string' || request.question.trim().length === 0 ||
        request.question.length > maxQuestionLength)
      throw new InvalidRequestError('The question is missing or too long.')

    return {
      type: 'quickReplies',
      language: request.language,
      question: request.question.trim(),
    }
  }

  if (request.type !== 'comment')
    throw new InvalidRequestError('The request type is not supported.')

  if (typeof request.question !== 'string' || request.question.trim().length === 0 ||
      request.question.length > maxQuestionLength)
    throw new InvalidRequestError('The question is missing or too long.')

  if (typeof request.thought !== 'string' || request.thought.trim().length === 0 ||
      request.thought.length > maxThoughtLength)
    throw new InvalidRequestError('The thought is missing or too long.')

  return {
    type: 'comment',
    language: request.language,
    question: request.question.trim(),
    thought: request.thought.trim(),
  }
}

function getUserMessage(request: AiRequest): string {
  if (request.type === 'dailyQuestion')
    return request.language === 'zh-CN'
      ? '请生成今天的生活问题。'
      : 'Please generate today’s everyday-life question.'

  if (request.type === 'quickReplies')
    return request.language === 'zh-CN'
      ? `题目：${request.question}`
      : `Question: ${request.question}`

  return request.language === 'zh-CN'
    ? `问题：${request.question}\n\n我的想法：${request.thought}`
    : `Question: ${request.question}\n\nMy thought: ${request.thought}`
}

function parseJsonObject(content: string): Record<string, unknown> {
  const jsonStart = content.indexOf('{')
  const jsonEnd = content.lastIndexOf('}')
  if (jsonStart < 0 || jsonEnd <= jsonStart)
    throw new Error('The model did not return a JSON object.')

  let parsed: unknown
  try {
    parsed = JSON.parse(content.slice(jsonStart, jsonEnd + 1)) as unknown
  } catch {
    throw new Error('The model returned invalid JSON.')
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed))
    throw new Error('The model response was not a JSON object.')
  return parsed as Record<string, unknown>
}

function parseQuickReplies(value: unknown, language: AiRequest['language']): string[] {
  if (!Array.isArray(value))
    throw new Error('The model response did not contain a replies array.')

  const replies: string[] = []
  const seen = new Set<string>()
  for (const candidate of value) {
    if (typeof candidate !== 'string') continue
    const reply = candidate.trim()
    const normalized = reply.normalize('NFKC').replace(/\s+/g, ' ').toLocaleLowerCase()
    const tooLong = language === 'zh-CN'
      ? Array.from(reply).length > 10
      : reply.split(/\s+/).length > 6
    if (!normalized || seen.has(normalized) || tooLong) continue

    seen.add(normalized)
    replies.push(reply)
    if (replies.length === 3) break
  }

  if (replies.length !== 3)
    throw new Error('The model must return three distinct quick replies.')
  return replies
}

function parseDailyContent(content: string, language: AiRequest['language']) {
  const parsed = parseJsonObject(content)
  const question = typeof parsed.question === 'string' ? parsed.question.trim() : ''
  if (!question || question.length > maxQuestionLength)
    throw new Error('The model must return a valid daily question.')

  return {
    question,
    quickReplies: parseQuickReplies(parsed.quickReplies, language),
  }
}

async function handleAiRequest(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST')
    return jsonResponse({ error: 'Method not allowed.' }, 405)

  const contentType = request.headers.get('Content-Type')
    ?.split(';', 1)[0]
    ?.trim()
    .toLowerCase()
  if (contentType !== 'application/json')
    return jsonResponse({ error: 'Content-Type must be application/json.' }, 415)

  let input: AiRequest
  try {
    input = validateRequest(await readJsonBody(request))
  } catch (error) {
    if (error instanceof InvalidRequestError)
      return jsonResponse({ error: error.message }, 400)
    throw error
  }

  const providerSetting = env.AI_PROVIDER ?? 'cloudflare'
  if (providerSetting !== 'ollama' && providerSetting !== 'cloudflare') {
    console.error(`Unsupported AI_PROVIDER: ${providerSetting}`)
    return jsonResponse({ error: 'The AI provider configuration is invalid.' }, 500)
  }
  const provider = providerSetting === 'ollama' ? 'Ollama' : 'Workers AI'

  try {
    const messages = [
      { role: 'system' as const, content: input.type === 'dailyQuestion'
        ? aiConfig.dailyQuestionPrompt[input.language]
        : input.type === 'quickReplies'
          ? aiConfig.quickRepliesPrompt[input.language]
          : aiConfig.systemPrompt[input.language] },
      { role: 'user' as const, content: getUserMessage(input) },
    ]

    let response: string | undefined
    if (providerSetting === 'ollama') {
      if (!env.OLLAMA_BASE_URL || !env.OLLAMA_MODEL)
        throw new Error('OLLAMA_BASE_URL and OLLAMA_MODEL are required when AI_PROVIDER is ollama.')

      const ollamaResponse = await fetch(`${env.OLLAMA_BASE_URL.replace(/\/+$/, '')}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: env.OLLAMA_MODEL,
          messages,
          stream: false,
          think: false,
          ...(input.type !== 'comment' ? { format: 'json' } : {}),
          options: { temperature: 1.0, num_predict: input.type === 'comment' ? 256 : 512 },
        }),
      })
      const result = await ollamaResponse.json() as {
        error?: string
        message?: { content?: string }
      }
      if (!ollamaResponse.ok)
        throw new Error(result.error || `Ollama returned HTTP ${ollamaResponse.status}.`)

      response = result.message?.content?.trim()
    } else {
      const result = await env.AI.run(env.AI_MODEL, {
        messages,
        temperature: 1.0,
        max_completion_tokens: input.type === 'comment' ? 256 : 512,
        chat_template_kwargs: { enable_thinking: false },
        ...(input.type !== 'comment'
          ? { response_format: { type: 'json_object' as const } }
          : {}),
      })
      response = result.choices?.[0]?.message?.content?.trim() || result.response?.trim()
    }

    if (!response) {
      console.error(`${provider} returned an empty response.`)
      return jsonResponse({ error: 'The AI service returned an empty response.' }, 502)
    }
    if (input.type === 'dailyQuestion')
      return jsonResponse(parseDailyContent(response, input.language))
    if (input.type === 'quickReplies')
      return jsonResponse({ quickReplies: parseQuickReplies(parseJsonObject(response).quickReplies, input.language) })

    return jsonResponse({ response })
  } catch (error) {
    console.error(`${provider} request failed.`, error)
    return jsonResponse({ error: 'The AI service is temporarily unavailable.' }, 502)
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname === '/api/ai')
      return handleAiRequest(request, env)

    return env.ASSETS.fetch(request)
  },
}
