import { Settings, Plug, FolderOpen, X, Loader2 } from 'lucide-react'
import useStore from '../hooks/useStore'
import { useEffect, useState } from 'react'

export default function TopBar() {
  const { status, openSettings, openIntegrations, docsPath, autoDiscovered, selectFolder } = useStore()
  const [time, setTime] = useState('')
  const [showPicker, setShowPicker] = useState(false)
  const [manualPath, setManualPath] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const update = () => {
      setTime(new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }))
    }
    update()
    const t = setInterval(update, 1000)
    return () => clearInterval(t)
  }, [])

  const folderLabel = docsPath ? docsPath.split(/[\\/]/).slice(-2).join('/') : '选择知识库文件夹'

  const handleLoad = async (pathStr: string) => {
    if (!pathStr.trim()) return
    setError('')
    setLoading(true)
    const result = await selectFolder(pathStr.trim())
    setLoading(false)
    if (result.success) {
      setShowPicker(false)
      setManualPath('')
    } else {
      setError(result.error || '加载失败')
    }
  }

  const handleElectronPick = async () => {
    const electronApi = (window as any).electronAPI
    if (!electronApi?.selectFolder) return
    setError('')
    setLoading(true)
    const p = await electronApi.selectFolder()
    if (!p) { setLoading(false); return }
    await electronApi.setDocsPath(p)
    await handleLoad(p)
  }

  return (
    <header className="glass h-12 flex items-center justify-between px-4 shrink-0" style={{ WebkitAppRegion: 'drag' as any }}>
      <div className="flex items-center gap-3" style={{ WebkitAppRegion: 'no-drag' as any }}>
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-accent-500 to-neon-purple flex items-center justify-center">
          <span className="text-white text-xs font-bold">ER</span>
        </div>
        <span className="text-sm font-semibold text-slate-200 tracking-wide">Enterprise RAG</span>
      </div>
      <div className="flex items-center gap-2" style={{ WebkitAppRegion: 'no-drag' as any }}>
        <div className="relative">
          <button
            onClick={() => setShowPicker(!showPicker)}
            disabled={loading}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-white/5 transition-colors disabled:opacity-50 ${!docsPath ? 'text-amber-400 bg-amber-500/10 border border-amber-500/20' : 'text-slate-300'}`}
          >
            {loading ? <Loader2 size={13} className="animate-spin" /> : <FolderOpen size={13} />}
            <span className="text-[10px] max-w-[140px] truncate">
              {folderLabel}
            </span>
            {autoDiscovered && docsPath && <span className="text-[9px] text-amber-400/70">自动</span>}
          </button>

          {showPicker && (
            <div className="absolute top-full right-0 mt-2 w-80 glass-heavy border border-white/[0.08] rounded-xl p-4 shadow-2xl z-50">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs text-slate-200 font-medium">选择知识库文件夹</span>
                <button onClick={() => { setShowPicker(false); setError('') }} className="p-1 text-slate-500 hover:text-slate-300"><X size={14} /></button>
              </div>

              <button
                onClick={handleElectronPick}
                disabled={loading}
                className="w-full mb-3 px-3 py-2.5 rounded-lg bg-accent-500/10 border border-accent-500/20 text-xs text-accent-300 hover:bg-accent-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? <Loader2 size={14} className="animate-spin" /> : <FolderOpen size={14} />}
                弹出系统文件夹选择器
              </button>

              <div className="flex items-center gap-2 mb-2">
                <div className="flex-1 border-t border-white/[0.05]" />
                <span className="text-[10px] text-slate-500">或粘贴路径</span>
                <div className="flex-1 border-t border-white/[0.05]" />
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  value={manualPath}
                  onChange={(e) => { setManualPath(e.target.value); setError('') }}
                  onKeyDown={(e) => e.key === 'Enter' && handleLoad(manualPath)}
                  placeholder="D:\企业RAG\虚拟公司\company_docs"
                  className="flex-1 bg-surface-950 border border-white/[0.08] rounded-lg px-2.5 py-2 text-[11px] text-slate-200 placeholder-slate-600 outline-none focus:border-accent-500/40"
                  autoFocus
                />
                <button
                  onClick={() => handleLoad(manualPath)}
                  disabled={!manualPath.trim() || loading}
                  className="px-3 py-2 rounded-lg bg-accent-600 text-white text-[11px] font-medium hover:bg-accent-500 disabled:opacity-30 transition-all shrink-0"
                >
                  加载
                </button>
              </div>
              {error && <p className="text-[10px] text-red-400 mt-2">{error}</p>}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 mr-3">
          <span className={`w-1.5 h-1.5 rounded-full ${(status.mode === 'direct' || status.ragflow) ? 'bg-emerald-400' : 'bg-slate-600'}`} />
          <span className="text-[11px] text-slate-300">{status.mode === 'direct' ? '本地' : status.ragflow ? 'RAGFlow' : '离线'}</span>
        </div>
        <button onClick={openIntegrations} className="p-1.5 rounded-lg hover:bg-white/5 text-slate-300 hover:text-neon-purple transition-colors"><Plug size={16} /></button>
        <button onClick={openSettings} className="p-1.5 rounded-lg hover:bg-white/5 text-slate-300 hover:text-neon-blue transition-colors"><Settings size={16} /></button>
      </div>
    </header>
  )
}
