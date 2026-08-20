<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { Delete as DeleteIcon } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import MarkdownIt from 'markdown-it'
import {
  cancelChatRequestApi,
  createChatSessionApi,
  deleteChatSessionApi,
  getChatSessionMessagesApi,
  getChatSessionsApi,
  streamChatApi
} from '@/api/ai/chat'
import type {
  ChatHistoryMessage,
  ChatMessage,
  ChatSession,
  ChatSseEvent,
  CreateChatSessionResponse
} from '@/types'

interface ActiveStream {
  sessionId: string
  assistant: ChatMessage
  controller?: AbortController
  requestId?: string
  cancelSent: boolean
  stopRequested: boolean
  settled: boolean
  seenSequences: Set<string>
}

type PendingNavigation =
  | { type: 'session'; sessionId: string }
  | { type: 'create' }

const historyPageSize = 10
const md = new MarkdownIt({ breaks: true, linkify: true })
const dateFormatter = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit'
})

const sessions = ref<ChatSession[]>([])
const currentSessionId = ref<string>()
const messages = ref<ChatMessage[]>([])
const input = ref('')
const loadingSessions = ref(false)
const loadingMessages = ref(false)
const creatingSession = ref(false)
const deletingSessionId = ref<string>()
const sending = ref(false)
const stopping = ref(false)
const scrollRef = ref<HTMLElement>()

const currentSession = computed(() => (
  sessions.value.find((session) => session.id === currentSessionId.value)
))

let activeStream: ActiveStream | null = null
let pendingNavigation: PendingNavigation | null = null
let historyLoadToken = 0
let navigating = false
let settlingActive = false
let destroyed = false

function errorText(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback
}

function render(content: string) {
  return md.render(content)
}

function displayContent(message: ChatMessage) {
  if (message.content) return message.content
  if (message.status === 'GENERATING') return message.statusText || '正在思考…'
  return ''
}

function showStatus(message: ChatMessage) {
  return Boolean(
    message.status !== 'COMPLETED' &&
    message.statusText &&
    (message.content || message.status !== 'GENERATING')
  )
}

function statusClass(message: ChatMessage) {
  return (message.status || '').toLowerCase()
}

function formatTime(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : dateFormatter.format(date)
}

function metadataValue(message: ChatHistoryMessage, key: string) {
  const value = message.metadata?.[key]
  return typeof value === 'string' ? value : ''
}

function historyStatusText(message: ChatHistoryMessage) {
  if (message.role !== 'ASSISTANT') return undefined

  if (message.status === 'COMPLETED') return '生成成功'
  if (message.status === 'FAILED') {
    const reason = metadataValue(message, 'errorCode') || metadataValue(message, 'finishReason')
    return reason ? '生成失败：' + reason : '生成失败'
  }
  if (message.status === 'CANCELLED') return '已停止回答'
  if (message.status === 'CLIENT_DISCONNECTED') return '生成失败：连接已中断'
  if (message.status === 'GENERATING') return '生成中'
  return undefined
}

function toChatMessage(message: ChatHistoryMessage): ChatMessage {
  return {
    id: message.id,
    requestId: message.requestId || undefined,
    role: message.role === 'USER' ? 'user' : 'assistant',
    content: message.content || '',
    status: message.status,
    statusText: historyStatusText(message),
    createTime: message.createTime
  }
}

function sessionFromCreated(result: CreateChatSessionResponse): ChatSession {
  return {
    id: result.sessionId,
    title: result.title,
    lastMessagePreview: null,
    createTime: result.createTime,
    updateTime: result.createTime
  }
}

async function scrollBottom() {
  await nextTick()
  if (scrollRef.value) scrollRef.value.scrollTop = scrollRef.value.scrollHeight
}

async function loadAllMessages(sessionId: string) {
  const loadToken = ++historyLoadToken
  loadingMessages.value = true
  messages.value = []

  try {
    const history: ChatHistoryMessage[] = []
    const messageIds = new Set<string>()
    let page = 1
    let total = 0

    do {
      const result = await getChatSessionMessagesApi(sessionId, page, historyPageSize)
      if (loadToken !== historyLoadToken || currentSessionId.value !== sessionId) return

      let appended = 0
      for (const message of result.items) {
        if (messageIds.has(message.id)) continue
        messageIds.add(message.id)
        history.push(message)
        appended += 1
      }

      total = result.total
      if (result.items.length === 0 || appended === 0) break
      page += 1
    } while (history.length < total)

    if (loadToken !== historyLoadToken || currentSessionId.value !== sessionId) return
    messages.value = history.map(toChatMessage)
    await scrollBottom()
  } catch (error) {
    if (loadToken === historyLoadToken) {
      ElMessage.error(errorText(error, '会话记录加载失败'))
    }
  } finally {
    if (loadToken === historyLoadToken) loadingMessages.value = false
  }
}

