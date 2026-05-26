const API_BASE = window.location.protocol === 'file:'
  ? 'http://localhost:3456/api'
  : '/api'

export class ApiError extends Error {
  status: number
  code: string
  action: string
  constructor(message: string, status: number, code: string, action: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.action = action
  }
}

async function request(method: string, endpoint: string, body: unknown = null) {
  const options: RequestInit = {
    method,
    headers: { 'Content-Type': 'application/json' },
  }
  if (body) options.body = JSON.stringify(body)
  const res = await fetch(`${API_BASE}${endpoint}`, options)

  if (!res.ok) {
    let data: Record<string, unknown> = {}
    try {
      data = await res.json()
    } catch {
      throw new ApiError(`HTTP Error ${res.status}`, res.status, 'UNKNOWN', 'retry')
    }

    const err = (data.error as Record<string, string>) || {}
    const code = err.code || (data.code as string) || 'UNKNOWN'
    const message = err.message || (data.message as string) || `HTTP Error ${res.status}`

    if (res.status === 503) {
      throw new ApiError('RAGFlow 服务不可用，请确认 Docker 容器是否正常运行', res.status, 'RAGFLOW_UNAVAILABLE', 'check_ragflow')
    }
    if (res.status === 400 && code === 'API_KEY_MISSING') {
      throw new ApiError('请先配置 API Key 后再提问', res.status, 'API_KEY_MISSING', 'open_settings')
    }
    if (res.status === 409) {
      throw new ApiError(message, res.status, code, 'retry')
    }

    throw new ApiError(message, res.status, code, 'retry')
  }

  return res.json()
}

export const api = {
  getStatus: () => request('GET', '/status'),
  getHealth: () => request('GET', '/ragflow/health'),
  startRagflow: () => request('POST', '/ragflow/start'),
  stopRagflow: () => request('POST', '/ragflow/stop'),
  initKb: () => request('POST', '/kb/init'),
  getKbList: () => request('GET', '/kb/list'),
  sendMessage: (message, datasets, sources) => request('POST', '/chat', { message, datasets, sources }),
  getLlmConfig: () => request('GET', '/llm/config'),
  setLlmConfig: (config) => request('POST', '/llm/config', config),
  getKbFiles: () => request('GET', '/kb/files'),
  getIntegrations: () => request('GET', '/platform/integrations'),
  connectPlatform: (platform, config) => request('POST', '/platform/connect', { platform, config }),
  getDocsPath: () => request('GET', '/docs/path'),
  setDocsPath: (docsPath) => request('POST', '/docs/path', { docsPath }),
  refreshDocs: () => request('POST', '/docs/refresh'),
  getWecomConfig: () => request('GET', '/wecom/config'),
  getMpConfig: () => request('GET', '/wechat/mp/config'),
  saveMpConfig: (config) => request('POST', '/wechat/mp/config', config),
}
