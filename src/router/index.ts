import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const routes: RouteRecordRaw[] = [
  { path: '/login', component: () => import('@/views/login/index.vue'), meta: { public: true } },
  {
    path: '/',
    component: () => import('@/layout/AppLayout.vue'),
    children: [
      { path: '', redirect: '/dashboard' },
      { path: 'dashboard', component: () => import('@/views/dashboard/index.vue'), meta: { title: '工作台' } },
      { path: 'ai/chat', component: () => import('@/views/ai/chat/index.vue'), meta: { title: 'AI 对话' } },
      { path: 'ai/knowledge', component: () => import('@/views/ai/knowledge/index.vue'), meta: { title: '知识库' } },
      { path: 'system/users', component: () => import('@/views/system/users/index.vue'), meta: { title: '用户管理' } },
      { path: 'system/settings', component: () => import('@/views/system/settings/index.vue'), meta: { title: '系统设置' } }
    ]
  },
  { path: '/:pathMatch(.*)*', redirect: '/dashboard' }
]

const router = createRouter({ history: createWebHistory(), routes })

router.beforeEach((to) => {
  const auth = useAuthStore()
  if (to.meta.public) {
    if (to.path === '/login' && auth.isLoggedIn) return '/dashboard'
    return true
  }
  if (!auth.isLoggedIn) return '/login?redirect=' + encodeURIComponent(to.fullPath)
  return true
})

export default router
