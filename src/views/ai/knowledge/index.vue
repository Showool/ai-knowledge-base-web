<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type UploadFile } from 'element-plus'
import { Collection, Plus, UploadFilled } from '@element-plus/icons-vue'
import {
  createKnowledgeApi,
  deleteDocumentApi,
  deleteKnowledgeApi,
  getDocumentListApi,
  getKnowledgeListApi,
  uploadDocumentApi
} from '@/api/ai/knowledge'
import type { KnowledgeBase, KnowledgeDocument } from '@/types'

const loading = ref(false)
const uploading = ref(false)
const knowledgeList = ref<KnowledgeBase[]>([])
const selectedId = ref<number>()
const documents = ref<KnowledgeDocument[]>([])
const createVisible = ref(false)
const form = reactive({ name: '', description: '' })
const selectedKnowledge = computed(() => knowledgeList.value.find((item) => item.id === selectedId.value))

async function loadKnowledge() {
  loading.value = true
  try {
    knowledgeList.value = (await getKnowledgeListApi()).items
    if (!selectedId.value && knowledgeList.value.length) selectedId.value = knowledgeList.value[0].id
    if (selectedId.value) await loadDocuments()
  } finally {
    loading.value = false
  }
}

async function loadDocuments() {
  if (!selectedId.value) return
  documents.value = (await getDocumentListApi(selectedId.value)).items
}

async function selectKnowledge(id: number) {
  selectedId.value = id
  await loadDocuments()
}

async function createKnowledge() {
  if (!form.name.trim()) return ElMessage.warning('请输入知识库名称')
  await createKnowledgeApi(form)
  form.name = ''
  form.description = ''
  createVisible.value = false
  ElMessage.success('知识库已创建')
  selectedId.value = undefined
  loadKnowledge()
}

async function removeKnowledge(item: KnowledgeBase) {
  await ElMessageBox.confirm(`删除知识库「${item.name}」及其文档？`, '危险操作', { type: 'warning' })
  await deleteKnowledgeApi(item.id)
  if (selectedId.value === item.id) selectedId.value = undefined
  ElMessage.success('已删除')
  loadKnowledge()
}

async function onFileChange(uploadFile: UploadFile) {
  const file = uploadFile.raw
  if (!file || !selectedId.value) return
  if (file.size > 15 * 1024 * 1024) return ElMessage.error('单个文件不能超过 15 MB')
  uploading.value = true
  try {
    await uploadDocumentApi(selectedId.value, file)
    ElMessage.success('上传成功，已进入解析流程')
    await loadKnowledge()
    await loadDocuments()
  } catch (error: any) {
    ElMessage.error(error?.message || '上传失败')
  } finally {
    uploading.value = false
  }
}

async function removeDocument(doc: KnowledgeDocument) {
  await ElMessageBox.confirm(`确认删除文档「${doc.name}」？`, '提示', { type: 'warning' })
  await deleteDocumentApi(doc.id)
  await loadKnowledge()
  await loadDocuments()
}

function prettySize(bytes: number) {
  if (!bytes) return '-'
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

onMounted(loadKnowledge)
</script>

<template>
  <div class="knowledge-layout" v-loading="loading">
    <el-card shadow="never" class="knowledge-list-card">
      <div class="panel-title">
        <div class="panel-title-copy"><strong>知识空间</strong><span>{{ knowledgeList.length }} 个知识库</span></div>
        <el-button type="primary" circle :icon="Plus" aria-label="新建知识库" @click="createVisible = true" />
      </div>

      <div class="knowledge-list">
        <button v-for="item in knowledgeList" :key="item.id" class="knowledge-item" :class="{ active: selectedId === item.id }" @click="selectKnowledge(item.id)">
          <div class="knowledge-item-main">
            <span class="knowledge-item-icon"><el-icon><Collection /></el-icon></span>
            <div><strong>{{ item.name }}</strong><span>{{ item.documentCount || 0 }} 个文档</span></div>
          </div>
          <el-button link type="danger" @click.stop="removeKnowledge(item)">删除</el-button>
        </button>
      </div>
    </el-card>

    <el-card shadow="never" class="document-card">
      <template v-if="selectedKnowledge">
        <div class="document-header">
          <div><h2>{{ selectedKnowledge.name }}</h2><p>{{ selectedKnowledge.description || '暂无知识库描述' }}</p></div>
          <el-upload :auto-upload="false" :show-file-list="false" :on-change="onFileChange" accept=".pdf,.doc,.docx,.txt,.md,.markdown,.html,.csv,.xlsx,.pptx">
            <el-button type="primary" :loading="uploading" :icon="UploadFilled">上传文档</el-button>
          </el-upload>
        </div>

        <el-alert title="文档上传后将自动进入解析流程，支持 PDF、Word、Markdown 等常用格式。" type="info" :closable="false" show-icon />
        <el-table :data="documents" style="margin-top: 20px">
          <el-table-column prop="name" label="文档名称" min-width="260" />
          <el-table-column label="文件大小" width="120"><template #default="{ row }">{{ prettySize(row.size) }}</template></el-table-column>
          <el-table-column label="解析状态" width="130">
            <template #default="{ row }"><el-tag :type="row.status === 'COMPLETED' ? 'success' : row.status === 'FAILED' ? 'danger' : 'warning'" round>{{ row.status }}</el-tag></template>
          </el-table-column>
          <el-table-column prop="createTime" label="创建时间" min-width="180" />
          <el-table-column label="操作" width="100"><template #default="{ row }"><el-button link type="danger" @click="removeDocument(row)">删除</el-button></template></el-table-column>
        </el-table>
      </template>
      <el-empty v-else description="创建知识库后开始沉淀内容" />
    </el-card>
  </div>

  <el-dialog v-model="createVisible" title="新建知识库" width="520px">
    <el-form label-position="top">
      <el-form-item label="名称"><el-input v-model="form.name" placeholder="例如：产品使用手册" /></el-form-item>
      <el-form-item label="描述"><el-input v-model="form.description" type="textarea" :rows="3" placeholder="简要描述知识库的内容范围" /></el-form-item>
    </el-form>
    <template #footer><el-button @click="createVisible = false">取消</el-button><el-button type="primary" @click="createKnowledge">创建知识库</el-button></template>
  </el-dialog>
</template>
