<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Lock, User } from '@element-plus/icons-vue'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const loading = ref(false)
const form = reactive({ username: '', password: '' })

async function submit() {
  loading.value = true
  try {
    await auth.login(form)
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/dashboard'
    router.replace(redirect)
  } catch (error: any) {
    ElMessage.error(error?.message || '登录失败')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-page">
    <section class="brand-panel">
      <div class="brand-glow brand-glow--top"></div>
      <div class="brand-glow brand-glow--bottom"></div>

      <header class="brand-header">
        <div class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 32 32" fill="none">
            <path d="M8.5 9.5 16 5l7.5 4.5v9L16 23l-7.5-4.5v-9Z" stroke="currentColor" stroke-width="1.8" />
            <path d="m8.5 18.5 7.5 4.6 7.5-4.6M16 23v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
            <circle cx="16" cy="14" r="2.7" fill="currentColor" />
          </svg>
        </div>
        <span>AI Knowledge Base</span>
      </header>

      <div class="brand-content">
        <div class="eyebrow"><span></span> AI 驱动的知识工作台</div>
        <h1>让知识，<br />真正成为生产力</h1>
        <p>汇聚团队智慧，连接每一份信息。更快地检索、理解与创造，让知识始终触手可及。</p>

        <div class="brand-tags" aria-label="产品特性">
          <span>智能检索</span>
          <span>知识沉淀</span>
          <span>团队协作</span>
        </div>
      </div>

      <footer class="brand-footer">KNOWLEDGE · CONNECTED</footer>
    </section>

    <main class="login-panel">
      <div class="login-card">
        <div class="card-header">
          <h2>欢迎回来</h2>
          <p>登录后继续探索你的知识空间</p>
        </div>

        <el-form class="login-form" label-position="top" @keyup.enter="submit">
          <el-form-item label="账号">
            <el-input
              v-model="form.username"
              :prefix-icon="User"
              size="large"
              placeholder="请输入账号"
              autocomplete="username"
            />
          </el-form-item>
          <el-form-item label="密码">
            <el-input
              v-model="form.password"
              :prefix-icon="Lock"
              type="password"
              show-password
              size="large"
              placeholder="请输入密码"
              autocomplete="current-password"
            />
          </el-form-item>

          <el-button type="primary" size="large" :loading="loading" class="login-btn" @click="submit">
            登录
            <svg v-if="!loading" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M4 10h12m-4-4 4 4-4 4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </el-button>
        </el-form>

      </div>

      <p class="security-note">
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <rect x="4.5" y="8.5" width="11" height="8" rx="2" stroke="currentColor" stroke-width="1.5" />
          <path d="M7 8.5V6.8a3 3 0 0 1 6 0v1.7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
        </svg>
        安全加密连接
      </p>
    </main>
  </div>
</template>

<style scoped>
.login-page {
  --brand: #5b7cfa;
  min-height: 100vh;
  display: grid;
  grid-template-columns: minmax(520px, 1.08fr) minmax(440px, 0.92fr);
  background: #f7f8fb;
}

.brand-panel {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 100vh;
  padding: 48px clamp(48px, 6vw, 96px) 42px;
  color: #fff;
  background: #101522;
  overflow: hidden;
  isolation: isolate;
}

.brand-panel::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -2;
  opacity: 0.38;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.055) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.055) 1px, transparent 1px);
  background-size: 72px 72px;
  mask-image: linear-gradient(to bottom, black, transparent 88%);
  pointer-events: none;
}

.brand-glow {
  position: absolute;
  z-index: -1;
  width: 430px;
  height: 430px;
  border-radius: 50%;
  filter: blur(10px);
  pointer-events: none;
}

.brand-glow--top {
  top: -250px;
  right: -120px;
  background: rgba(91, 124, 250, 0.24);
  box-shadow: 0 0 120px rgba(91, 124, 250, 0.28);
}

.brand-glow--bottom {
  bottom: -330px;
  left: -80px;
  background: rgba(92, 225, 193, 0.15);
  box-shadow: 0 0 130px rgba(92, 225, 193, 0.2);
}

.brand-header {
  display: grid;
  grid-template-columns: 42px 1fr;
  align-items: center;
  gap: 13px;
  font-size: 15px;
  font-weight: 650;
  letter-spacing: 0.035em;
}

.brand-mark {
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  color: #fff;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.08);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(10px);
}

.brand-mark svg {
  width: 27px;
  height: 27px;
}

.brand-content {
  max-width: 620px;
  margin: 8vh 0 12vh;
}

