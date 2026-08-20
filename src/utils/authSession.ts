import { ref } from 'vue'
import type { TokenResponse, UserProfile } from '@/types'

const ACCESS_TOKEN_KEY = 'akb_access_token'
const REFRESH_TOKEN_KEY = 'akb_refresh_token'
const USER_PROFILE_KEY = 'akb_user_profile'

function readProfile(): UserProfile | null {
  const raw = localStorage.getItem(USER_PROFILE_KEY)
  if (!raw) return null

  try {
    const value = JSON.parse(raw) as Partial<UserProfile>
    if (
      typeof value.id !== 'number' ||
      typeof value.username !== 'string' ||
      typeof value.nickname !== 'string' ||
      !Array.isArray(value.roles)
    ) {
      return null
    }
    return value as UserProfile
  } catch {
    return null
  }
}

function clearStoredSession() {
  localStorage.removeItem(ACCESS_TOKEN_KEY)
  localStorage.removeItem(REFRESH_TOKEN_KEY)
  localStorage.removeItem(USER_PROFILE_KEY)
}

const storedAccessToken = localStorage.getItem(ACCESS_TOKEN_KEY) || ''
const storedRefreshToken = localStorage.getItem(REFRESH_TOKEN_KEY) || ''
const storedProfile = readProfile()
const hasCompleteSession = Boolean(storedAccessToken && storedRefreshToken && storedProfile)

if (!hasCompleteSession) clearStoredSession()

export const accessToken = ref(hasCompleteSession ? storedAccessToken : '')
export const refreshToken = ref(hasCompleteSession ? storedRefreshToken : '')
export const userProfile = ref<UserProfile | null>(hasCompleteSession ? storedProfile : null)

function mapProfile(result: TokenResponse): UserProfile {
  return {
    id: result.user.id,
    username: result.user.username,
    nickname: result.user.username,
    roles: result.user.role ? [result.user.role] : []
  }
}

export function saveAuthSession(result: TokenResponse) {
  const profile = mapProfile(result)
  accessToken.value = result.accessToken
  refreshToken.value = result.refreshToken
  userProfile.value = profile
  localStorage.setItem(ACCESS_TOKEN_KEY, result.accessToken)
  localStorage.setItem(REFRESH_TOKEN_KEY, result.refreshToken)
  localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profile))
}

export function clearAuthSession() {
  accessToken.value = ''
  refreshToken.value = ''
  userProfile.value = null
  clearStoredSession()
}
