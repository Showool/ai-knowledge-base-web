<script setup lang="ts">
import { reactive } from 'vue'
import { ElMessage } from 'element-plus'
import { apiBaseUrl } from '@/api/http'

const saved = JSON.parse(localStorage.getItem('akb_ui_settings') || '{}')
const form = reactive({
  appName: saved.appName || 'AI Knowledge Base',
  defaultModel: saved.defaultModel || 'gpt-5.6',
  maxUploadMb: saved.maxUploadMb || 15
})

function save() {
  localStorage.setItem('akb_ui_settings', JSON.stringify(form))
  ElMessage.success('设置已保存到浏览器')
}
</script>

<template>
  <div class="settings-grid">
    <el-card shadow="never">
      <template #header><strong>基础设置</strong></template>
      <el-form label-position="top" style="max-width: 560px">
        <el-form-item label="系统名称"><el-input v-model="form.appName" /></el-form-item>
        <el-form-item label="默认模型"><el-input v-model="form.defaultModel" /></el-form-item>
        <el-form-item label="单文件上传上限（MB）"><el-input-number v-model="form.maxUploadMb" :min="1" :max="100" /></el-form-item>
        <el-button type="primary" @click="save">保存</el-button>
      </el-form>
    </el-card>
    <el-card shadow="never">
      <template #header><strong>运行信息</strong></template>
      <el-descriptions :column="1" border>
        <el-descriptions-item label="API Base URL">{{ apiBaseUrl }}</el-descriptions-item>
        <el-descriptions-item label="前端栈">Vue 3 + TypeScript + Element Plus + Pinia</el-descriptions-item>
        <el-descriptions-item label="路由策略">静态最小路由，可后续替换为后端动态菜单</el-descriptions-item>
      </el-descriptions>
    </el-card>
  </div>
</template>
