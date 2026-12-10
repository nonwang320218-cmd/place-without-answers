import { aiConfig } from '../config/ai'
import type { Language } from '../composables/useLanguage'

interface AiResponse {
  response?: string
  question?: unknown
  quickReplies?: unknown
}

class AiRequestError extends Error {}

export interface DailyContent {
  question: string
  quickReplies: string[]
}

type AiRequest =
  | { type: 'dailyQuestion'; language: Language }
  | { type: 'quickReplies'; language: Language; question: string }
  | { type: 'comment'; language: Language; question: string; thought: string }

interface AiErrors {
  timeout: string
  connection: string
  http: (status: number) => string
  empty: string
  invalidQuickReplies: string
  unknown: string
}

async function requestAiResponse(
  request: AiRequest,
  errors: AiErrors,
): Promise<AiResponse> {
  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), aiConfig.timeoutMs)

  try {
    let response: Response
    try {
      response = await fetch(aiConfig.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify(request),
      })
    } catch (error) {
      if (controller.signal.aborted) throw new AiRequestError(errors.timeout)
      if (error instanceof TypeError) throw new AiRequestError(errors.connection)
      throw new AiRequestError(errors.unknown)
    }

    if (!response.ok) throw new AiRequestError(errors.http(response.status))

    return await response.json() as AiResponse
  } catch (error) {
    if (controller.signal.aborted) throw new AiRequestError(errors.timeout)
    if (error instanceof AiRequestError) throw error
    throw new AiRequestError(errors.unknown)
  } finally {
    window.clearTimeout(timeoutId)
  }
}

async function requestModelResponse(
  request: AiRequest,
  errors: AiErrors,
): Promise<string> {
  const data = await requestAiResponse(request, errors)
  const content = data.response?.trim()
  if (!content) throw new AiRequestError(errors.empty)
  return content
}

function validateQuickReplies(
  value: unknown,
  language: Language,
  errors: AiErrors,
): string[] {
  if (!Array.isArray(value) || value.length !== 3 ||
      !value.every((reply): reply is string => typeof reply === 'string' && reply.trim().length > 0))
    throw new AiRequestError(errors.invalidQuickReplies)

  const replies = value.map((reply) => reply.trim())
  const normalized = replies.map((reply) =>
    reply.normalize('NFKC').replace(/\s+/g, ' ').toLocaleLowerCase(),
  )
  const tooLong = replies.some((reply) => language === 'zh-CN'
    ? Array.from(reply).length > 10
    : reply.split(/\s+/).length > 6,
  )
  if (new Set(normalized).size !== 3 || tooLong)
    throw new AiRequestError(errors.invalidQuickReplies)

  return replies
}

export async function requestDailyContent(
  language: Language,
  errors: AiErrors,
): Promise<DailyContent> {
  const data = await requestAiResponse({ type: 'dailyQuestion', language }, errors)
  const question = typeof data.question === 'string' ? data.question.trim() : ''
  if (!question) throw new AiRequestError(errors.empty)

  return {
    question,
    quickReplies: validateQuickReplies(data.quickReplies, language, errors),
  }
}

export function requestComment(
  question: string,
  thought: string,
  language: Language,
  errors: AiErrors,
): Promise<string> {
  return requestModelResponse(
    { type: 'comment', language, question, thought },
    errors,
  )
}

export async function requestQuickReplies(
  question: string,
  language: Language,
  errors: AiErrors,
): Promise<string[]> {
  const data = await requestAiResponse(
    { type: 'quickReplies', question, language },
    errors,
  )
  return validateQuickReplies(data.quickReplies, language, errors)
}
