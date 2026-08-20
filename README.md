# ai-knowledge-base-web

一个面向 `ai-knowledge-base` 的极简 PC Web 管理端，基于 Vue 3、TypeScript、Vite、Element Plus、Pinia、Vue Router 和 Axios。

## 功能

- 登录、JWT 会话和刷新令牌轮换
- 工作台
- 用户管理
- AI 对话与 SSE 流式输出
- 知识库和文档管理

## 环境要求

- Node.js 20.19 或更高版本
- 后端服务运行在 `http://localhost:8080`

## 本地运行

```text
npm install
npm run dev
```

前端默认地址为 `http://localhost:5173`。开发环境通过 Vite 将同源 `/api` 请求原样代理到 `http://localhost:8080/api`，不会剥离 `/api` 前缀。

环境配置：

```env
VITE_APP_TITLE=AI Knowledge Base
VITE_API_BASE_URL=/api
```

项目已删除全部 Mock 能力，运行和手动验证均依赖真实后端。

## 认证接口

```text
POST /api/auth/login
POST /api/auth/refresh
POST /api/auth/logout
```

登录和刷新响应中的 Access Token、Refresh Token 与用户信息会持久化到浏览器 `localStorage`。普通请求或 SSE 建连返回 HTTP `401` 时，前端只发起一次刷新请求；并发失败请求共用同一个刷新结果。刷新成功后保存轮换后的令牌并重放原请求，刷新失败时清除会话并跳转登录页。

## 统一响应格式

除 SSE 外，后端接口统一返回：

```json
{
  "code": 200,
  "message": "OK",
  "data": {},
  "timestamp": "2026-08-18T00:00:00Z"
}
```

前端 HTTP 层仅在 `code === 200` 时判定接口调用成功并返回 `data`；其他 `code` 均按失败处理，错误提示优先使用后端的 `message`。

## 当前接口迁移范围

本次仅完成认证接口迁移。用户、知识库、文档和聊天模块已删除 Mock，并会直接请求带 `/api` 前缀的现有业务路径；这些路径需要在后续任务中逐项对齐后端 OpenAPI。

## 常用命令

```text
npm run dev
npm run type-check
npm run build
npm run preview
```

## 目录

```text
src/
├── api/
│   ├── ai/
│   ├── system/
│   ├── auth.ts
│   └── http.ts
├── layout/
├── router/
├── stores/
├── styles/
├── types/
├── utils/
└── views/
```

## 安全说明

禁止在代码或环境文件中提交真实账号、Access Token、Refresh Token 或其他密钥。当前方案按项目需求将刷新令牌保存到 `localStorage`，因此应持续避免 XSS，并限制第三方脚本来源。