.eyebrow {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #9eafff;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.14em;
}

.eyebrow span {
  width: 24px;
  height: 1px;
  background: #8098ff;
}

.brand-content h1 {
  margin: 25px 0 24px;
  font-size: clamp(46px, 5.1vw, 72px);
  font-weight: 650;
  line-height: 1.12;
  letter-spacing: -0.045em;
}

.brand-content p {
  max-width: 510px;
  margin: 0;
  color: #9ba5b8;
  font-size: 16px;
  line-height: 1.9;
  letter-spacing: 0.015em;
}

.brand-tags {
  display: flex;
  gap: 10px;
  margin-top: 38px;
}

.brand-tags span {
  padding: 8px 13px;
  color: #bcc5d5;
  font-size: 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.035);
}

.brand-footer {
  color: #566073;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.24em;
}

.login-panel {
  position: relative;
  display: grid;
  place-items: center;
  align-content: center;
  padding: 56px clamp(42px, 6vw, 96px);
  background: #f7f8fb;
}

.login-card {
  width: 100%;
  max-width: 420px;
}

.card-header {
  margin-bottom: 42px;
}

.card-header h2 {
  margin: 0 0 10px;
  color: #151a26;
  font-size: 32px;
  font-weight: 650;
  line-height: 1.25;
  letter-spacing: -0.035em;
}

.card-header p {
  margin: 0;
  color: #929aaa;
  font-size: 14px;
}

.login-form :deep(.el-form-item) {
  margin-bottom: 25px;
}

.login-form :deep(.el-form-item__label) {
  height: auto;
  margin-bottom: 9px;
  padding: 0;
  color: #495163;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.5;
}

.login-form :deep(.el-input__wrapper) {
  min-height: 50px;
  padding: 0 15px;
  border: 1px solid #e2e5eb;
  border-radius: 11px;
  background: #fff;
  box-shadow: 0 1px 2px rgba(18, 25, 38, 0.02);
  transition: border-color 0.2s, box-shadow 0.2s;
}

.login-form :deep(.el-input__wrapper:hover) {
  border-color: #c8cfdb;
}

.login-form :deep(.el-input__wrapper.is-focus) {
  border-color: var(--brand);
  box-shadow: 0 0 0 3px rgba(91, 124, 250, 0.11);
}

.login-form :deep(.el-input__prefix) {
  margin-right: 8px;
  color: #9aa2b1;
}

.login-form :deep(.el-input__inner) {
  color: #252b38;
  font-size: 14px;
}

.login-btn {
  width: 100%;
  height: 50px;
  margin-top: 9px;
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  border: none;
  border-radius: 11px;
  background: #172033;
  box-shadow: 0 8px 20px rgba(23, 32, 51, 0.14);
  transition: transform 0.2s, background 0.2s, box-shadow 0.2s;
}

.login-btn:hover {
  background: #27334b;
  transform: translateY(-1px);
  box-shadow: 0 10px 25px rgba(23, 32, 51, 0.18);
}

.login-btn:active {
  transform: translateY(0);
}

.login-btn svg {
  width: 18px;
  margin-left: 9px;
}

.security-note {
  position: absolute;
  bottom: 28px;
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 0;
  color: #a4aab5;
  font-size: 11px;
}

.security-note svg {
  width: 14px;
  height: 14px;
}

@media (max-width: 960px) {
  .login-page {
    grid-template-columns: 1fr;
    min-height: 100svh;
  }

  .brand-panel {
    min-height: auto;
    padding: 26px 28px;
  }

  .brand-content,
  .brand-footer {
    display: none;
  }

  .brand-header {
    grid-template-columns: 36px 1fr;
  }

  .brand-mark {
    width: 36px;
    height: 36px;
    border-radius: 10px;
  }

  .brand-mark svg {
    width: 23px;
  }

  .login-panel {
    min-height: calc(100svh - 88px);
    padding: 52px 28px 80px;
  }

  .security-note {
    bottom: 22px;
  }
}

@media (max-width: 480px) {
  .brand-panel {
    padding: 22px 20px;
  }

  .login-panel {
    place-items: start stretch;
    padding: 54px 24px 76px;
  }

  .card-header {
    margin-bottom: 36px;
  }

  .card-header h2 {
    font-size: 29px;
  }

  .security-note {
    left: 50%;
    transform: translateX(-50%);
    white-space: nowrap;
  }
}

@media (prefers-reduced-motion: reduce) {
  .login-btn,
  .login-form :deep(.el-input__wrapper) {
    transition: none;
  }
}
</style>
