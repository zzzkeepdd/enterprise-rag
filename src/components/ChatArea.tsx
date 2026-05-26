import { useState, useRef, useEffect } from 'react'
import { Send, Bot, User, Loader2, Sparkles, Settings, RefreshCw, AlertTriangle, BookOpen, ChevronDown, Filter, X, FolderOpen, FileText } from 'lucide-react'
import useStore from '../hooks/useStore'

export default function ChatArea() {
  const { messages, loading, sendMessage, status, openSettings, selectedSources, setSelectedSources, kbFiles, fetchKbFiles, selectedKb, knowledgeBases } = useStore()
  const [input, setInput] = useState('')
  const bottomRef = useRef(null)
  const inputRef = useRef(null)
  const [showSourcePicker, setShowSourcePicker] = useState(false)
  const sourcePickerRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    fetchKbFiles()
  }, [])

  const handleSend = () => {
    const trimmed = input.trim()
    if (!trimmed || loading) return
    setInput('')
    const kbSources = selectedKb && selectedKb !== 'all' ? { depts: [selectedKb], files: [] } : undefined
    const mergedSources = kbSources ? { ...selectedSources, depts: [...new Set([...(selectedSources.depts || []), ...(kbSources.depts || [])])] } : (selectedSources.depts?.length > 0 || selectedSources.files?.length > 0 ? selectedSources : undefined)
    sendMessage(trimmed, undefined, mergedSources)
  }

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleRetry = () => {
    const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user')
    if (lastUserMsg) sendMessage(lastUserMsg.content)
  }

  const toggleDept = (dept) => {
    const depts = selectedSources.depts.includes(dept)
      ? selectedSources.depts.filter(d => d !== dept)
      : [...selectedSources.depts, dept]
    const files = depts.length === 0 && selectedSources.files.length === 0 ? selectedSources.files : selectedSources.files
    setSelectedSources({ depts, files })
  }

  const toggleFile = (dept, file) => {
    const key = `${dept}/${file}`
    const files = selectedSources.files.includes(key)
      ? selectedSources.files.filter(f => f !== key)
      : [...selectedSources.files, key]
    setSelectedSources({ depts: selectedSources.depts, files })
  }

  const clearSources = () => setSelectedSources({ depts: [], files: [] })

  const hasActiveSources = selectedSources.depts.length > 0 || selectedSources.files.length > 0

  return (
    <div className="flex-1 flex flex-col h-full">
      {messages.length > 0 && messages.some((m) => m.errorCode === 'RAGFLOW_UNAVAILABLE') && (
        <div className="mx-4 mt-3 px-4 py-2.5 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-between animate-fade-in">
          <div className="flex items-center gap-2">
            <AlertTriangle size={14} className="text-red-400 shrink-0" />
            <span className="text-xs text-red-300">RAGFlow 服务离线，请确认 Docker 容器运行状态</span>
          </div>
          <button
            onClick={handleRetry}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-500/20 border border-red-500/30 text-red-300 text-xs hover:bg-red-500/30 transition-all"
          >
            <RefreshCw size={11} /> 重试
          </button>
        </div>
      )}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center animate-fade-in">
            <div className="w-20 h-20 mb-6 rounded-full bg-gradient-to-br from-accent-500/20 to-neon-purple/20 border border-accent-500/10 flex items-center justify-center">
              <Bot size={32} className="text-accent-400" />
            </div>
            <h3 className="text-lg font-semibold text-slate-200 mb-2">
              {selectedKb && selectedKb !== 'all' ? `正在浏览「${selectedKb}」知识库` : '有什么可以帮助你的？'}
            </h3>
            <p className="text-sm text-slate-300 max-w-md">
              {selectedKb && selectedKb !== 'all'
                ? `当前仅检索 ${selectedKb} 的文档。切换左侧部门可更换范围。`
                : '向企业知识库提问，获取基于文档的精准回答。支持跨部门检索，每条回复均标注来源。'}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {['公司有哪些福利？', '开发规范中的代码审查要求', '品牌主色调是什么？', '考勤制度是怎样的？'].map((q) => (
                <button
                  key={q}
                  onClick={() => { setInput(q); inputRef.current?.focus() }}
                  className="px-4 py-2 rounded-xl glass-light text-xs text-slate-300 hover:text-slate-200 hover:border-accent-500/20 transition-all"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="animate-fade-in">
              {msg.role === 'user' ? (
                <div className="flex gap-3 justify-end">
                  <div className="chat-bubble-user px-4 py-3 max-w-[75%] text-sm text-slate-200 leading-relaxed">
                    {msg.content}
                  </div>
                  <div className="w-8 h-8 rounded-full bg-accent-500/15 border border-accent-500/20 flex items-center justify-center shrink-0 mt-0.5">
                    <User size={14} className="text-accent-400" />
                  </div>
                </div>
              ) : msg.errorCode === 'API_KEY_MISSING' ? (
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-amber-500/15 border border-amber-500/20 flex items-center justify-center shrink-0 mt-0.5">
                    <AlertTriangle size={14} className="text-amber-400" />
                  </div>
                  <div className="max-w-[75%] space-y-2">
                    <div className="chat-bubble-ai px-4 py-3 text-sm text-slate-200 leading-relaxed">
                      <p className="mb-2">需要配置 API Key 才能使用问答功能。</p>
                      <p className="text-slate-300 text-xs mb-3">请在 LLM 设置中填入您的 API Key（支持 OpenAI 兼容接口）。</p>
                      <button
                        onClick={openSettings}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent-500/20 border border-accent-500/30 text-accent-300 text-xs hover:bg-accent-500/30 transition-all"
                      >
                        <Settings size={12} /> 打开设置
                      </button>
                    </div>
                  </div>
                </div>
              ) : msg.errorCode === 'RAGFLOW_UNAVAILABLE' ? (
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-red-500/15 border border-red-500/20 flex items-center justify-center shrink-0 mt-0.5">
                    <AlertTriangle size={14} className="text-red-400" />
                  </div>
                  <div className="max-w-[75%] space-y-2">
                    <div className="chat-bubble-ai px-4 py-3 text-sm text-slate-200 leading-relaxed">
                      <p className="mb-2">RAGFlow 服务不可用，无法获取回答。</p>
                      <p className="text-slate-300 text-xs mb-3">请确认 Docker 容器是否正常运行，稍后重试。</p>
                      <button
                        onClick={handleRetry}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/20 border border-red-500/30 text-red-300 text-xs hover:bg-red-500/30 transition-all"
                      >
                        <RefreshCw size={12} /> 重试
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-accent-500/15 to-neon-purple/15 border border-accent-500/20 flex items-center justify-center shrink-0 mt-0.5">
                    <Sparkles size={14} className="text-accent-400" />
                  </div>
                  <div className="max-w-[75%] space-y-2">
                    <div className="chat-bubble-ai px-4 py-3 text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
                      {msg.content}
                    </div>
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {msg.sources.map((src, i) => (
                          <div
                            key={i}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-accent-500/5 border border-accent-500/10 text-[11px] text-slate-300"
                          >
                            <BookOpen size={10} className="text-accent-500/60" />
                            <span className="text-accent-400/80">{src.name}</span>
                            {src.chunk && (
                              <>
                                <span className="text-slate-300">·</span>
                                <span className="text-slate-300 truncate max-w-[180px]">{src.chunk}</span>
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))
        )}
        {loading && (
          <div className="flex gap-3 animate-fade-in">
            <div className="w-8 h-8 rounded-full bg-accent-500/10 border border-accent-500/20 flex items-center justify-center shrink-0">
              <Loader2 size={14} className="text-accent-400 animate-spin" />
            </div>
            <div className="chat-bubble-ai px-4 py-3">
              <div className="flex gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-accent-400/60 animate-bounce" />
                <div className="w-1.5 h-1.5 rounded-full bg-accent-400/60 animate-bounce" style={{ animationDelay: '0.15s' }} />
                <div className="w-1.5 h-1.5 rounded-full bg-accent-400/60 animate-bounce" style={{ animationDelay: '0.3s' }} />
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="px-4 pt-2 relative" ref={sourcePickerRef}>
        <div className="flex items-center gap-2 max-w-3xl mx-auto">
          <button
            onClick={() => { setShowSourcePicker(!showSourcePicker); if (!showSourcePicker) fetchKbFiles() }}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs transition-all ${hasActiveSources ? 'bg-accent-500/15 border border-accent-500/25 text-accent-300' : 'glass-light text-slate-300 hover:text-slate-200'}`}
          >
            <Filter size={11} />
            <span>{hasActiveSources ? `已选 ${selectedSources.depts.length + selectedSources.files.length} 项` : '全部来源'}</span>
            <ChevronDown size={10} className={`transition-transform ${showSourcePicker ? 'rotate-180' : ''}`} />
          </button>
          {hasActiveSources && (
            <button onClick={clearSources} className="p-1 rounded-md text-slate-400 hover:text-slate-200 transition-colors">
              <X size={12} />
            </button>
          )}
          {hasActiveSources && selectedSources.depts.map(dept => (
            <span key={dept} className="px-2 py-0.5 rounded-md bg-accent-500/10 border border-accent-500/15 text-[10px] text-accent-300 flex items-center gap-1">
              <FolderOpen size={10} /> {dept}
            </span>
          ))}
          {hasActiveSources && selectedSources.files.map(fkey => {
            const [dept, file] = fkey.split('/')
            return (
              <span key={fkey} className="px-2 py-0.5 rounded-md bg-neon-purple/10 border border-neon-purple/15 text-[10px] text-purple-300 flex items-center gap-1">
                <FileText size={10} /> {file}
              </span>
            )
          })}
        </div>

        {showSourcePicker && (
          <div className="absolute bottom-full mb-2 left-4 right-4 max-w-3xl mx-auto glass-heavy border border-white/[0.06] rounded-2xl p-4 shadow-2xl z-50 animate-fade-in max-h-72 overflow-y-auto">
            <div className="text-xs text-slate-400 mb-3 flex items-center gap-2">
              <Filter size={12} /> 选择知识来源（不选则为全部文档）
            </div>
            {Object.keys(kbFiles).length === 0 ? (
              <p className="text-xs text-slate-500">正在加载文档列表...</p>
            ) : (
              Object.entries(kbFiles).map(([dept, files]) => {
                const deptActive = selectedSources.depts.includes(dept)
                return (
                  <div key={dept} className="mb-3 last:mb-0">
                    <button
                      onClick={() => toggleDept(dept)}
                      className={`flex items-center gap-2 w-full px-3 py-1.5 rounded-lg text-xs transition-all ${deptActive ? 'bg-accent-500/15 text-accent-300' : 'hover:bg-white/[0.04] text-slate-300'}`}
                    >
                      <FolderOpen size={12} />
                      <span className="flex-1 text-left">{dept}</span>
                      <span className="text-slate-500">{files.length} 个文件</span>
                    </button>
                    <div className="ml-5 mt-1 space-y-0.5">
                      {files.map((f) => {
                        const fkey = `${dept}/${f.name}`
                        const fileActive = selectedSources.files.includes(fkey)
                        return (
                          <button
                            key={f.name}
                            onClick={() => toggleFile(dept, f.name)}
                            className={`flex items-center gap-2 w-full px-3 py-1 rounded-lg text-[11px] transition-all ${fileActive ? 'bg-neon-purple/15 text-purple-300' : 'hover:bg-white/[0.03] text-slate-400'}`}
                          >
                            <FileText size={10} />
                            <span className="flex-1 text-left">{f.name}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        )}
      </div>

      <div className="px-4 py-3 border-t border-white/[0.03]">
        <div className="flex items-end gap-2 max-w-3xl mx-auto">
          <div className="flex-1 glass-light rounded-2xl px-4 py-2.5 neon-border focus-within:border-accent-400/30 transition-all">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKey}
              placeholder="向知识库提问..."
              rows={1}
              className="w-full bg-transparent text-sm text-slate-200 placeholder-slate-600 resize-none outline-none"
              style={{ maxHeight: '120px' }}
              onInput={(e) => {
                e.currentTarget.style.height = 'auto'
                e.currentTarget.style.height = Math.min(e.currentTarget.scrollHeight, 120) + 'px'
              }}
            />
          </div>
          <button
            onClick={handleSend}
            disabled={!input.trim() || loading}
            className="p-2.5 rounded-xl bg-accent-500 text-white hover:bg-accent-400 disabled:bg-slate-700 disabled:text-slate-300 transition-all shrink-0"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          </button>
        </div>
        <div className="text-center mt-2">
          <p className="text-[10px] text-slate-300">
            Enterprise RAG · 所有回答基于知识库文档 · AI 生成内容仅供参考
          </p>
        </div>
      </div>
    </div>
  )
}
