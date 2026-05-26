import { useState, useEffect } from 'react'
import { X, Key, Globe, Cpu, Shield, Save } from 'lucide-react'
import useStore from '../hooks/useStore'
import { cn } from '../lib/utils'

export default function SettingsModal() {
  const { llmConfig, closeSettings, updateLlmConfig, fetchLlmConfig } = useStore()
  const [apiKey, setApiKey] = useState('')
  const [baseUrl, setBaseUrl] = useState('')
  const [model, setModel] = useState('')
  const [strictMode, setStrictMode] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setApiKey(llmConfig.apiKey || '')
    setBaseUrl(llmConfig.baseUrl || '')
    setModel(llmConfig.model || '')
    setStrictMode(llmConfig.strictMode || false)
  }, [llmConfig])

  const handleSave = async () => {
    setError('')
    try {
      await updateLlmConfig({ apiKey, baseUrl, model, strictMode })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch (e: any) {
      setError(e.message || '保存失败，请重试')
    }
  }

  const handleBackdrop = (e) => {
    if (e.target === e.currentTarget) closeSettings()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={handleBackdrop}>
      <div className="glass-card w-full max-w-md p-6 m-4 animate-slide-up shadow-2xl shadow-accent-500/5">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-base font-semibold text-slate-200">LLM 配置</h2>
          <button onClick={closeSettings} className="p-1.5 rounded-lg hover:bg-white/5 text-slate-300 hover:text-slate-200 transition-colors">
            <X size={16} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="flex items-center gap-2 text-xs text-slate-300 mb-1.5">
              <Key size={12} /> API Key
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="sk-..."
              className="w-full bg-surface-950 border border-white/[0.06] rounded-xl px-3.5 py-2.5 text-sm text-slate-200 placeholder-slate-600 outline-none focus:border-accent-500/30 transition-all"
            />
          </div>
          <div>
            <label className="flex items-center gap-2 text-xs text-slate-300 mb-1.5">
              <Globe size={12} /> Base URL
            </label>
            <input
              type="text"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://api.deepseek.com/v1"
              className="w-full bg-surface-950 border border-white/[0.06] rounded-xl px-3.5 py-2.5 text-sm text-slate-200 placeholder-slate-600 outline-none focus:border-accent-500/30 transition-all"
            />
          </div>
          <div>
            <label className="flex items-center gap-2 text-xs text-slate-300 mb-1.5">
              <Cpu size={12} /> 模型名称
            </label>
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="deepseek-chat"
              className="w-full bg-surface-950 border border-white/[0.06] rounded-xl px-3.5 py-2.5 text-sm text-slate-200 placeholder-slate-600 outline-none focus:border-accent-500/30 transition-all"
            />
          </div>
          <div className="flex items-center justify-between py-2">
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <Shield size={12} /> 严格模式
            </label>
            <button
              onClick={() => setStrictMode(!strictMode)}
              className={cn(
                'relative w-9 h-5 rounded-full transition-all',
                strictMode ? 'bg-accent-500' : 'bg-slate-700'
              )}
            >
              <div
                className={cn(
                  'absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all shadow',
                  strictMode ? 'left-[18px]' : 'left-0.5'
                )}
              />
            </button>
          </div>
          <p className="text-[11px] text-slate-300 leading-relaxed">
            严格模式下，AI 仅基于知识库文档内容回答，不会引入外部知识。关闭后 AI 可结合自身能力补充回答。
          </p>
        </div>

          {error && (
            <div className="px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-400">
              {error}
            </div>
          )}

          <button
          onClick={handleSave}
          className={cn(
            'w-full mt-6 py-2.5 rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2',
            saved
              ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400'
              : 'bg-accent-500 text-white hover:bg-accent-400'
          )}
        >
          {saved ? (
            <>✓ 已保存</>
          ) : (
            <>
              <Save size={14} /> 保存配置
            </>
          )}
        </button>
      </div>
    </div>
  )
}
