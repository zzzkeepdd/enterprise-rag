import { FolderOpen, Loader2, AlertCircle } from 'lucide-react'
import useStore from '../hooks/useStore'
import { useState } from 'react'

export default function InitWizard() {
  const { selectFolder, wizardSkipped, skipWizard, docsPath } = useStore()
  const [path, setPath] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const handleElectronPick = async () => {
    const api = (window as any).electronAPI
    if (!api?.selectFolder) return
    setErrorMsg('')
    setLoading(true)
    try {
      const p = await api.selectFolder()
      if (!p) { setLoading(false); return }
      await api.setDocsPath(p)
      const result = await selectFolder(p)
      if (!result.success) {
        setErrorMsg(result.error || '加载失败，请检查文件夹内是否有支持的文件')
      }
    } catch (e: any) {
      setErrorMsg(e.message || '未知错误')
    }
    setLoading(false)
  }

  const handlePaste = async () => {
    if (!path.trim()) return
    setErrorMsg('')
    setLoading(true)
    try {
      const result = await selectFolder(path.trim())
      if (!result.success) {
        setErrorMsg(result.error || '加载失败，请检查路径是否正确，文件夹内是否有 .txt .md 等文件')
      }
    } catch (e: any) {
      setErrorMsg(e.message || '未知错误')
    }
    setLoading(false)
  }

  return (
    <div className="h-full flex items-center justify-center bg-surface-950">
      <div className="w-[420px] glass-heavy border border-white/[0.08] rounded-2xl p-8 text-center">
        <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-accent-500/10 border border-accent-500/20 flex items-center justify-center">
          <FolderOpen size={28} className="text-accent-400" />
        </div>
        <h2 className="text-lg font-semibold text-slate-200 mb-2">加载知识库</h2>
        <p className="text-xs text-slate-400 mb-6 leading-relaxed">
          选择一个包含文档的文件夹作为知识库来源<br/>
          支持 .txt .md .csv .json 等格式
        </p>

        <button
          onClick={handleElectronPick}
          disabled={loading}
          className="w-full mb-4 px-4 py-3 rounded-xl bg-accent-500/10 border border-accent-500/20 text-sm text-accent-300 hover:bg-accent-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {loading ? <Loader2 size={16} className="animate-spin" /> : <FolderOpen size={16} />}
          打开文件夹选择器
        </button>

        <div className="flex items-center gap-2 mb-4">
          <div className="flex-1 border-t border-white/[0.05]" />
          <span className="text-[10px] text-slate-500">或粘贴文件夹路径</span>
          <div className="flex-1 border-t border-white/[0.05]" />
        </div>

        <div className="flex items-center gap-2">
          <input
            value={path}
            onChange={(e) => { setPath(e.target.value); setErrorMsg('') }}
            onKeyDown={(e) => e.key === 'Enter' && handlePaste()}
            placeholder="d:\企业RAG\虚拟公司\company_docs"
            className="flex-1 bg-surface-950 border border-white/[0.08] rounded-lg px-3 py-2.5 text-sm text-slate-200 placeholder-slate-600 outline-none focus:border-accent-500/40"
            autoFocus
          />
          <button
            onClick={handlePaste}
            disabled={!path.trim() || loading}
            className="px-5 py-2.5 rounded-lg bg-accent-600 text-white text-sm font-medium hover:bg-accent-500 disabled:opacity-30 transition-all shrink-0"
          >
            {loading ? <Loader2 size={14} className="animate-spin" /> : '加载'}
          </button>
        </div>

        {errorMsg && (
          <div className="mt-4 flex items-start gap-2 px-3 py-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-left">
            <AlertCircle size={14} className="text-red-400 mt-0.5 shrink-0" />
            <span className="text-[11px] text-red-400">{errorMsg}</span>
          </div>
        )}
      </div>
    </div>
  )
}
