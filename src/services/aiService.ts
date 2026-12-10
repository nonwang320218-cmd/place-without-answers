import { aiConfig } from '../config/ai'
import type { Language } from '../composables/useLanguage'

interface AiResponse {
  response?: string
}

class AiRequestError extends Error {}

interface AiRequest {
  type: 'dailyQuestion' | 'comment'
  language: Language
  question?: string
  thought?: string
}

interface AiErrors {
  timeout: string
  connection: string
  http: (status: number) => string
  empty: string
  unknown: string
}

async function requestModelResponse(
  request: AiRequest,
  errors: AiErrors,
): Promise<string> {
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

    const data = await response.json() as AiResponse
    const content = data.response?.trim()
    if (!content) throw new AiRequestError(errors.empty)
    return content
  } catch (error) {
    if (controller.signal.aborted) throw new AiRequestError(errors.timeout)
    if (error instanceof AiRequestError) throw error
    throw new AiRequestError(errors.unknown)
  } finally {
    window.clearTimeout(timeoutId)
  }
}

export function requestDailyQuestion(
  language: Language,
  errors: AiErrors,
): Promise<string> {
  return requestModelResponse(
    { type: 'dailyQuestion', language },
    errors,
  )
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
