import { aiConfig } from './config/ai'

interface Env {
  AI: {
    run(
      model: string,
      input: {
        messages: Array<{ role: 'system' | 'user'; content: string }>
        temperature: number
        max_completion_tokens: number
        chat_template_kwargs: { enable_thinking: boolean }
      },
    ): Promise<{
      response?: string
      choices?: Array<{ message?: { content?: string } }>
    }>
  }
  AI_MODEL: string
  ASSETS: { fetch(request: Request): Promise<Response> }
}

type AiRequest =
  | { type: 'dailyQuestion'; language: 'zh-CN' | 'en-US' }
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

  return request.language === 'zh-CN'
    ? `问题：${request.question}\n\n我的想法：${request.thought}`
    : `Question: ${request.question}\n\nMy thought: ${request.thought}`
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

  try {
    const result = await env.AI.run(env.AI_MODEL, {
      messages: [
        { role: 'system', content: input.type === 'dailyQuestion'
          ? aiConfig.dailyQuestionPrompt[input.language]
          : aiConfig.systemPrompt[input.language] },
        { role: 'user', content: getUserMessage(input) },
      ],
      temperature: 0.85,
      max_completion_tokens: 256,
      chat_template_kwargs: { enable_thinking: false },
    })

    const response = result.choices?.[0]?.message?.content?.trim() || result.response?.trim()
    if (!response) {
      console.error('Workers AI returned an empty response.')
      return jsonResponse({ error: 'The AI service returned an empty response.' }, 502)
    }
    return jsonResponse({ response })
  } catch (error) {
    console.error('Workers AI request failed.', error)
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