async function refreshSessions() {
  try {
    const result = await getChatSessionsApi()
    if (!destroyed) sessions.value = result
  } catch (error) {
    if (!destroyed) ElMessage.warning(errorText(error, '会话列表刷新失败'))
  }
}

async function createAndOpenSession() {
  creatingSession.value = true
  try {
    const created = sessionFromCreated(await createChatSessionApi())
    sessions.value = [
      created,
      ...sessions.value.filter((session) => session.id !== created.id)
    ]
    currentSessionId.value = created.id
    ++historyLoadToken
    loadingMessages.value = false
    messages.value = []
    await scrollBottom()
  } catch (error) {
    ElMessage.error(errorText(error, '新建会话失败'))
  } finally {
    creatingSession.value = false
  }
}

async function performNavigation(target: PendingNavigation) {
  if (target.type === 'create') {
    await createAndOpenSession()
    return
  }

  if (
    target.sessionId === currentSessionId.value &&
    !loadingMessages.value
  ) return

  if (!sessions.value.some((session) => session.id === target.sessionId)) return
  currentSessionId.value = target.sessionId
  await loadAllMessages(target.sessionId)
}

async function drainNavigation() {
  if (navigating || settlingActive || activeStream) return

  navigating = true
  try {
    while (pendingNavigation && !settlingActive && !activeStream) {
      const target = pendingNavigation
      pendingNavigation = null
      await performNavigation(target)
    }
  } finally {
    navigating = false
    if (pendingNavigation && !settlingActive && !activeStream) {
      void drainNavigation()
    }
  }
}

function requestNavigation(target: PendingNavigation) {
  pendingNavigation = target
  if (activeStream) {
    void stopActiveAnswer()
    return
  }
  if (!settlingActive) void drainNavigation()
}

function selectSession(sessionId: string) {
  if (sessionId === currentSessionId.value && !activeStream) return
  requestNavigation({ type: 'session', sessionId })
}

function newConversation() {
  requestNavigation({ type: 'create' })
}

