import { http } from '@/api/http'
import type { PageResult, User } from '@/types'

export interface UserPageParams {
  username?: string
  page?: number
  size?: number
}

export async function getUserPageApi(params: UserPageParams = {}): Promise<PageResult<User>> {
  return await http.post('/admin/users/list', {
    username: params.username?.trim() || null,
    page: params.page ?? 1,
    size: params.size ?? 20
  }) as PageResult<User>
}

export async function getUserApi(id: string): Promise<Omit<User, 'id'>> {
  return await http.get('/admin/users/' + id) as Omit<User, 'id'>
}

export async function updateUserStatusApi(id: string, status: User['status']): Promise<void> {
  await http.put('/admin/users/status', { id, status })
}