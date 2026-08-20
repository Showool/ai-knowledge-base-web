import axios, {
  AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig
} from 'axios'
import { accessToken, clearAuthSession, refreshToken, saveAuthSession } from '@/utils/authSession'
import type { ApiResponse, TokenResponse } from '@/types'

export const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || '/api'

export const http = axios.create({
  baseURL: apiBaseUrl,
  timeout: 30_000
})

const refreshClient = axios.create({
  baseURL: apiBaseUrl,
  timeout: 30_000
})

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _authRetry?: boolean
}

let refreshPromise: Promise<TokenResponse> | null = null
let redirectingToLogin = false

function isApiResponse<T>(value: unknown): value is ApiResponse<T> {
  if (!value || typeof value !== 'object') return false
  const body = value as Partial<ApiResponse<T>>
  return typeof body.code === 'number' && typeof body.message === 'string' && 'data' in body
}

function apiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data
    if (isApiResponse(body)) return body.message || '请求失败'
  }
  return error instanceof Error ? error.message : '请求失败'
}

function normalizeRequestError(error: unknown): Error {
  if (error instanceof Error && !axios.isAxiosError(error)) return error
  return new Error(apiErrorMessage(error))
}

function currentRoute() {
  return location.pathname + location.search + location.hash
}

function redirectToLogin() {
  if (redirectingToLogin || location.pathname === '/login') return
  redirectingToLogin = true
  const redirect = encodeURIComponent(currentRoute())
  location.replace('/login?redirect=' + redirect)
}

export function invalidateAuthSession() {
  clearAuthSession()
  redirectToLogin()
}

function unwrapResponse<T>(response: AxiosResponse<ApiResponse<T>>): T {
  const body = response.data
  if (!isApiResponse<T>(body)) throw new Error('后端响应格式不正确')
  if (body.code !== 200) throw new Error(body.message || '请求失败')
  return body.data
}

function isAuthenticationEndpoint(url?: string) {
  return Boolean(url && (
    url.includes('/auth/register') ||
    url.includes('/auth/login') ||
    url.includes('/auth/refresh')
  ))
}

export function refreshAccessToken(): Promise<TokenResponse> {
  if (refreshPromise) return refreshPromise

  const currentRefreshToken = refreshToken.value
  if (!currentRefreshToken) {
    invalidateAuthSession()
    return Promise.reject(new Error('登录状态已失效，请重新登录'))
  }

  refreshPromise = refreshClient
    .post<ApiResponse<TokenResponse>>('/auth/refresh', {
      refreshToken: currentRefreshToken
    })
    .then(unwrapResponse)
    .then((result) => {
      saveAuthSession(result)
      return result
    })
    .catch((error) => {
      invalidateAuthSession()
      throw normalizeRequestError(error)
    })
    .finally(() => {
      refreshPromise = null
    })

  return refreshPromise
}

http.interceptors.request.use((config) => {
  if (accessToken.value) config.headers.Authorization = 'Bearer ' + accessToken.value
  return config
})

http.interceptors.response.use(
  (response) => unwrapResponse(response),
  async (error: AxiosError) => {
    const config = error.config as RetryableRequestConfig | undefined
    const unauthorized = error.response?.status === 401
    const authenticationEndpoint = isAuthenticationEndpoint(config?.url)

    if (unauthorized && config?._authRetry) {
      invalidateAuthSession()
      return Promise.reject(normalizeRequestError(error))
    }

    const currentAuthorization = accessToken.value ? 'Bearer ' + accessToken.value : ''
    const requestAuthorization = config?.headers.get('Authorization')
    const canReuseCurrentToken =
      unauthorized &&
      config &&
      !authenticationEndpoint &&
      currentAuthorization &&
      requestAuthorization !== currentAuthorization

    if (canReuseCurrentToken) {
      config._authRetry = true
      config.headers.Authorization = currentAuthorization
      return http.request(config)
    }

    const canRefresh =
      unauthorized &&
      config &&
      !authenticationEndpoint

    if (!canRefresh) return Promise.reject(normalizeRequestError(error))

    config._authRetry = true
    const result = await refreshAccessToken()
    config.headers.Authorization = 'Bearer ' + result.accessToken
    return http.request(config)
  }
)
