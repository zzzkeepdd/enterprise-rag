import { useState, useEffect, useRef } from 'react'
import { QrCode, ExternalLink, Copy, CheckCircle2, Loader2, X } from 'lucide-react'

export default function MobileChatPanel() {
  const [tunnelUrl, setTunnelUrl] = useState('')
  const [qrSrc, setQrSrc] = useState('')
  const [copied, setCopied] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const checking = useRef(true)

  const chatUrl = tunnelUrl ? `${tunnelUrl}/m` : ''

  useEffect(() => {
    const api = (window as any).electronAPI
    if (!api?.getTunnelUrl) { checking.current = false; return }

    const poll = async () => {
      const url = await api.getTunnelUrl()
      if (url) { setTunnelUrl(url); checking.current = false; return }
      setTimeout(poll, 2000)
    }
    poll()

    api.onTunnelUrl && api.onTunnelUrl((url) => { setTunnelUrl(url); checking.current = false })
  }, [])

  useEffect(() => {
    if (!chatUrl) return
    fetch(`/api/qr?url=${encodeURIComponent(chatUrl)}`)
      .then(r => r.json())
      .then(d => { if (d.src) setQrSrc(d.src) })
      .catch(() => {})
  }, [chatUrl])

  if (!tunnelUrl && checking.current) return null

  if (!tunnelUrl) return null

  if (collapsed) {
    return (
      <button
        onClick={() => setCollapsed(false)}
        className="mx-4 mt-2 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-500/8 border border-green-500/12 text-[11px] text-green-400 hover:bg-green-500/12 transition-all self-start"
      >
        <QrCode size={12} /> 手机扫码聊天
      </button>
    )
  }

  return (
    <div className="mx-4 my-2 rounded-xl bg-gradient-to-br from-green-500/6 to-emerald-500/3 border border-green-500/10 p-4 relative animate-fade-in">
      <button onClick={() => setCollapsed(true)} className="absolute top-2 right-2 p-1 rounded text-slate-500 hover:text-slate-300 transition-colors">
        <X size={12} />
      </button>

      <div className="flex items-center gap-5">
        <div className="shrink-0 bg-white p-2 rounded-xl shadow-lg shadow-black/15">
          {qrSrc ? (
            <img src={qrSrc} alt="Mobile Chat QR" className="w-[130px] h-[130px]" />
          ) : (
            <div className="w-[130px] h-[130px] flex items-center justify-center bg-slate-100 rounded-lg">
              <Loader2 size={22} className="animate-spin text-green-500" />
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0 pt-1">
          <p className="text-sm font-medium text-green-300 mb-1">📱 手机扫码对话</p>
          <p className="text-[11px] text-slate-400 leading-relaxed mb-3">
            用手机浏览器（或微信扫一扫）扫描，即可在手机上和知识库对话。
          </p>
          <div className="flex items-center gap-2">
            <a href={chatUrl} target="_blank" rel="noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-green-500/12 border border-green-500/18 text-[11px] text-green-400 hover:bg-green-500/18 transition-all">
              <ExternalLink size={11} /> 浏览器打开
            </a>
            <button onClick={() => { navigator.clipboard.writeText(chatUrl); setCopied(true); setTimeout(() => setCopied(false), 2000) }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.06] text-[11px] text-slate-400 hover:text-slate-300 transition-all">
              {copied ? <><CheckCircle2 size={11} className="text-green-400" /> 已复制</> : <><Copy size={11} /> 复制链接</>}
            </button>
          </div>
        </div>
      </div>

      <p className="text-[10px] text-slate-600 mt-2.5 text-center">无需配置微信 · 无需注册 · 扫码即用</p>
    </div>
  )
}
