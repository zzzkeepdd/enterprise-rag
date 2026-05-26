import { useState, useEffect } from 'react'
import { X, MessageSquare, Building2, MessageCircle, CheckCircle2, QrCode, Copy, ExternalLink, Loader2, Smartphone } from 'lucide-react'
import useStore from '../hooks/useStore'
import { api } from '../lib/api'

type WechatMode = 'wecom' | 'mp' | null

export default function IntegrationsModal() {
  const { closeIntegrations, wecomConfigured, fetchWecomConfig } = useStore()
  const [integrations, setIntegrations] = useState([])
  const [activePlatform, setActivePlatform] = useState<string | null>(null)
  const [wechatMode, setWechatMode] = useState<WechatMode>(null)
  const [connecting, setConnecting] = useState(false)
  const [result, setResult] = useState(null)
  const [showSecret, setShowSecret] = useState({ token: false, key: false })
  const [form, setForm] = useState({ token: '', encodingAESKey: '', corpId: '', webhookUrl: '' })
  const [saving, setSaving] = useState(false)
  const [saveMsg, setSaveMsg] = useState(null)
  const [mpCallbackUrl, setMpCallbackUrl] = useState('')
  const [tunnelLoading, setTunnelLoading] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    api.getIntegrations().then(setIntegrations)
  }, [])

  const openWecomConfig = async () => {
    setActivePlatform('wecom')
    setWechatMode('wecom')
    try {
      const cfg = await api.getWecomConfig()
      setForm({ token: '', encodingAESKey: '', corpId: cfg.corpId || '', webhookUrl: cfg.webhookUrl || '' })
    } catch {}
  }

  const openMpConfig = () => {
    setActivePlatform('wechat')
    setWechatMode('mp')
    fetchTunnelUrl()
  }

  const fetchTunnelUrl = async (retries = 0) => {
    const electronAPI = (window as any).electronAPI
    if (!electronAPI?.getTunnelUrl || retries > 10) {
      setTunnelLoading(false)
      return
    }
    setTunnelLoading(true)
    const url = await electronAPI.getTunnelUrl()
    if (url) {
      setMpCallbackUrl(`${url}/api/wechat/mp/callback`)
      setTunnelLoading(false)
      return
    }
    setTimeout(() => fetchTunnelUrl(retries + 1), 2000)
  }

  const handleSaveWecom = async () => {
    if (!form.token || !form.encodingAESKey || !form.corpId) {
      setSaveMsg({ type: 'error', text: 'Token、EncodingAESKey 和 CorpID 为必填项' })
      return
    }
    setSaving(true); setSaveMsg(null)
    try {
      const electronAPI = (window as any).electronAPI
      if (electronAPI?.setWecomConfig) await electronAPI.setWecomConfig(form)
      setSaveMsg({ type: 'success', text: '企业微信配置已保存' })
      await fetchWecomConfig()
    } catch (e: any) { setSaveMsg({ type: 'error', text: `保存失败: ${e.message}` }) }
    setSaving(false)
  }

  const handleConnect = async (platform: any) => {
    if (platform.id === 'wecom') { openWecomConfig(); return }
    if (platform.id === 'wechat') { openMpConfig(); return }
    setActivePlatform(platform.id)
    setConnecting(true); setResult(null)
    const res = await api.connectPlatform(platform.id, {})
    setResult(res); setConnecting(false)
  }

  const handleBackdrop = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) closeIntegrations()
  }

  const wecomCallbackUrl = 'http://<公网地址>:3456/api/wecom/callback'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={handleBackdrop}>
      <div className="glass-card w-full max-w-lg p-6 m-4 animate-slide-up max-h-[85vh] overflow-y-auto shadow-2xl shadow-accent-500/5">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-base font-semibold text-slate-200">
            {!activePlatform ? '平台集成' : activePlatform === 'wecom' ? '企业微信配置' : '个人微信'}
          </h2>
          <button onClick={closeIntegrations} className="p-1.5 rounded-lg hover:bg-white/5 text-slate-300 hover:text-slate-200 transition-colors">
            <X size={16} />
          </button>
        </div>

        {!activePlatform ? (
          <>
            <p className="text-xs text-slate-300 mb-4">
              接入即时通信平台，让知识库问答能力触达微信。
            </p>

            <div className="grid grid-cols-2 gap-3 mb-2">
              <button onClick={() => openWecomConfig()} className="glass-light rounded-xl p-4 text-left hover:border-emerald-500/20 transition-all hover:-translate-y-0.5 border border-emerald-500/20">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/10 flex items-center justify-center mb-3">
                  <Building2 size={18} className="text-emerald-400" />
                </div>
                <p className="text-sm font-medium text-slate-200">企业微信</p>
                <p className="text-[11px] text-slate-300 mt-1">智能机器人 · 群聊@回复</p>
                <div className="mt-2 flex items-center gap-1 text-[10px]">
                  {wecomConfigured ? <><CheckCircle2 size={10} className="text-emerald-400" /><span className="text-emerald-400">已配置</span></> : <><div className="w-1 h-1 rounded-full bg-amber-400" /><span className="text-amber-400">待配置</span></>}
                </div>
              </button>

              <button onClick={() => openMpConfig()} className="glass-light rounded-xl p-4 text-left hover:border-green-500/20 transition-all hover:-translate-y-0.5 border border-green-500/20">
                <div className="w-9 h-9 rounded-xl bg-green-500/10 border border-green-500/10 flex items-center justify-center mb-3">
                  <MessageCircle size={18} className="text-green-400" />
                </div>
                <p className="text-sm font-medium text-slate-200">个人微信</p>
                <p className="text-[11px] text-slate-300 mt-1">测试号 · 扫码即连</p>
                <div className="mt-2 flex items-center gap-1 text-[10px]">
                  <div className="w-1 h-1 rounded-full bg-green-400 animate-pulse" />
                  <span className="text-green-400">推荐</span>
                </div>
              </button>
            </div>

            <p className="text-[10px] text-slate-400 mt-4 text-center">
              使用微信公众号测试号，无需企业认证，扫码关注后即可对话
            </p>
          </>
        ) : wechatMode === 'wecom' ? (
          <div className="space-y-4 animate-fade-in">
            {wecomConfigured && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                <CheckCircle2 size={14} className="text-emerald-400" />
                <span className="text-xs text-emerald-400">已配置，回调服务运行中</span>
              </div>
            )}

            <div className="glass-light rounded-xl p-3 space-y-2">
              <p className="text-[11px] text-slate-300">回调地址</p>
              <code className="block bg-surface-950 rounded-lg px-3 py-2 text-xs text-accent-400 font-mono break-all">{wecomCallbackUrl}</code>
            </div>

            <div className="space-y-3">
              <div><label className="text-[11px] text-slate-300 mb-1 block">Token <span className="text-red-400">*</span></label>
                <input type={showSecret.token ? 'text' : 'password'} value={form.token} onChange={(e) => setForm({ ...form, token: e.target.value })} placeholder="企业微信后台生成的 Token"
                  className="w-full bg-surface-950 border border-white/[0.06] rounded-lg px-3 py-2 text-xs text-slate-200 placeholder-slate-500 outline-none focus:border-accent-500/30" /></div>
              <div><label className="text-[11px] text-slate-300 mb-1 block">EncodingAESKey <span className="text-red-400">*</span></label>
                <input type={showSecret.key ? 'text' : 'password'} value={form.encodingAESKey} onChange={(e) => setForm({ ...form, encodingAESKey: e.target.value })} placeholder="43位 EncodingAESKey"
                  className="w-full bg-surface-950 border border-white/[0.06] rounded-lg px-3 py-2 text-xs text-slate-200 placeholder-slate-500 outline-none focus:border-accent-500/30" /></div>
              <div><label className="text-[11px] text-slate-300 mb-1 block">CorpID <span className="text-red-400">*</span></label>
                <input type="text" value={form.corpId} onChange={(e) => setForm({ ...form, corpId: e.target.value })} placeholder="企业微信管理后台 → 我的企业 → 企业ID"
                  className="w-full bg-surface-950 border border-white/[0.06] rounded-lg px-3 py-2 text-xs text-slate-200 placeholder-slate-500 outline-none focus:border-accent-500/30" /></div>
              <div><label className="text-[11px] text-slate-300 mb-1 block">群机器人 Webhook <span className="text-slate-500">(可选)</span></label>
                <input type="text" value={form.webhookUrl} onChange={(e) => setForm({ ...form, webhookUrl: e.target.value })} placeholder="https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=..."
                  className="w-full bg-surface-950 border border-white/[0.06] rounded-lg px-3 py-2 text-xs text-slate-200 placeholder-slate-500 outline-none focus:border-accent-500/30" /></div>
            </div>

            {saveMsg && <div className={`px-3 py-2 rounded-lg text-xs ${saveMsg.type === 'success' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>{saveMsg.text}</div>}

            <div className="flex gap-3">
              <button onClick={() => { setActivePlatform(null); setWechatMode(null) }} className="flex-1 py-2.5 rounded-xl bg-slate-700/50 text-slate-300 text-sm hover:bg-slate-700">返回</button>
              <button onClick={handleSaveWecom} disabled={saving} className="flex-1 py-2.5 rounded-xl bg-emerald-600 text-white text-sm hover:bg-emerald-500 disabled:opacity-50">{saving ? '...' : '保存配置'}</button>
            </div>
          </div>
        ) : wechatMode === 'mp' ? (
          <div className="space-y-4 animate-fade-in">
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-green-500/10 border border-green-500/20">
              <Smartphone size={14} className="text-green-400" />
              <span className="text-xs text-green-400">微信公众号测试号 — 扫码关注后用微信对话</span>
            </div>

            <button onClick={() => window.open('https://mp.weixin.qq.com/debug/cgi-bin/sandboxinfo?action=showinfo&t=sandbox/index', '_blank')}
              className="w-full px-3 py-2.5 rounded-lg bg-green-500/10 border border-green-500/20 text-xs text-green-400 hover:bg-green-500/20 transition-all flex items-center justify-center gap-2">
              <ExternalLink size={13} /> 打开测试号页面获取 AppID & Appsecret
            </button>

            <div className="glass-light rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[11px] text-slate-300">回调地址（自动获取，可编辑）</p>
                {tunnelLoading && <span className="flex items-center gap-1 text-[10px] text-amber-400"><Loader2 size={10} className="animate-spin" />获取中</span>}
                {!tunnelLoading && mpCallbackUrl && <span className="flex items-center gap-1 text-[10px] text-emerald-400"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />已获取</span>}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={mpCallbackUrl}
                  onChange={(e) => setMpCallbackUrl(e.target.value)}
                  placeholder="隧道建立中，自动填入..."
                  className="flex-1 bg-surface-950 border border-white/[0.06] rounded-lg px-3 py-2 text-xs text-green-400 font-mono placeholder-slate-500 outline-none focus:border-green-500/30"
                />
                <button onClick={() => { navigator.clipboard.writeText(mpCallbackUrl); setCopied(true); setTimeout(() => setCopied(false), 2000) }}
                  className="p-2.5 rounded-lg bg-green-500/10 hover:bg-green-500/20 text-green-400 transition-colors shrink-0">
                  {copied ? <CheckCircle2 size={14} /> : <Copy size={14} />}
                </button>
              </div>
              <p className="text-[10px] text-slate-500">填入测试号页面「接口配置信息」→ URL 字段，Token 填 ragbot2026</p>
            </div>

            <div className="p-3 rounded-xl bg-surface-950/50 border border-green-500/10">
              <p className="text-[11px] text-green-400/80 leading-relaxed">
                <strong>连接步骤：</strong><br />
                1. 点击上方按钮打开测试号页面，微信扫码登录<br />
                2. 复制回调地址（一键复制），填入 URL 字段<br />
                3. Token 填写：<code className="text-green-300">ragbot2026</code><br />
                4. 提交 → 扫码关注测试号 → 在微信中发消息
              </p>
            </div>

            <div className="flex gap-3">
              <button onClick={() => { setActivePlatform(null); setWechatMode(null) }} className="flex-1 py-2.5 rounded-xl bg-slate-700/50 text-slate-300 text-sm hover:bg-slate-700">返回</button>
            </div>
          </div>
        ) : connecting ? (
          <div className="text-center py-8"><div className="w-10 h-10 mx-auto mb-3 rounded-full border-2 border-accent-500/30 border-t-accent-500 animate-spin" /><p className="text-sm text-slate-300">连接中...</p></div>
        ) : result ? (
          <div className="space-y-4 animate-fade-in">
            <div className="flex items-center gap-2 text-emerald-400"><CheckCircle2 size={18} /><span className="text-sm font-semibold">连接请求已提交</span></div>
            <div className="glass-light rounded-xl p-4 space-y-3">
              <p className="text-[11px] text-slate-300 mb-1">回调地址</p>
              <code className="block bg-surface-950 rounded-lg px-3 py-2 text-xs text-accent-400 font-mono break-all">{result.webhook}</code>
            </div>
            <div className="flex gap-3">
              <button onClick={() => { setActivePlatform(null); setResult(null) }} className="flex-1 py-2.5 rounded-xl bg-slate-700/50 text-slate-300 text-sm hover:bg-slate-700">返回</button>
              <button onClick={closeIntegrations} className="flex-1 py-2.5 rounded-xl bg-accent-500 text-white text-sm hover:bg-accent-400">完成</button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}
