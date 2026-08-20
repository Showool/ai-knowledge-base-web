<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import en from 'element-plus/es/locale/lang/en'
import { Plus, Search } from '@element-plus/icons-vue'
import { registerApi } from '@/api/auth'
import { getUserApi, getUserPageApi, updateUserStatusApi } from '@/api/system/user'
import type { RegisterRequest, User } from '@/types'

const loading = ref(false)
const keyword = ref('')
const searchedUsername = ref('')
const users = ref<User[]>([])
const page = ref(1)
const pageSize = ref(20)
const total = ref(0)
const paginationLocale = {
  ...en,
  el: {
    ...en.el,
    pagination: {
      ...en.el.pagination,
      pagesize: ''
    }
  }
}

const registerVisible = ref(false)
const registering = ref(false)
const registerFormRef = ref<FormInstance>()
const registerForm = reactive<RegisterRequest>({
  username: '',
  password: ''
})
const registerRules: FormRules<RegisterRequest> = {
  username: [
    { required: true, message: '请输入用户名', trigger: 'blur' },
    {
      pattern: /^[A-Za-z0-9_]{4,32}$/,
      message: '用户名必须为 4-32 位字母、数字或下划线',
      trigger: ['blur', 'change']
    }
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    {
      min: 8,
      max: 72,
      message: '密码长度必须为 8-72 个字符',
      trigger: ['blur', 'change']
    }
  ]
}

const detailVisible = ref(false)
const detailLoading = ref(false)
const detailUser = ref<User>()
const updatingUserId = ref('')

const beijingDateTimeFormatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23'
})

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : '请求失败'
}

function formatBeijingTime(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'

  const parts = Object.fromEntries(
    beijingDateTimeFormatter.formatToParts(date).map((part) => [part.type, part.value])
  )
  return parts.year + '-' + parts.month + '-' + parts.day + ' ' +
    parts.hour + ':' + parts.minute + ':' + parts.second
}

function roleLabel(role: User['role']) {
  return role === 'ADMIN' ? '管理员' : '普通用户'
}

async function load() {
  loading.value = true
  try {
    const result = await getUserPageApi({
      username: searchedUsername.value,
      page: page.value,
      size: pageSize.value
    })
    users.value = result.items
    total.value = result.total
  } catch (error) {
    ElMessage.error(errorMessage(error))
  } finally {
    loading.value = false
  }
}

async function search() {
  searchedUsername.value = keyword.value.trim()
  page.value = 1
  await load()
}

async function changePageSize() {
  page.value = 1
  await load()
}

function openRegister() {
  registerForm.username = ''
  registerForm.password = ''
  registerVisible.value = true
}

async function register() {
  const valid = await registerFormRef.value?.validate().catch(() => false)
  if (!valid) return

  registering.value = true
  try {
    await registerApi({
      username: registerForm.username.trim(),
      password: registerForm.password
    })
    ElMessage.success('用户创建成功')
    registerVisible.value = false
    page.value = 1
    await load()
  } catch (error) {
    ElMessage.error(errorMessage(error))
  } finally {
    registering.value = false
  }
}

async function openDetail(row: User) {
  detailVisible.value = true
  detailLoading.value = true
  detailUser.value = undefined
  try {
    const result = await getUserApi(row.id)
    detailUser.value = { id: row.id, ...result }
  } catch (error) {
    detailVisible.value = false
    ElMessage.error(errorMessage(error))
  } finally {
    detailLoading.value = false
  }
}

async function changeStatus(row: User, value: string | number | boolean) {
  if (value !== 'ENABLED' && value !== 'DISABLED') return

  updatingUserId.value = row.id
  try {
    await updateUserStatusApi(row.id, value)
    row.status = value
    ElMessage.success('状态已更新')
  } catch (error) {
    ElMessage.error(errorMessage(error))
  } finally {
    updatingUserId.value = ''
  }
}

onMounted(load)
</script>

