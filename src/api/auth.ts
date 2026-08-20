import { http } from './http'
import type { AuthUser, LoginRequest, RegisterRequest, TokenResponse } from '@/types'

export async function registerApi(data: RegisterRequest): Promise<AuthUser> {
  return await http.post('/auth/register', data) as AuthUser
}

export async function loginApi(data: LoginRequest): Promise<TokenResponse> {
  return await http.post('/auth/login', data) as TokenResponse
}

export async function logoutApi(): Promise<void> {
  await http.post('/auth/logout')
}