import { useState, useEffect, useRef } from 'react'
import { QrCode, Copy, CheckCircle2, Globe, RefreshCw, FolderOpen, ExternalLink, Loader2, Zap, AlertTriangle, Smartphone, MessageCircle } from 'lucide-react'
import useStore from '../hooks/useStore'

export default function DemoPanel() {
  const { docsPath, autoDiscovered, selectFolder } = useStore()
  const [tunnelUrl, setTunnelUrl] = useState('')
  const [tunnelReady, setTunnelReady] = useState(false)
  const [tunnelChecking, setTunnelChecking] = useState(true)
  const [copied, setCopied] = useState(false)
  const [restarting, setRestarting] = useState(false)
  const [mpConfigured, setMpConfigured] = useState(false)
  const [chatQrSrc, setChatQrSrc] = useState('')
  const [showWechat, setShowWechat] = useState(false)
  const checkTimer = useRef(null)

  const callbackUrl = tunnelUrl ? `${tunnelUrl}/api/wechat/mp/callback` : ''
  const mobileChatUrl = tunnelUrl ? `${tunnelUrl}/m` : ''
  const demoHelperUrl = tunnelUrl ? `${tunnelUrl}/demo` : ''

  useEffect(() => {
    const checkTunnel = async () => {
      const api = (window as any).electronAPI
      if (!api?.getTunnelUrl) {
        setTunnelChecking(false)
        return
      }
      const url = await api.getTunnelUrl()
      if (url) { setTunnelUrl(url); setTunnelReady(true); setTunnelChecking(false); return }
      checkTimer.current = setTimeout(checkTunnel, 2000)
    }
    checkTunnel()

    const api = (window as any).electronAPI
    if (api?.onTunnelUrl) {
      api.onTunnelUrl((url) => { setTunnelUrl(url); setTunnelReady(true); setTunnelChecking(false) })
    }

    fetch('/api/wechat/mp/config')
      .then((r) => r.json())
      .then((c) => setMpConfigured(c.configured))
      .catch(() => {})

    return () => { if (checkTimer.current) clearTimeout(checkTimer.current) }
  }, [])

  useEffect(() => {
    if (!mobileChatUrl) return
    fetch(`/api/qr?url=${encodeURIComponent(mobileChatUrl)}`)
      .then(r => r.json())
      .then(d => { if (d.src) setChatQrSrc(d.src) })
      .catch(() => {})
  }, [mobileChatUrl])

  const handleCopy = () => {
    navigator.clipboard.writeText(mobileChatUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleRestart = async () => {
    setRestarting(true)
    const api = (window as any).electronAPI
    if (api?.restartTunnel) { await api.restartTunnel(); setTunnelReady(false); setTunnelChecking(true) }
    setTimeout(() => setRestarting(false), 3000)
  }

  const folderLabel = docsPath
    ? docsPath.split(/[\\/]/).slice(-2).join('/')
    : '未选择'

  return (
    <div className="glass-light rounded-2xl p-5 border border-white/[0.04] animate-fade-in">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
          <Zap size={15} className="text-amber-400" />
          面试演示模式
        </h3>
        {tunnelReady && (
          <span className="flex items-center gap-1 text-[10px] text-emerald-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.5)] animate-pulse" />
            已连接
          </span>
        )}
        {tunnelChecking && (
          <span className="flex items-center gap-1 text-[10px] text-amber-400">
            <Loader2 size={11} className="animate-spin" />
            连接中...
          </span>
        )}
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <button
            onClick={selectFolder}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent-500/10 border border-accent-500/15 text-xs text-accent-300 hover:bg-accent-500/20 transition-all"
          >
            <FolderOpen size={12} />
            {folderLabel}
          </button>
          <span className="text-[10px] text-slate-500">- {autoDiscovered ? '自动发现' : '自定义路径'}</span>
        </div>

        {tunnelUrl ? (
          <>
            <div className="bg-gradient-to-br from-green-500/8 to-emerald-500/5 rounded-xl p-5 border border-green-500/15 text-center relative overflow-hidden">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(34,197,94,0.08),transparent_70%)]"></div>
              <div className="relative">
                <p className="text-xs text-green-400 font-medium mb-3 flex items-center justify-center gap-1.5">
                  <Smartphone size={13} /> 面试官手机扫码，直接开始对话
                </p>
                <div className="inline-block bg-white p-3 rounded-2xl shadow-lg shadow-black/20">
                  {chatQrSrc ? (
                    <img src={chatQrSrc} alt="Chat QR" className="w-[180px] h-[180px]" />
                  ) : (
                    <div className="w-[180px] h-[180px] flex items-center justify-center bg-slate-100 rounded-xl">
                      <Loader2 size={28} className="animate-spin text-green-500" />
                    </div>
                  )}
                </div>
                <p className="text-[10px] text-slate-500 mt-3">用手机浏览器（或微信扫一扫）扫描上方二维码</p>
                <div className="flex items-center justify-center gap-2 mt-3">
                  <a href={mobileChatUrl} target="_blank" rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-green-500/15 border border-green-500/25 text-[11px] text-green-400 hover:bg-green-500/25 transition-all">
                    <ExternalLink size={11} /> 浏览器打开预览
                  </a>
                  <button onClick={handleCopy}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/[0.08] text-[11px] text-slate-300 hover:bg-white/[0.1] transition-all">
                    {copied ? <><CheckCircle2 size={11} className="text-green-400" /> 已复制</> : <><Copy size={11} /> 复制链接</>}
                  </button>
                  <button onClick={handleRestart} disabled={restarting}
                    className="p-1.5 rounded-lg hover:bg-white/5 text-slate-400 transition-colors" title="刷新二维码">
                    <RefreshCw size={12} className={restarting ? 'animate-spin' : ''} />
                  </button>
                </div>
              </div>
            </div>

            {!mpConfigured && (
              <button
                onClick={() => setShowWechat(!showWechat)}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-surface-950/60 border border-dashed border-white/[0.06] text-[11px] text-slate-400 hover:text-slate-300 hover:border-white/[0.12] transition-all"
              >
                <MessageCircle size={13} />
                {showWechat ? '收起微信接入配置' : '也可接入真实微信（公众号测试号）'}
              </button>
            )}

            {showWechat && (
              <div className="bg-surface-950/60 rounded-xl p-4 space-y-3 border border-white/[0.04] animate-fade-in">
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  接入微信后，面试官可以在<strong className="text-slate-300">微信内</strong>直接发消息对话，体验更真实。
                </p>
                <div className="bg-surface-950 rounded-lg p-2.5 border border-white/[0.04]">
                  <p className="text-[10px] text-slate-500 mb-1">回调地址</p>
                  <code className="block text-[11px] text-emerald-400/80 font-mono break-all">{callbackUrl}</code>
                </div>
                <a href={demoHelperUrl} target="_blank" rel="noreferrer"
                  className="flex items-center justify-center gap-1.5 w-full py-2 rounded-lg bg-green-500/8 border border-green-500/12 text-[11px] text-green-400 hover:bg-green-500/12 transition-all">
                  <ExternalLink size={11} /> 打开微信配置助手页面
                </a>
                <p className="text-[10px] text-slate-600 text-center">
                  首次使用需在 🔌 集成面板中填写 AppID / AppSecret / Token
                </p>
              </div>
            )}

            <div className="p-3 rounded-lg bg-surface-950/30 border border-white/[0.03]">
              <p className="text-[11px] text-slate-400 leading-relaxed text-center">
                <strong className="text-slate-300">演示流程：</strong> 选文档 → 对方扫码 → 直接提问 → 知识库秒回
              </p>
            </div>
          </>
        ) : (
          <div className="bg-surface-950 rounded-xl p-6 text-center border border-amber-500/10">
            {tunnelChecking ? (
              <>
                <Loader2 size={28} className="animate-spin mx-auto mb-3 text-amber-400" />
                <p className="text-xs text-amber-400">正在建立公网隧道，稍候...</p>
                <p className="text-[10px] text-slate-600 mt-1">隧道建立后将自动显示二维码</p>
              </>
            ) : (
              <p className="text-xs text-slate-400">隧道未启动。Electron 模式下自动启用。</p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
