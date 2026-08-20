export interface ApiResponse<T> {
  code: number
  message: string
  data: T
  timestamp: string
}

export interface PageResult<T> {
  list: T[]
  total: number
}

export interface LoginRequest {
  username: string
  password: string
}

export type RegisterRequest = LoginRequest

export interface AuthUser {
  id: number
  username: string
  role: string
}

export interface TokenResponse {
  tokenType: string
  accessToken: string
  accessExpiresInSeconds: number
  refreshToken: string
  refreshExpiresInSeconds: number
  user: AuthUser
}

export interface UserProfile {
  id: number
  username: string
  nickname: string
  roles: string[]
}

export interface User {
  id: string
  username: string
  role: 'USER' | 'ADMIN'
  status: 'ENABLED' | 'DISABLED'
  createTime: string
  updateTime: string
}

export interface UserPageResult {
  page: number
  size: number
  total: number
  items: User[]
}

export interface KnowledgeBase {
  id: number
  name: string
  description: string
  documentCount?: number
  topK?: number
  similarityThreshold?: number
  createTime?: string
}

export interface KnowledgeDocument {
  id: number
  knowledgeId: number
  name: string
  size: number
  status: 'PARSING' | 'COMPLETED' | 'FAILED'
  createTime: string
}

export interface CreateChatSessionResponse {
  sessionId: string
  title: string
  createTime: string
}

export interface ChatSession {
  id: string
  title: string
  lastMessagePreview: string | null
  createTime: string
  updateTime: string
}

export type ChatMessageStatus =
  | 'GENERATING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED'
  | 'CLIENT_DISCONNECTED'

export interface ChatHistoryMessage {
  id: string
  requestId: string | null
  role: 'USER' | 'ASSISTANT'
  content: string
  status: ChatMessageStatus
  metadata: Record<string, unknown> | null
  createTime: string
  updateTime: string
}

export interface ChatMessagePage {
  page: number
  size: number
  total: number
  items: ChatHistoryMessage[]
}

export type ChatSseEventType =
  | 'Queued'
  | 'Generating'
  | 'Delta'
  | 'Generated'
  | 'Failed'
  | 'Cancelled'

export interface ChatSseEvent {
  requestId: string
  sessionId: string
  event: ChatSseEventType
  sequence: string
  delta: string | null
  assistantMessageId: string | null
  messageStatus: ChatMessageStatus
  remainingQuota: number
  closeReason: string | null
  errorCode: string | null
  errorMessage: string | null
  timestamp: string
}

export interface ChatMessage {
  id: string
  requestId?: string
  role: 'user' | 'assistant'
  content: string
  status?: ChatMessageStatus
  statusText?: string
  createTime?: string
}
