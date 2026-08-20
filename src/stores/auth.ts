import { computed } from 'vue'
import { defineStore } from 'pinia'
import { loginApi, logoutApi } from '@/api/auth'
import {
  accessToken,
  clearAuthSession,
  refreshToken,
  saveAuthSession,
  userProfile
} from '@/utils/authSession'
import type { LoginRequest } from '@/types'

export const useAuthStore = defineStore('auth', () => {
  const token = accessToken
  const profile = userProfile
  const isLoggedIn = computed(() =>
    Boolean(accessToken.value && refreshToken.value && userProfile.value)
  )

  async function login(data: LoginRequest) {
    const result = await loginApi(data)
    saveAuthSession(result)
  }

  async function logout() {
    try {
      await logoutApi()
    } finally {
      clearAuthSession()
    }
  }

  return { token, profile, isLoggedIn, login, logout }
})
