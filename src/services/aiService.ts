import { aiConfig } from '../config/ai'
import type { Language } from '../composables/useLanguage'

interface AiResponse {
  response?: string
  comments?: unknown
}

class AiRequestError extends Error {}

type AiRequest =
  | { type: 'dailyQuestion'; language: Language }
  | { type: 'comment'; language: Language; question: string; thought: string }

interface AiErrors {
  timeout: string
  connection: string
  http: (status: number) => string
  empty: string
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

export function requestDailyQuestion(
  language: Language,
  errors: AiErrors,
): Promise<string> {
  return requestModelResponse({ type: 'dailyQuestion', language }, errors)
}

export async function requestComment(
  question: string,
  thought: string,
  language: Language,
  errors: AiErrors,
): Promise<string[]> {
  const data = await requestAiResponse(
    { type: 'comment', language, question, thought },
    errors,
  )

  if (!Array.isArray(data.comments)) {
    const legacyComment = data.response?.trim()
    if (legacyComment) return [legacyComment]
    throw new AiRequestError(errors.empty)
  }

  const comments: string[] = []
  const seen = new Set<string>()
  for (const candidate of data.comments) {
    if (typeof candidate !== 'string') continue
    const comment = candidate.trim()
    const normalized = comment.normalize('NFKC').replace(/\s+/g, ' ').toLocaleLowerCase()
    if (!normalized || seen.has(normalized)) continue

    seen.add(normalized)
    comments.push(comment)
    if (comments.length === 2) break
  }

  if (comments.length === 0) throw new AiRequestError(errors.empty)
  return comments
}
