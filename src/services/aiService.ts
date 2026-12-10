import { aiConfig } from '../config/ai'
import type { Language } from '../composables/useLanguage'

interface AiChatResponse {
  message?: {
    content?: string
  }
}

class AiRequestError extends Error {}

interface AiErrors {
  timeout: string
  connection: string
  http: (status: number) => string
  empty: string
  unknown: string
}

async function requestModelResponse(
  systemPrompt: string,
  userMessage: string,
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
        body: JSON.stringify({
          model: aiConfig.model,
          stream: false,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userMessage },
          ],
          options: { temperature: 0.85 },
        }),
      })
    } catch (error) {
      if (controller.signal.aborted) throw new AiRequestError(errors.timeout)
      if (error instanceof TypeError) throw new AiRequestError(errors.connection)
      throw new AiRequestError(errors.unknown)
    }

    if (!response.ok) throw new AiRequestError(errors.http(response.status))

    const data = await response.json() as AiChatResponse
    const content = data.message?.content?.trim()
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
    aiConfig.dailyQuestionPrompt[language],
    language === 'zh-CN' ? '请生成今天的生活问题。' : 'Please generate today’s everyday-life question.',
    errors,
  )
}

export function requestComment(
  question: string,
  thought: string,
  language: Language,
  errors: AiErrors,
): Promise<string> {
  const userMessage = language === 'zh-CN'
    ? `问题：${question}\n\n我的想法：${thought}`
    : `Question: ${question}\n\nMy thought: ${thought}`

  return requestModelResponse(aiConfig.systemPrompt[language], userMessage, errors)
}
