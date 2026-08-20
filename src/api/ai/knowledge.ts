import { http } from '@/api/http'
import type { KnowledgeBase, KnowledgeDocument } from '@/types'

export async function getKnowledgeListApi(): Promise<KnowledgeBase[]> {
  const data: any = await http.get('/ai/knowledge/page', {
    params: { pageNo: 1, pageSize: 100 }
  })
  return data.list ?? []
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

export async function getDocumentListApi(knowledgeId: number): Promise<KnowledgeDocument[]> {
  const data: any = await http.get('/ai/knowledge/document/page', {
    params: { pageNo: 1, pageSize: 100, knowledgeId }
  })
  return (data.list ?? []).map((item: any) => ({
    id: item.id,
    knowledgeId: item.knowledgeId,
    name: item.name,
    size: item.contentLength ?? 0,
    status: item.status === 20 || item.status === 1 ? 'COMPLETED' : item.status === 30 ? 'FAILED' : 'PARSING',
    createTime: item.createTime ?? ''
  }))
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
