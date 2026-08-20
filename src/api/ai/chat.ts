import { fetchEventSource } from '@microsoft/fetch-event-source'
import {
  apiBaseUrl,
  http,
  invalidateAuthSession,
  refreshAccessToken
} from '@/api/http'
import { accessToken } from '@/utils/authSession'
import type {
  ChatHistoryMessage,
  ChatMessagePage,
  ChatMessageStatus,
  ChatSession,
  ChatSseEvent,
  ChatSseEventType,
  CreateChatSessionResponse
} from '@/types'

interface StreamOptions {
  sessionId: string
  message: string
  onEvent: (event: ChatSseEvent) => void
  onError: (error: unknown) => void
}

class UnauthorizedStreamError extends Error {}
class StreamResponseError extends Error {}

const chatSseEventTypes: ChatSseEventType[] = [
  'Queued',
  'Generating',
  'Delta',
  'Generated',
  'Failed',
  'Cancelled'
]

function toId(value: unknown): string {
  if (value === undefined || value === null || value === '') {
    throw new StreamResponseError('接口返回的 ID 无效')
  }
  return String(value)
}

function toNullableId(value: unknown): string | null {
  return value === undefined || value === null || value === '' ? null : String(value)
}

function toObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {}
}

function normalizeSession(value: ChatSession): ChatSession {
  return {
    ...value,
    id: toId(value.id),
    lastMessagePreview: value.lastMessagePreview ?? null
  }
}

function normalizeHistoryMessage(value: ChatHistoryMessage): ChatHistoryMessage {
  return {
    ...value,
    id: toId(value.id),
    requestId: toNullableId(value.requestId),
    metadata: value.metadata && typeof value.metadata === 'object' ? value.metadata : null
  }
}

function normalizeSseEvent(value: unknown): ChatSseEvent {
  const body = toObject(value)
  const event = String(body.event || '') as ChatSseEventType

  if (!chatSseEventTypes.includes(event)) {
    throw new StreamResponseError('收到未知的 SSE 事件：' + String(body.event || '空'))
  }

  return {
    requestId: toId(body.requestId),
    sessionId: toId(body.sessionId),
    event,
    sequence: toId(body.sequence),
    delta: body.delta === undefined || body.delta === null ? null : String(body.delta),
    assistantMessageId: toNullableId(body.assistantMessageId),
    messageStatus: String(body.messageStatus || 'GENERATING') as ChatMessageStatus,
    remainingQuota: Number(body.remainingQuota || 0),
    closeReason: body.closeReason === undefined || body.closeReason === null
      ? null
      : String(body.closeReason),
    errorCode: body.errorCode === undefined || body.errorCode === null
      ? null
      : String(body.errorCode),
    errorMessage: body.errorMessage === undefined || body.errorMessage === null
      ? null
      : String(body.errorMessage),
    timestamp: String(body.timestamp || '')
  }
}

async function responseError(response: Response): Promise<Error> {
  let message = 'SSE 请求失败：HTTP ' + response.status

  try {
    const body = toObject(await response.clone().json())
    if (typeof body.message === 'string' && body.message) message = body.message
  } catch {
    // Keep the HTTP fallback when the response body is not JSON.
  }

  return new StreamResponseError(message)
}

export async function createChatSessionApi(): Promise<CreateChatSessionResponse> {
  const result = await http.post<unknown, CreateChatSessionResponse>('/chat/sessions/create')
  return {
    ...result,
    sessionId: toId(result.sessionId)
  }
}

export async function getChatSessionsApi(): Promise<ChatSession[]> {
  const result = await http.get<unknown, ChatSession[]>('/chat/sessions/list')
  return result.map(normalizeSession)
}

export async function deleteChatSessionApi(sessionId: string): Promise<void> {
  await http.delete<unknown, void>(
    '/chat/sessions/' + encodeURIComponent(sessionId)
  )
}

export async function getChatSessionMessagesApi(
  sessionId: string,
  page: number,
  size = 10
): Promise<ChatMessagePage> {
  const result = await http.get<unknown, ChatMessagePage>(
    '/chat/sessions/' + encodeURIComponent(sessionId) + '/messages',
    { params: { page, size } }
  )

  return {
    page: Number(result.page),
    size: Number(result.size),
    total: Number(result.total),
    items: result.items.map(normalizeHistoryMessage)
  }
}

export async function cancelChatRequestApi(requestId: string): Promise<void> {
  await http.post<unknown, void>(
    '/chat/requests/' + encodeURIComponent(requestId) + '/cancel'
  )
}

async function connectStream(
  options: StreamOptions,
  controller: AbortController,
  authRetried = false
): Promise<void> {
  const requestAccessToken = accessToken.value
  let terminalReceived = false

  try {
    await fetchEventSource(apiBaseUrl + '/chat/sessions/stream', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + requestAccessToken
      },
      body: JSON.stringify({
        sessionId: options.sessionId,
        message: options.message
      }),
      signal: controller.signal,
      openWhenHidden: true,
      async onopen(response) {
        if (response.status === 401) {
          throw new UnauthorizedStreamError('访问令牌已失效')
        }

        const contentType = response.headers.get('content-type') || ''
        if (!response.ok || contentType.includes('application/json')) {
          throw await responseError(response)
        }
        if (!contentType.startsWith('text/event-stream')) {
          throw new StreamResponseError('SSE 响应类型不正确')
        }
      },
      onmessage(message) {
        if (!message.data || message.data === '[DONE]') return

        let payload: unknown
        try {
          payload = JSON.parse(message.data)
        } catch {
          throw new StreamResponseError('SSE 事件不是有效的 JSON')
        }

        const event = normalizeSseEvent(payload)
        terminalReceived = (
          event.messageStatus === 'FAILED' ||
          event.event === 'Generated' ||
          event.event === 'Failed' ||
          event.event === 'Cancelled'
        )
        options.onEvent(event)
      },
      onclose() {
        if (!terminalReceived) {
          throw new StreamResponseError('SSE 连接在收到终态事件前关闭')
        }
      },
      onerror(error) {
        throw error
      }
    })
  } catch (error) {
    if (error instanceof UnauthorizedStreamError && !controller.signal.aborted) {
      if (authRetried) {
        invalidateAuthSession()
      } else if (requestAccessToken !== accessToken.value) {
        return connectStream(options, controller, true)
      } else {
        await refreshAccessToken()
        return connectStream(options, controller, true)
      }
    }
    throw error
  }
}

export function streamChatApi(options: StreamOptions): AbortController {
  const controller = new AbortController()

  void connectStream(options, controller).catch((error) => {
    if (!controller.signal.aborted) options.onError(error)
  })

  return controller
}
