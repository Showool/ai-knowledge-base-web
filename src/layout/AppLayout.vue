<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowDown,
  ChatDotRound,
  Collection,
  DataBoard,
  Expand,
  Fold,
  Setting,
  Tools,
  User
} from '@element-plus/icons-vue'
import { useAuthStore } from '@/stores/auth'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const title = computed(() => route.meta.title || 'AI Knowledge Base')
const collapsed = ref(false)
const today = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'long'
}).format(new Date())

function toggleSidebar() {
  collapsed.value = !collapsed.value
}

async function logout() {
  await auth.logout()
  router.replace('/login')
}

function handleCommand(command: string) {
  if (command === 'logout') logout()
}
</script>

<template>
  <div class="app-shell">
    <aside :class="['sidebar', { collapsed }]">
      <router-link class="brand" to="/dashboard">
        <div class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 32 32" fill="none">
            <path d="M8.5 9.5 16 5l7.5 4.5v9L16 23l-7.5-4.5v-9Z" stroke="currentColor" stroke-width="1.8" />
            <path d="m8.5 18.5 7.5 4.6 7.5-4.6M16 23v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
            <circle cx="16" cy="14" r="2.7" fill="currentColor" />
          </svg>
        </div>
        <div v-show="!collapsed" class="brand-copy">
          <strong>AI Knowledge</strong>
        </div>
      </router-link>

      <el-scrollbar class="sidebar-nav" wrap-class="sidebar-scrollbar">
        <el-menu
          :default-active="route.path"
          router
          class="side-menu"
          :collapse="collapsed"
          :collapse-transition="false"
          :unique-opened="true"
        >
          <el-menu-item index="/dashboard"><el-icon><DataBoard /></el-icon><span>工作台</span></el-menu-item>
          <el-menu-item index="/ai/chat"><el-icon><ChatDotRound /></el-icon><span>AI 对话</span></el-menu-item>
          <el-menu-item index="/ai/knowledge"><el-icon><Collection /></el-icon><span>知识库</span></el-menu-item>
          <el-sub-menu index="system">
            <template #title><el-icon><Setting /></el-icon><span>系统管理</span></template>
            <el-menu-item index="/system/users"><el-icon><User /></el-icon><span>用户管理</span></el-menu-item>
            <el-menu-item index="/system/settings"><el-icon><Tools /></el-icon><span>系统设置</span></el-menu-item>
          </el-sub-menu>
        </el-menu>
      </el-scrollbar>
    </aside>

    <main :class="['main-shell', { collapsed }]">
      <header class="topbar">
        <button class="sidebar-toggle" type="button" :aria-label="collapsed ? '展开侧边栏' : '收起侧边栏'" @click="toggleSidebar">
          <el-icon><component :is="collapsed ? Expand : Fold" /></el-icon>
        </button>

        <div class="topbar-title">
          <h1>{{ title }}</h1>
        </div>
        <div class="topbar-actions">
          <span class="topbar-date">{{ today }}</span>
          <span class="topbar-divider"></span>
          <el-dropdown @command="handleCommand">
            <div class="profile-trigger">
              <el-avatar :size="38">{{ auth.profile?.nickname?.slice(0, 1) || 'A' }}</el-avatar>
              <div class="profile-copy">
                <strong>{{ auth.profile?.nickname || '管理员' }}</strong>
                <small>系统管理员</small>
              </div>
              <el-icon class="profile-arrow"><ArrowDown /></el-icon>
            </div>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="logout">退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </header>
      <section class="page-body"><router-view /></section>
    </main>
  </div>
</template>

<style scoped>
.sidebar {
  width: 220px;
  overflow: hidden;
}

.sidebar.collapsed {
  width: 54px;
}

.brand {
  position: relative;
  flex: 0 0 64px;
  height: 64px;
  padding: 0 14px;
  color: inherit;
  text-decoration: none;
  overflow: hidden;
}

.sidebar.collapsed .brand {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
}

.sidebar.collapsed .brand-mark {
  width: 34px;
  height: 34px;
  border-radius: 10px;
}

.sidebar-nav {
  flex: 1;
  min-height: 0;
}

.sidebar-nav :deep(.sidebar-scrollbar) {
  overflow-x: hidden;
}

.sidebar-nav :deep(.el-scrollbar__bar.is-horizontal) {
  display: none;
}

.sidebar-nav :deep(.el-scrollbar__view) {
  min-height: 100%;
}

.sidebar :deep(.side-menu) {
  height: 100%;
  padding: 12px 10px;
}

.sidebar :deep(.side-menu.el-menu--collapse) {
  width: 54px;
  padding: 12px 6px;
}

.sidebar :deep(.side-menu .el-menu-item),
.sidebar :deep(.side-menu .el-sub-menu__title) {
  height: 46px;
}

.sidebar.collapsed :deep(.side-menu.el-menu--collapse .el-menu-item),
.sidebar.collapsed :deep(.side-menu.el-menu--collapse .el-sub-menu__title) {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 !important;
}

.sidebar.collapsed :deep(.side-menu.el-menu--collapse .el-menu-item > .el-icon),
.sidebar.collapsed :deep(.side-menu.el-menu--collapse .el-sub-menu__title > .el-icon) {
  margin: 0 !important;
}

.main-shell {
  width: calc(100% - 220px);
  margin-left: 220px;
}

.main-shell.collapsed {
  width: calc(100% - 54px);
  margin-left: 54px;
}

.topbar {
  z-index: 21;
}

.topbar .sidebar-toggle {
  top: 22px;
  right: auto;
  left: -16px;
}

.topbar-title h1 {
  margin-top: 0;
}

.sidebar:not(.collapsed) :deep(.side-menu .el-sub-menu .el-menu) {
  padding: 2px 0 5px;
  background: rgba(0, 0, 0, 0.08);
}

.sidebar:not(.collapsed) :deep(.side-menu .el-sub-menu .el-menu-item) {
  min-width: 0;
  height: 42px;
  margin-bottom: 2px;
  padding-left: 43px !important;
  font-size: 12px;
}

.sidebar:not(.collapsed) :deep(.side-menu .el-sub-menu .el-menu-item .el-icon) {
  margin-right: 9px;
  font-size: 15px;
}
</style>