async function deleteSession(session: ChatSession) {
  if (deletingSessionId.value) return

  try {
    await ElMessageBox.confirm(
      '删除后将无法恢复该会话及其消息，确定继续吗？',
      '删除会话',
      {
        confirmButtonText: '删除',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
  } catch {
    return
  }

  deletingSessionId.value = session.id
  try {
    await deleteChatSessionApi(session.id)

    const deletedIndex = sessions.value.findIndex((item) => item.id === session.id)
    const deletedCurrentSession = currentSessionId.value === session.id
    sessions.value = sessions.value.filter((item) => item.id !== session.id)

    if (
      pendingNavigation?.type === 'session' &&
      pendingNavigation.sessionId === session.id
    ) {
      pendingNavigation = null
    }

    if (deletedCurrentSession) {
      ++historyLoadToken
      currentSessionId.value = undefined
      loadingMessages.value = false
      messages.value = []

      const nextIndex = Math.min(deletedIndex, sessions.value.length - 1)
      const nextSession = sessions.value[nextIndex]
      if (nextSession) {
        currentSessionId.value = nextSession.id
        await loadAllMessages(nextSession.id)
      }
    }

    ElMessage.success('会话已删除')
  } catch (error) {
    ElMessage.error(errorText(error, '删除会话失败'))
  } finally {
    deletingSessionId.value = undefined
  }
}

async function cancelActiveRequest(active: ActiveStream) {
  if (
    active.settled ||
    active.cancelSent ||
    !active.requestId ||
    activeStream !== active
  ) return

  active.cancelSent = true
  try {
    await cancelChatRequestApi(active.requestId)
  } catch (error) {
    if (activeStream === active && !active.settled) {
      active.cancelSent = false
      active.stopRequested = false
      stopping.value = false
      active.assistant.statusText = '生成中'
      ElMessage.error(errorText(error, '停止回答失败'))
    }
  }
}

async function stopActiveAnswer() {
  const active = activeStream
  if (!active || active.settled) return

  active.stopRequested = true
  stopping.value = true
  active.assistant.statusText = '正在停止回答…'

  if (active.requestId) await cancelActiveRequest(active)
}

async function settleAndContinue() {
  settlingActive = true
  await refreshSessions()
  settlingActive = false
  await drainNavigation()
}

function finalizeActive(active: ActiveStream) {
  if (active.settled) return

  active.settled = true
  if (activeStream === active) activeStream = null
  sending.value = false
  stopping.value = false
  void scrollBottom()
  void settleAndContinue()
}

function applyTerminalEvent(active: ActiveStream, event: ChatSseEvent) {
  if (event.event === 'Failed' || event.messageStatus === 'FAILED') {
    const message = event.errorMessage || '生成失败'
    active.assistant.status = 'FAILED'
    active.assistant.statusText = event.errorMessage
      ? '生成失败：' + event.errorMessage
      : '生成失败'
    ElMessage.error(message)
  } else if (event.event === 'Generated') {
    active.assistant.status = 'COMPLETED'
    active.assistant.statusText = '生成成功'
  } else if (event.event === 'Cancelled') {
    const message = event.errorMessage || '已停止回答'
    active.assistant.status = 'CANCELLED'
    active.assistant.statusText = event.errorMessage
      ? '已停止回答：' + event.errorMessage
      : '已停止回答'
    ElMessage.warning(message)
  }

  finalizeActive(active)
}


function handleStreamEvent(active: ActiveStream, event: ChatSseEvent) {
  if (activeStream !== active || active.settled) return
  if (event.sessionId !== active.sessionId) {
    throw new Error('SSE 返回的会话 ID 与当前请求不一致')
  }
  if (active.seenSequences.has(event.sequence)) return

  active.seenSequences.add(event.sequence)
  active.requestId = event.requestId
  active.assistant.requestId = event.requestId

  if (active.stopRequested && !active.cancelSent) {
    void cancelActiveRequest(active)
  }

  if (
    event.messageStatus === 'FAILED' ||
    event.event === 'Generated' ||
    event.event === 'Failed' ||
    event.event === 'Cancelled'
  ) {
    applyTerminalEvent(active, event)
  } else if (event.event === 'Queued') {
    active.assistant.status = 'GENERATING'
    if (!active.stopRequested) active.assistant.statusText = '提交中'
  } else if (event.event === 'Generating') {
    active.assistant.status = 'GENERATING'
    if (!active.stopRequested) active.assistant.statusText = '生成中'
  } else if (event.event === 'Delta') {
    active.assistant.status = 'GENERATING'
    if (!active.stopRequested) active.assistant.statusText = '生成中'
    if (event.delta) active.assistant.content += event.delta
  } else {
    applyTerminalEvent(active, event)
  }

  void scrollBottom()
}

function handleStreamError(active: ActiveStream, error: unknown) {
  if (activeStream !== active || active.settled) return

  const message = errorText(error, 'AI 请求失败')
  active.assistant.status = 'FAILED'
  active.assistant.statusText = '生成失败：' + message
  ElMessage.error(message)
  finalizeActive(active)
}

function send() {
  const sessionId = currentSessionId.value
  const question = input.value.trim()
  if (
    !sessionId ||
    !question ||
    question.length > 256 ||
    sending.value ||
    loadingMessages.value
  ) return

  input.value = ''
  const localId = Date.now().toString()
  messages.value.push({
    id: 'user-' + localId,
    role: 'user',
    content: question,
    status: 'COMPLETED'
  })

  const assistant = reactive<ChatMessage>({
    id: 'assistant-' + localId,
    role: 'assistant',
    content: '',
    status: 'GENERATING',
    statusText: '提交中'
  })
  messages.value.push(assistant)

  const active: ActiveStream = {
    sessionId,
    assistant,
    cancelSent: false,
    stopRequested: false,
    settled: false,
    seenSequences: new Set<string>()
  }

  activeStream = active
  sending.value = true
  stopping.value = false
  void scrollBottom()

  active.controller = streamChatApi({
    sessionId,
    message: question,
    onEvent(event) {
      handleStreamEvent(active, event)
    },
    onError(error) {
      handleStreamError(active, error)
    }
  })
}

async function initialize() {
  loadingSessions.value = true
  try {
    let result = await getChatSessionsApi()
    if (result.length === 0) {
      const created = sessionFromCreated(await createChatSessionApi())
      result = [created]
    }

    sessions.value = result
    currentSessionId.value = result[0]?.id
    if (currentSessionId.value) await loadAllMessages(currentSessionId.value)
  } catch (error) {
    ElMessage.error(errorText(error, 'AI 对话初始化失败'))
  } finally {
    loadingSessions.value = false
  }
}

onMounted(() => {
  void initialize()
})

onBeforeUnmount(() => {
  destroyed = true
  ++historyLoadToken
  pendingNavigation = null
  activeStream?.controller?.abort()
  activeStream = null
})
</script>

<template>
  <div class="chat-shell">
    <aside class="chat-sidebar">
      <div>
        <span class="eyebrow">RAG ASSISTANT</span>
        <h3>知识问答</h3>
        <p class="chat-sidebar-desc">创建多个独立会话，并随时继续已有的知识问答。</p>
      </div>

      <el-button
        class="new-chat-button"
        type="primary"
        :loading="creatingSession"
        @click="newConversation"
      >
        新建对话
      </el-button>

      <div class="session-section">
        <div class="session-section-title">
          <span>会话记录</span>
          <small>{{ sessions.length }}</small>
        </div>

        <div v-loading="loadingSessions" class="session-list">
          <div
            v-for="session in sessions"
            :key="session.id"
            class="session-item"
            :class="{ active: session.id === currentSessionId }"
          >
            <button
              type="button"
              class="session-select"
              @click="selectSession(session.id)"
            >
              <strong>{{ session.title }}</strong>
              <span>{{ session.lastMessagePreview || '暂无消息' }}</span>
              <time>{{ formatTime(session.updateTime) }}</time>
            </button>
            <el-button
              class="session-delete"
              type="danger"
              text
              circle
              :loading="deletingSessionId === session.id"
              :disabled="sending && session.id === currentSessionId"
              :aria-label="'删除会话：' + session.title"
              title="删除会话"
              @click.stop="deleteSession(session)"
            >
              <el-icon><DeleteIcon /></el-icon>
            </el-button>
          </div>

          <div v-if="!loadingSessions && sessions.length === 0" class="session-empty">
            暂无会话
          </div>
        </div>
      </div>
    </aside>

    <section class="chat-main">
      <header class="chat-session-header">
        <div>
          <span>当前会话</span>
          <strong>{{ currentSession?.title || (loadingSessions ? '正在加载…' : '尚未选择会话') }}</strong>
        </div>
      </header>

      <div ref="scrollRef" v-loading="loadingMessages" class="message-list">
        <div v-if="!loadingMessages && messages.length === 0" class="chat-empty">
          <div>
            <strong>你好，我是你的知识库助手</strong>
            <p>发送一个问题，开始当前会话。</p>
          </div>
        </div>

        <div
          v-for="message in messages"
          :key="message.id"
          class="message-row"
          :class="message.role"
        >
          <div class="message-content">
            <div class="markdown-body" v-html="render(displayContent(message))" />
            <div
              v-if="showStatus(message)"
              class="message-status"
              :class="statusClass(message)"
            >
              {{ message.statusText }}
            </div>
          </div>
        </div>
      </div>

      <div class="chat-composer">
        <div class="composer-box">
          <el-input
            v-model="input"
            type="textarea"
            :rows="2"
            :maxlength="256"
            :disabled="!currentSessionId || loadingMessages"
            resize="none"
            show-word-limit
            placeholder="向知识库提问…"
            @keydown.ctrl.enter.prevent="send"
          />
          <div class="composer-actions">
            <span>Ctrl + Enter 发送 · 最多 256 字</span>
            <el-button
              v-if="sending"
              :loading="stopping"
              @click="stopActiveAnswer"
            >
              {{ stopping ? '正在停止' : '停止回答' }}
            </el-button>
            <el-button
              v-else
              type="primary"
              :disabled="!currentSessionId || loadingMessages || !input.trim()"
              @click="send"
            >
              发送问题
            </el-button>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
<style scoped>
.chat-shell { min-height: calc(100vh - 144px); display: grid; grid-template-columns: 284px minmax(0,1fr); overflow: hidden; border: 1px solid var(--border); border-radius: 18px; background: #fff; box-shadow: 0 1px 2px rgba(24,32,51,.02); }
.chat-sidebar { min-height: 0; padding: 25px 18px 18px; display: flex; flex-direction: column; gap: 17px; border-right: 1px solid #edf0f4; background: #fafbfc; }
.chat-sidebar h3 { margin: 7px 0 0; color: #1b2332; font-size: 20px; letter-spacing: -.025em; }
.chat-sidebar-desc { margin: 7px 0 0; color: #99a1af; font-size: 10px; line-height: 1.6; }
.new-chat-button { width: 100%; flex: 0 0 auto; }
.session-section { min-height: 0; flex: 1; display: flex; flex-direction: column; }
.session-section-title { height: 27px; flex: 0 0 auto; display: flex; align-items: center; justify-content: space-between; padding: 0 3px; color: #737d8e; font-size: 10px; font-weight: 700; letter-spacing: .05em; }
.session-section-title small { min-width: 21px; padding: 2px 6px; color: #8b95a5; text-align: center; border-radius: 9px; background: #eceff4; font-size: 9px; }
.session-list { min-height: 110px; flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; padding: 4px 2px 2px; }
.session-item { width: 100%; min-height: 78px; position: relative; color: #354052; border: 1px solid transparent; border-radius: 12px; background: transparent; transition: border-color .2s, background .2s, transform .2s; }
.session-item:hover { border-color: #e4e8ef; background: #fff; transform: translateX(2px); }
.session-item.active { border-color: #dce3ff; background: #f0f3ff; box-shadow: 0 4px 14px rgba(70,90,160,.06); }
.session-select { width: 100%; min-height: 76px; padding: 11px 44px 9px 12px; color: inherit; text-align: left; border: 0; border-radius: inherit; background: transparent; cursor: pointer; }
.session-select:focus-visible { outline: 2px solid #8fa3ff; outline-offset: 1px; }
.session-select strong, .session-select span, .session-select time { display: block; }
.session-select strong { overflow: hidden; color: #30394a; font-size: 12px; font-weight: 680; text-overflow: ellipsis; white-space: nowrap; }
.session-select span { overflow: hidden; margin-top: 5px; color: #8e98a8; font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
.session-select time { margin-top: 6px; color: #b0b7c3; font-size: 8px; }
.session-delete { position: absolute; top: 50%; right: 8px; opacity: 0; pointer-events: none; transform: translateY(-50%); transition: opacity .2s; }
.session-item:hover .session-delete, .session-item:focus-within .session-delete { opacity: 1; pointer-events: auto; }
.session-empty { padding: 32px 10px; color: #a2aab8; text-align: center; font-size: 10px; }
.chat-main { min-width: 0; height: calc(100vh - 144px); display: flex; flex-direction: column; background: #fff; }
.chat-session-header { min-height: 62px; flex: 0 0 auto; display: flex; align-items: center; padding: 12px clamp(30px,5vw,82px); border-bottom: 1px solid #edf0f4; }
.chat-session-header span, .chat-session-header strong { display: block; }
.chat-session-header span { color: #9aa3b1; font-size: 9px; }
.chat-session-header strong { overflow: hidden; max-width: 520px; margin-top: 4px; color: #2c3545; font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
.message-list { flex: 1; overflow: auto; padding: 34px clamp(30px,5vw,82px); }
.chat-empty { min-height: 100%; display: flex; align-items: center; justify-content: center; color: #697487; }
.chat-empty strong, .chat-empty p { display: block; margin: 0; }
.chat-empty strong { color: #3a4455; font-size: 14px; }
.chat-empty p { margin-top: 5px; color: #9ba4b2; font-size: 11px; }
.message-row { max-width: 920px; display: flex; margin: 0 auto 27px; }
.message-row.user { justify-content: flex-end; }
.message-content { min-width: 0; max-width: 82%; padding: 14px 17px; color: #455064; border: 1px solid #eceff4; border-radius: 4px 14px 14px; background: #f8f9fb; font-size: 13px; line-height: 1.75; }
.message-row.user .message-content { color: #fff; border-color: #5b7cfa; border-radius: 14px 4px 14px 14px; background: #5b7cfa; box-shadow: 0 7px 18px rgba(91,124,250,.15); }
.markdown-body :deep(p) { margin: 0 0 10px; }
.markdown-body :deep(p:last-child) { margin-bottom: 0; }
.markdown-body :deep(pre) { overflow: auto; padding: 13px; color: #dbe4f3; border-radius: 9px; background: #131b2a; }

.message-status { margin-top: 10px; padding-top: 8px; color: #8791a1; border-top: 1px dashed #d8dde6; font-size: 10px; }
.message-status.failed { margin-top: 0; padding-top: 0; color: #d45656; text-align: left; border-top: 0; }
.message-status.cancelled, .message-status.client_disconnected { color: #9a6b3e; }
.chat-composer { padding: 15px clamp(30px,5vw,82px) 20px; border-top: 1px solid #edf0f4; background: #fff; }
.composer-box { padding: 4px; border: 1px solid #e1e5ec; border-radius: 14px; background: #fff; box-shadow: 0 7px 24px rgba(32,42,65,.06); transition: border-color .2s, box-shadow .2s; }
.composer-box:focus-within { border-color: #aebcff; box-shadow: 0 8px 26px rgba(57,76,130,.09), 0 0 0 3px rgba(91,124,250,.08); }
.composer-box :deep(.el-textarea__inner) { padding: 11px 12px 5px; box-shadow: none !important; }
.composer-actions { display: flex; align-items: center; justify-content: space-between; padding: 4px 6px 6px 11px; }
.composer-actions span { color: #a0a9b8; font-size: 9px; }
</style>