<template>
  <el-card class="users-card" shadow="never">
    <div class="toolbar users-toolbar">
      <div>
        <div class="section-heading">
          <h2>成员列表</h2>
          <p>管理系统成员及其账号状态</p>
        </div>
        <div class="toolbar-left user-search">
          <el-input
            v-model="keyword"
            class="search-box"
            clearable
            placeholder="按用户名模糊查询"
            :prefix-icon="Search"
            @clear="search"
            @keyup.enter="search"
          />
          <el-button @click="search">查询</el-button>
        </div>
      </div>
      <el-button type="primary" :icon="Plus" @click="openRegister">新增用户</el-button>
    </div>

    <el-table :data="users" v-loading="loading">
      <el-table-column label="用户名" min-width="180">
        <template #default="{ row }">
          <el-button class="username-button" link type="primary" @click="openDetail(row)">
            {{ row.username }}
          </el-button>
        </template>
      </el-table-column>
      <el-table-column label="角色" min-width="130">
        <template #default="{ row }">
          <el-tag :type="row.role === 'ADMIN' ? 'danger' : 'info'" effect="plain">
            {{ roleLabel(row.role) }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="状态" min-width="170">
        <template #default="{ row }">
          <span class="status-label" :class="{ disabled: row.status === 'DISABLED' }">
            {{ row.status === 'ENABLED' ? '启用' : '停用' }}
          </span>
          <el-switch
            :model-value="row.status"
            active-value="ENABLED"
            inactive-value="DISABLED"
            :loading="updatingUserId === row.id"
            :disabled="Boolean(updatingUserId)"
            class="status-switch"
            @change="changeStatus(row, $event)"
          />
        </template>
      </el-table-column>
      <el-table-column label="创建时间（北京时间）" min-width="200">
        <template #default="{ row }">{{ formatBeijingTime(row.createTime) }}</template>
      </el-table-column>
      <el-table-column label="更新时间（北京时间）" min-width="200">
        <template #default="{ row }">{{ formatBeijingTime(row.updateTime) }}</template>
      </el-table-column>
    </el-table>

    <el-config-provider :locale="paginationLocale">
      <el-pagination
        v-model:current-page="page"
        v-model:page-size="pageSize"
        class="user-pagination"
        :page-sizes="[10, 20, 50, 100]"
        :total="total"
        layout="total, sizes, prev, pager, next"
        @current-change="load"
        @size-change="changePageSize"
      />
    </el-config-provider>
  </el-card>

  <el-dialog v-model="registerVisible" title="新增用户" width="480px" destroy-on-close>
    <el-form
      ref="registerFormRef"
      :model="registerForm"
      :rules="registerRules"
      label-position="top"
      @submit.prevent="register"
    >
      <el-form-item label="用户名" prop="username">
        <el-input
          v-model="registerForm.username"
          maxlength="32"
          placeholder="4-32 位字母、数字或下划线"
          autocomplete="off"
        />
      </el-form-item>
      <el-form-item label="密码" prop="password">
        <el-input
          v-model="registerForm.password"
          type="password"
          minlength="8"
          maxlength="72"
          show-password
          placeholder="8-72 个字符"
          autocomplete="new-password"
          @keyup.enter="register"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button :disabled="registering" @click="registerVisible = false">取消</el-button>
      <el-button type="primary" :loading="registering" @click="register">创建用户</el-button>
    </template>
  </el-dialog>

  <el-dialog v-model="detailVisible" title="用户详情" width="520px">
    <div v-loading="detailLoading" class="detail-content">
      <el-descriptions v-if="detailUser" :column="1" border>
        <el-descriptions-item label="用户名">{{ detailUser.username }}</el-descriptions-item>
        <el-descriptions-item label="角色">{{ roleLabel(detailUser.role) }}</el-descriptions-item>
        <el-descriptions-item label="状态">
          {{ detailUser.status === 'ENABLED' ? '启用' : '停用' }}
        </el-descriptions-item>
        <el-descriptions-item label="创建时间">
          {{ formatBeijingTime(detailUser.createTime) }}
        </el-descriptions-item>
        <el-descriptions-item label="更新时间">
          {{ formatBeijingTime(detailUser.updateTime) }}
        </el-descriptions-item>
      </el-descriptions>
    </div>
  </el-dialog>
</template>

<style scoped>
.user-search {
  margin-top: 18px;
}

.username-button.el-button.is-link {
  height: auto;
  padding: 0;
  border-color: transparent !important;
  background: transparent !important;
  color: var(--brand) !important;
  box-shadow: none;
  font-weight: 600;
}

.username-button.el-button.is-link:hover,
.username-button.el-button.is-link:focus {
  border-color: transparent !important;
  background: transparent !important;
  color: #4969e8 !important;
}

.status-switch {
  margin-left: 10px;
}

.user-pagination {
  justify-content: flex-end;
  margin-top: 20px;
}

.detail-content {
  min-height: 180px;
}
</style>