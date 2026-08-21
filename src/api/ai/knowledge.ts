import { http } from '@/api/http'
import type { KnowledgeBase, KnowledgeDocument, PageResult } from '@/types'

interface KnowledgeDocumentPageItem {
  id: number
  knowledgeId: number
  name: string
  contentLength?: number
  status: number
  createTime?: string
}

export async function getKnowledgeListApi(): Promise<PageResult<KnowledgeBase>> {
  return await http.get<unknown, PageResult<KnowledgeBase>>('/ai/knowledge/page', {
    params: { pageNo: 1, pageSize: 100 }
  })
}

export async function createKnowledgeApi(data: Pick<KnowledgeBase, 'name' | 'description'>) {
  return http.post('/ai/knowledge/create', {
    ...data,
    topK: 5,
    similarityThreshold: 0.7
  })
}

export async function deleteKnowledgeApi(id: number) {
  return http.delete('/ai/knowledge/delete', { params: { id } })
}

export async function getDocumentListApi(knowledgeId: number): Promise<PageResult<KnowledgeDocument>> {
  const result = await http.get<unknown, PageResult<KnowledgeDocumentPageItem>>('/ai/knowledge/document/page', {
    params: { pageNo: 1, pageSize: 100, knowledgeId }
  })
  return {
    total: result.total,
    items: result.items.map((item) => ({
      id: item.id,
      knowledgeId: item.knowledgeId,
      name: item.name,
      size: item.contentLength ?? 0,
      status: item.status === 20 || item.status === 1 ? 'COMPLETED' : item.status === 30 ? 'FAILED' : 'PARSING',
      createTime: item.createTime ?? ''
    }))
  }
}

export async function uploadDocumentApi(knowledgeId: number, file: File) {
  const form = new FormData()
  form.append('file', file)
  const fileUrl: any = await http.post('/infra/file/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' }
  })
  const url = typeof fileUrl === 'string' ? fileUrl : fileUrl?.data ?? fileUrl?.url

  return http.post('/ai/knowledge/document/create-list', {
    knowledgeId,
    segmentMaxTokens: 500,
    list: [{ name: file.name, url }]
  })
}

export async function deleteDocumentApi(id: number) {
  return http.delete('/ai/knowledge/document/delete', { params: { id } })
}
