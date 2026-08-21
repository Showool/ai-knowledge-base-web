<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowRight, ChatDotRound, Collection, Document, User } from '@element-plus/icons-vue'
import { getKnowledgeListApi } from '@/api/ai/knowledge'
import { getUserPageApi } from '@/api/system/user'

const router = useRouter()
const stats = ref({ users: 0, knowledge: 0, documents: 0, chats: 12 })

onMounted(async () => {
  const [users, knowledge] = await Promise.all([getUserPageApi(), getKnowledgeListApi()])
  stats.value.users = users.total
  stats.value.knowledge = knowledge.total
  stats.value.documents = knowledge.items.reduce((sum, item) => sum + (item.documentCount || 0), 0)
})

const cards = [
  { key: 'knowledge', label: '知识库', caption: '已创建空间', icon: Collection, path: '/ai/knowledge' },
  { key: 'documents', label: '文档', caption: '已沉淀内容', icon: Document, path: '/ai/knowledge' },
  { key: 'users', label: '用户', caption: '团队成员', icon: User, path: '/system/users' },
  { key: 'chats', label: '今日对话', caption: 'AI 交互次数', icon: ChatDotRound, path: '/ai/chat' }
] as const
</script>

<template>
  <div class="stack-lg">
    <div class="hero-card">
      <div>
        <span class="eyebrow">AI KNOWLEDGE BASE</span>
        <h2>让每一份知识，都能被看见与使用。</h2>
        <p>汇聚团队信息，通过智能检索与 AI 对话，让知识从沉淀走向真正的生产力。</p>
      </div>
      <el-button class="hero-action" size="large" @click="router.push('/ai/chat')">
        开始对话
        <el-icon><ArrowRight /></el-icon>
      </el-button>
    </div>

    <div class="stats-grid">
      <el-card v-for="card in cards" :key="card.key" class="stat-card" shadow="never" @click="router.push(card.path)">
        <div class="stat-icon"><el-icon><component :is="card.icon" /></el-icon></div>
        <div><strong>{{ stats[card.key] }}</strong><span>{{ card.label }} · {{ card.caption }}</span></div>
        <el-icon class="stat-arrow"><ArrowRight /></el-icon>
      </el-card>
    </div>

    <el-card class="capability-card" shadow="never">
      <div class="capability-header">
        <div class="section-heading"><h2>核心能力</h2><p>从身份认证到知识问答的完整业务链路</p></div>
        <span>WORKFLOW 04 / 04</span>
      </div>
      <el-steps :active="4" simple finish-status="success">
        <el-step title="登录鉴权" />
        <el-step title="用户管理" />
        <el-step title="知识沉淀" />
        <el-step title="智能问答" />
      </el-steps>
    </el-card>
  </div>
</template>
