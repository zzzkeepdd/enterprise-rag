import { create } from 'zustand'
import { api, ApiError } from '../lib/api'

const useStore = create((set, get) => ({
  status: { docker: false, ragflow: false, ready: false, docsPath: null },
  knowledgeBases: [],
  selectedKb: 'all',
  messages: [],
  loading: false,
  llmConfig: { apiKey: '', baseUrl: '', model: 'deepseek-chat', strictMode: false },
  initProgress: null,
  wizardSkipped: false,
  settingsOpen: false,
  integrationsOpen: false,
  integrations: [],
  selectedSources: { depts: [], files: [] },
  kbFiles: {},
  docsPath: '',
  autoDiscovered: true,
  wecomConfigured: false,

  fetchStatus: async () => {
    const status = await api.getStatus()
    set({ status, docsPath: status.docsPath || '', autoDiscovered: status.autoDiscovered, wecomConfigured: status.wecomConfigured || false })
    return status
  },

  fetchKbList: async () => {
    const kbs = await api.getKbList()
    set({ knowledgeBases: kbs })
    return kbs
  },

  startRagflow: async () => {
    set({ initProgress: { step: 'starting', text: '正在启动 RAGFlow Docker 容器...' } })
    const result = await api.startRagflow()
    if (result.error) {
      set({ initProgress: { step: 'error', text: result.error } })
      return result
    }
    set({ initProgress: { step: 'waiting', text: 'RAGFlow 容器已启动，等待服务初始化（约2-5分钟）...' } })
    return result
  },

  pollRagflowReady: async () => {
    const maxRetries = 60
    for (let i = 0; i < maxRetries; i++) {
      await new Promise((r) => setTimeout(r, 5000))
      const health = await api.getHealth()
      if (health.running) {
        set({ initProgress: { step: 'ready', text: 'RAGFlow 服务就绪！' } })
        return true
      }
      set({ initProgress: { step: 'waiting', text: `RAGFlow 服务初始化中... (${i + 1}/${maxRetries})` } })
    }
    set({ initProgress: { step: 'error', text: 'RAGFlow 启动超时，请检查 Docker 日志' } })
    return false
  },

  initKnowledgeBases: async () => {
    set({ initProgress: { step: 'indexing', text: '正在上传文档、构建知识库索引...' } })
    const result = await api.initKb()
    if (result.success) {
      set({ initProgress: { step: 'done', text: '知识库初始化完成！' } })
      get().fetchKbList()
    } else {
      set({ initProgress: { step: 'error', text: `初始化失败: ${result.error}` } })
    }
    return result
  },

  sendMessage: async (content) => {
    const { selectedKb, knowledgeBases, messages, selectedSources } = get()
    set({ messages: [...messages, { role: 'user', content, id: Date.now().toString() }], loading: true })

    const datasets =
      selectedKb === 'all'
        ? knowledgeBases.filter((kb) => kb.datasetId).map((kb) => kb.datasetId)
        : [knowledgeBases.find((kb) => kb.id === selectedKb)?.datasetId].filter(Boolean)

    try {
      const response = await api.sendMessage(content, datasets, selectedSources)
      set((s) => ({
        messages: [...s.messages, { ...response, id: (Date.now() + 1).toString() }],
        loading: false,
      }))
    } catch (e) {
      const err = e instanceof ApiError ? e : null
      if (err?.code === 'API_KEY_MISSING') {
        set((s) => ({
          messages: [...s.messages, { role: 'assistant', content: '', id: (Date.now() + 1).toString(), sources: [], errorCode: 'API_KEY_MISSING' }],
          loading: false,
        }))
      } else if (err?.code === 'RAGFLOW_UNAVAILABLE') {
        set((s) => ({
          messages: [...s.messages, { role: 'assistant', content: '', id: (Date.now() + 1).toString(), sources: [], errorCode: 'RAGFLOW_UNAVAILABLE' }],
          loading: false,
        }))
      } else {
        set((s) => ({
          messages: [...s.messages, { role: 'assistant', content: `请求失败: ${e.message || '请检查网络连接和配置'}`, id: (Date.now() + 1).toString(), sources: [] }],
          loading: false,
        }))
      }
    }
  },

  setSelectedKb: (id) => set({ selectedKb: id }),

  setSelectedSources: (sources) => set({ selectedSources: sources }),

  fetchKbFiles: async () => {
    const files = await api.getKbFiles()
    set({ kbFiles: files })
  },

  fetchLlmConfig: async () => {
    const config = await api.getLlmConfig()
    set({ llmConfig: config })
    return config
  },

  updateLlmConfig: async (config) => {
    const result = await api.setLlmConfig(config)
    if (result.success) set({ llmConfig: result.config })
    return result
  },

  openSettings: () => set({ settingsOpen: true }),
  closeSettings: () => set({ settingsOpen: false }),
  openIntegrations: () => set({ integrationsOpen: true }),
  closeIntegrations: () => set({ integrationsOpen: false }),
  clearInitProgress: () => set({ initProgress: null }),
  skipWizard: () => set({ wizardSkipped: true, initProgress: null }),

  selectFolder: async (browserPath?: string) => {
    let path = browserPath
    if (!path) {
      const api = (window as any).electronAPI
      if (api?.selectFolder) {
        path = await api.selectFolder()
        if (!path) return { success: false, error: 'canceled' }
        await api.setDocsPath(path)
      } else {
        return { success: false, error: 'no dialog' }
      }
    }
    set({ docsPath: path, autoDiscovered: false })
    try {
      const result = await api.setDocsPath(path)
      set({ docsPath: result.docsPath || path, knowledgeBases: result.knowledgeBases || [] })
      try {
        const kbs = await api.getKbList()
        set({ knowledgeBases: kbs })
        return { success: true, count: kbs.length }
      } catch { return { success: true, count: result.knowledgeBases?.length || 0 } }
    } catch (e: any) {
      return { success: false, error: e.message || String(e) }
    }
  },

  refreshDocs: async () => {
    const result = await api.refreshDocs()
    if (result.success) {
      set({ knowledgeBases: result.knowledgeBases })
    }
  },

  fetchWecomConfig: async () => {
    const config = await api.getWecomConfig()
    set({ wecomConfigured: config.configured })
    return config
  },
}))

export default useStore
