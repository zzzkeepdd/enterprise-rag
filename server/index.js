const https = require('https')
const express = require('express')
const cors = require('cors')
const { execSync, spawn, exec } = require('child_process')
const path = require('path')
const fs = require('fs')
const http = require('http')
const jschardet = require('jschardet')
const iconv = require('iconv-lite')
const multer = require('multer')

const PORT = process.env.BFF_PORT || 3456
const RAGFLOW_BASE = process.env.RAGFLOW_API || 'http://localhost:9380'
const DOCKER_PATH = 'docker'
const RAGFLOW_DOCKER_DIR = path.join(__dirname, '..', 'ragflow-docker')
const USER_DATA_PATH = process.env.USER_DATA_PATH || path.join(__dirname, '..', '..')
const CONFIG_FILE = path.join(USER_DATA_PATH, 'rag-config.json')

function getSharedConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'))
    }
  } catch {}
  return { docsPath: '', wecom: { token: '', encodingAESKey: '', corpId: '', webhookUrl: '' }, mp: { appId: '', appSecret: '', token: '' } }
}

let wecomConfig = getSharedConfig().wecom || { token: '', encodingAESKey: '', corpId: '', webhookUrl: '' }
let mpConfig = getSharedConfig().mp || { appId: '', appSecret: '', token: '' }

if (fs.existsSync(CONFIG_FILE)) {
  fs.watchFile(CONFIG_FILE, { interval: 1000 }, () => {
    const cfg = getSharedConfig()
    if (cfg.docsPath && cfg.docsPath !== currentDocsPath) {
      currentDocsPath = cfg.docsPath
      docCache = null
      knowledgeBases = discoverKnowledgeBases()
      console.log('[BFF] Docs path changed to:', currentDocsPath)
    }
    if (cfg.wecom) {
      wecomConfig = cfg.wecom
    }
    if (cfg.mp) {
      mpConfig = cfg.mp
    }
  })
}

let currentDocsPath = getSharedConfig().docsPath || ''

const app = express()
app.use(cors())
app.use(express.json({ limit: '50mb' }))
app.use(express.text({ type: 'text/xml', limit: '50mb' }))

const qrcode = require('qrcode')

app.get('/api/qr', (req, res) => {
  const url = req.query.url
  if (!url) return res.status(400).send('missing url param')
  qrcode.toDataURL(url, { margin: 2, width: 200 }, (err, src) => {
    if (err) return res.status(500).send(err.message)
    res.json({ src })
  })
})

app.get('/demo', (req, res) => {
  const proto = req.protocol
  const host = req.get('host')
  const baseUrl = `${proto}://${host}`
  const callbackUrl = `${baseUrl}/api/wechat/mp/callback`
  const testPageUrl = 'https://mp.weixin.qq.com/debug/cgi-bin/sandboxinfo?action=showinfo&t=sandbox/index'
  qrcode.toDataURL(testPageUrl, { margin: 2, width: 200 }, (err, qrSrc) => {
    res.send(`<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>RAG 连接助手</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#0d1117;color:#e6edf3;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px}
.card{background:#161b22;border:1px solid #30363d;border-radius:16px;width:100%;max-width:400px;padding:24px;text-align:center}
.badge{display:inline-block;background:#238636;color:#fff;font-size:11px;padding:3px 10px;border-radius:20px;margin-bottom:12px}
h1{font-size:18px;font-weight:700;margin-bottom:4px}.sub{font-size:12px;color:#8b949e;margin-bottom:20px}
.url-box{background:#0d1117;border:1px solid #30363d;border-radius:10px;padding:12px;margin-bottom:12px;word-break:break-all;font-size:13px;font-family:monospace;color:#58a6ff;position:relative}
.btn{display:block;width:100%;padding:12px;border:none;border-radius:10px;font-size:14px;font-weight:600;cursor:pointer;text-decoration:none;margin-bottom:10px;transition:all .2s}
.btn-primary{background:#238636;color:#fff}.btn-primary:hover{background:#2ea043}.btn-outline{background:transparent;color:#58a6ff;border:1px solid #388bfd}.btn-outline:hover{background:#388bfd18}
.copy-hint{font-size:11px;color:#8b949e;margin-top:-6px;margin-bottom:16px}
.step{background:#161b22;border-left:3px solid #238636;padding:10px 14px;margin:12px 0;border-radius:0 8px 8px 0;font-size:13px;line-height:1.6;text-align:left}
.step strong{color:#e6edf3}
.qr-wrap{text-align:center;margin:16px 0}img{border-radius:8px;background:#fff;padding:8px}
hr{border:none;border-top:1px solid #30363d;margin:20px 0}</style>
</head><body>
<div class="card">
<div class="badge">📱 手机连接助手</div>
<h1>RAG 知识库助手</h1>
<p class="sub">微信公众号接入配置</p>

<div class="step"><strong>第 1 步：</strong>复制下方回调地址</div>
<div class="url-box" id="cbUrl">${callbackUrl}</div>
<button class="btn btn-primary" onclick="copyCb()">📋 复制回调地址</button>
<p class="copy-hint" id="copyHint"></p>

<hr>

<div class="step"><strong>第 2 步：</strong>打开测试号页面（扫码登录）</div>
<div class="qr-wrap"><img src="${err ? '' : qrSrc}" alt="QR"/></div>
<button class="btn btn-outline" onclick="window.open('${testPageUrl}')">🔗 打开测试号页面</button>

<hr>

<div class="step"><strong>第 3 步：</strong>在测试号页填写<br/>URL 粘贴上方地址 · Token 填 <code style="color:#f0883e">ragbot2026</code></div>
<button class="btn btn-primary" style="margin-top:8px" onclick="window.open('${testPageUrl}')">✅ 去填写并提交</button>
</div>

<script>
function copyCb(){
const t=document.getElementById('cbUrl').innerText;navigator.clipboard.writeText(t).then(()=>{
document.getElementById('copyHint').innerText='✅ 已复制！去粘贴吧'
setTimeout(()=>document.getElementById('copyHint').innerText='',3000)
})
}
</script>
</body></html>`)
  })
})

app.get('/m', (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>企业知识库助手</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#0d1117;color:#e6edf3;min-height:100vh;display:flex;flex-direction:column;max-width:480px;margin:0 auto}
.header{background:#161b22;border-bottom:1px solid #30363d;padding:14px 16px;display:flex;align-items:center;gap:10px;position:sticky;top:0;z-index:10}
.header .dot{width:10px;height:10px;border-radius:50%;background:#238636;flex-shrink:0}.header h1{font-size:15px;font-weight:600}
.chat-area{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:12px;scroll-behavior:smooth}
.msg{max-width:85%;padding:10px 14px;border-radius:16px;font-size:14px;line-height:1.5;word-break:break-word}
.msg.user{background:#238636;color:#fff;align-self:flex-end;border-bottom-right-radius:4px}
.msg.bot{background:#21262d;border:1px solid #30363d;align-self:flex-start;border-bottom-left-radius:4px}
.msg.bot pre{background:#0d1117;padding:8px 10px;border-radius:8px;margin-top:6px;font-size:12px;overflow-x:auto;white-space:pre-wrap}
.msg .source{font-size:11px;color:#8b949e;margin-top:4px;border-top:1px solid #30363d;padding-top:4px}
.input-area{background:#161b22;border-top:1px solid #30363d;padding:12px 16px;display:flex;gap:8px;align-items:flex-end}
.input-area textarea{flex:1;background:#0d1117;border:1px solid #30363d;border-radius:20px;padding:10px 16px;color:#e6edf3;font-size:14px;resize:none;outline:none;max-height:100px;line-height:1.4;font-family:inherit}
.input-area textarea:focus{border-color:#58a6ff}
.input-area button{background:#238636;color:#fff;border:none;width:38px;height:38px;border-radius:50%;font-size:16px;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:opacity .2s}
.input-area button:disabled{opacity:.4}
.welcome{text-align:center;padding:40px 16px;color:#8b949e}
.welcome .icon{font-size:40px;margin-bottom:12px}
.welcome p{font-size:13px;line-height:1.6}
.typing{font-size:12px;color:#8b949e;padding:4px 14px;align-self:flex-start}
.typing span{display:inline-block;width:6px;height:6px;border-radius:50%;background:#8b949e;margin:0 2px;animation:bounce 1.2s infinite}
.typing span:nth-child(2){animation-delay:.15s}.typing span:nth-child(3){animation-delay:.3s}
@keyframes bounce{0%,60%,100%{transform:translateY(0)}30%{transform:translateY(-6px)}}</style>
</head><body>
<div class="header"><div class="dot"></div><h1>企业 RAG 知识库</h1></div>
<div class="chat-area" id="chat">
<div class="welcome">
<div class="icon">🤖</div>
<p>你好！我是企业知识库助手<br/>可以问我任何关于公司的问题<br/><br/>💡 试试问：<b>公司有哪些部门？</b></p>
</div>
</div>
<div class="input-area">
<textarea id="inp" rows="1" placeholder="输入问题..." onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();send()}"></textarea>
<button id="btn" onclick="send()">➤</button>
</div>

<script>
const chat=document.getElementById('chat'),inp=document.getElementById('inp'),btn=document.getElementById('btn')
function addMsg(text,isUser,source){
const d=document.createElement('div');d.className='msg '+(isUser?'user':'bot')
let h=text
if(source&&source.length){h+='<div class="source">📎 参考: '+source.map(s=>s.name).join(', ')+'</div>'}
d.innerHTML=h;chat.appendChild(d);chat.scrollTop=chat.scrollHeight
}
function showTyping(){const d=document.createElement('div');d.className='typing';d.id='typing';d.innerHTML='<span/><span/><span/>';chat.appendChild(d);chat.scrollTop=chat.scrollHeight}
function hideTyping(){const t=document.getElementById('typing');if(t)t.remove()}
async function send(){
const t=inp.value.trim();if(!t)return
inp.value='';inp.style.height='auto';addMsg(t,true);btn.disabled=true;showTyping()
try{
const r=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:t})})
const d=await r.json()
hideTyping();addMsg(d.content||'抱歉，暂时无法回答。',false,d.sources||[])
}catch(e){hideTyping();addMsg('网络错误，请重试',false)}
btn.disabled=false;inp.focus()
}
inp.addEventListener('input',()=>{inp.style.height='auto';inp.style.height=Math.min(inp.scrollHeight,100)+'px'})
inp.focus()
</script>
</body></html>`)
})

const SUPPORTED_EXTS = new Set(['.txt', '.md', '.csv', '.json', '.log', '.xml', '.html', '.rst'])

function isDocFile(filename) {
  return SUPPORTED_EXTS.has(path.extname(filename).toLowerCase())
}

function discoverKnowledgeBases() {
  const docsDir = getCompanyDocsDir()
  if (!docsDir) return []
  try {
    const entries = fs.readdirSync(docsDir, { withFileTypes: true })
    const deptDirs = entries.filter(e => e.isDirectory())
    const result = []

    for (const dept of deptDirs) {
      const deptPath = path.join(docsDir, dept.name)
      const docs = []
      let subEntries
      try { subEntries = fs.readdirSync(deptPath, { withFileTypes: true }) } catch { continue }
      for (const se of subEntries) {
        if (se.isDirectory()) {
          const deepPath = path.join(deptPath, se.name)
          let deepEntries
          try { deepEntries = fs.readdirSync(deepPath, { withFileTypes: true }) } catch { continue }
          for (const de of deepEntries) {
            if (de.isFile() && isDocFile(de.name)) {
              docs.push(se.name + '/' + de.name)
            }
          }
        } else if (se.isFile() && isDocFile(se.name)) {
          docs.push(se.name)
        }
      }
      result.push({ id: dept.name, name: dept.name, docs, autoDiscovered: true })
    }

    if (result.length === 0) {
      const rootDocs = entries.filter(e => e.isFile() && isDocFile(e.name)).map(e => e.name)
      if (rootDocs.length > 0) {
        result.push({ id: 'default', name: path.basename(docsDir), docs: rootDocs, autoDiscovered: true })
      }
    }
    return result
  } catch (e) {
    console.error('[KB] discoverKnowledgeBases ERROR:', e.message)
    return []
  }
}
let knowledgeBases = []

let llmConfig = {
  apiKey: '',
  baseUrl: 'https://api.deepseek.com/v1',
  model: 'deepseek-chat',
  strictMode: false,
}

let ragflowReady = false
const chatSessionCache = {}
let kbInitInProgress = false

let docCache = null
function loadAllDocuments() {
  if (docCache) return docCache
  const docsDir = getCompanyDocsDir()
  if (!docsDir) { docCache = []; return docCache }
  const docs = []

  function scanDir(dirPath) {
    let entries
    try { entries = fs.readdirSync(dirPath, { withFileTypes: true }) } catch { return }
    for (const e of entries) {
      if (e.isDirectory()) {
        scanDir(path.join(dirPath, e.name))
      } else if (isDocFile(e.name)) {
        const filePath = path.join(dirPath, e.name)
        try {
          const parts = dirPath.replace(docsDir, '').split(path.sep).filter(Boolean)
          const deptName = parts[parts.length - 1] || parts[0] || path.basename(docsDir)
          const buf = fs.readFileSync(filePath)
          const detected = jschardet.detect(buf)
          let content
          try { content = iconv.decode(buf, detected.encoding || 'utf-8') } catch { content = iconv.decode(buf, 'gbk') }
          const paragraphs = content.split(/\n\s*\n/).filter(p => p.trim().length > 10)
          docs.push({ name: e.name, dept: deptName, content, paragraphs, path: filePath })
        } catch {}
      }
    }
  }

  scanDir(docsDir)
  docCache = docs
  return docCache
}

function searchLocalDocs(query, filters = {}) {
  if (pendingRebuild && !docCache) return []
  const docs = loadAllDocuments()
  if (docs.length === 0) return []
  let filteredDocs = docs
  if (filters.depts && filters.depts.length > 0) {
    filteredDocs = filteredDocs.filter(d => filters.depts.includes(d.dept))
  }
  if (filters.files && filters.files.length > 0) {
    filteredDocs = filteredDocs.filter(d => filters.files.includes(d.name))
  }
  if (filteredDocs.length === 0) return []
  const keywords = [query]
  for (let i = 0; i < query.length - 1; i++) {
    for (let len = 2; len <= 4 && i + len <= query.length; len++) {
      keywords.push(query.substring(i, i + len))
    }
  }
  const uniqueKw = [...new Set(keywords.filter(k => k.length >= 2))]
  const scored = []
  for (const doc of filteredDocs) {
    let score = 0
    const matches = []
    const docNameBase = doc.name.replace(/\.txt$/i, '')
    for (const para of doc.paragraphs) {
      let paraScore = 0
      const kwSet = new Set()
      for (const kw of uniqueKw) {
        let idx = 0
        while ((idx = para.indexOf(kw, idx)) !== -1) { paraScore += kw.length; idx += 1; kwSet.add(kw) }
        const nameIdx = docNameBase.indexOf(kw)
        if (nameIdx !== -1) paraScore += kw.length * 2
      }
      if (paraScore > 0) {
        score += paraScore
        matches.push({ text: para.length > 500 ? para.substring(0, 500) + '...' : para, score: paraScore, keywords: [...kwSet] })
      }
    }
    if (score > 0) scored.push({ name: doc.name, dept: doc.dept, score, matches: matches.sort((a, b) => b.score - a.score).slice(0, 3) })
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, 5)
}

async function callDeepSeekDirect(messages, systemPrompt) {
  const apiPath = llmConfig.baseUrl.endsWith('/') ? `${llmConfig.baseUrl}chat/completions` : `${llmConfig.baseUrl}/chat/completions`
  const url = new URL(apiPath)
  const isHttps = url.protocol === 'https:'
  const transport = isHttps ? https : http
  const body = JSON.stringify({
    model: llmConfig.model,
    messages: [{ role: 'system', content: systemPrompt }, ...messages],
    temperature: llmConfig.strictMode ? 0.1 : 0.7,
    max_tokens: 2000,
  })
  return new Promise((resolve, reject) => {
    const req = transport.request({
      method: 'POST', hostname: url.hostname, port: url.port || (isHttps ? 443 : 80), path: url.pathname + url.search, timeout: 60000,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${llmConfig.apiKey}` },
    }, (res) => {
      let data = ''
      res.on('data', c => data += c)
      res.on('end', () => { try { resolve(JSON.parse(data)) } catch { resolve({ choices: [{ message: { content: data } }] }) } })
    })
    req.setTimeout(60000)
    req.on('timeout', () => { req.destroy(); reject(new Error('DeepSeek 请求超时')) })
    req.on('error', reject)
    req.write(body)
    req.end()
  })
}

function getCompanyDocsDir() {
  if (currentDocsPath && fs.existsSync(currentDocsPath)) return currentDocsPath
  return null
}

function ragflowRequest(method, endpoint, body = null, isFormData = false) {
  return new Promise((resolve, reject) => {
    const url = new URL(endpoint, RAGFLOW_BASE)
    const options = {
      method,
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      timeout: 30000,
      headers: {
        'Content-Type': isFormData ? 'multipart/form-data' : 'application/json',
        Authorization: `Bearer ${llmConfig.apiKey}`,
      },
    }

    const req = http.request(options, (res) => {
      let data = ''
      res.on('data', (c) => (data += c))
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data) })
        } catch {
          resolve({ status: res.statusCode, data: data })
        }
      })
    })
    req.setTimeout(30000)
    req.on('timeout', () => {
      req.destroy()
      reject(new Error('RAGFlow 请求超时'))
    })
    req.on('error', reject)
    if (body) {
      if (typeof body === 'string') {
        req.write(body)
      } else {
        req.write(JSON.stringify(body))
      }
    }
    req.end()
  })
}

function checkDockerAvailable() {
  try {
    execSync(`${DOCKER_PATH} --version`, { stdio: 'pipe' })
    return true
  } catch {
    return false
  }
}

function checkRagflowRunning() {
  return new Promise((resolve) => {
    const url = new URL('/api/v1/version', RAGFLOW_BASE)
    const req = http.get(
      { hostname: url.hostname, port: url.port, path: url.pathname, timeout: 3000 },
      (res) => {
        resolve(res.statusCode < 500)
      }
    )
    req.on('error', () => resolve(false))
    req.on('timeout', () => {
      req.destroy()
      resolve(false)
    })
  })
}

function getRagflowToken() {
  return new Promise((resolve, reject) => {
    const url = new URL('/api/v1/token', RAGFLOW_BASE)
    const postData = JSON.stringify({ email: 'admin@ragflow.io', password: 'ragflow123' })
    const req = http.request(
      {
        method: 'POST',
        hostname: url.hostname,
        port: url.port,
        path: url.pathname,
        headers: { 'Content-Type': 'application/json' },
      },
      (res) => {
        let data = ''
        res.on('data', (c) => (data += c))
        res.on('end', () => {
          try {
            const j = JSON.parse(data)
            resolve(j.data?.access_token || j.access_token || '')
          } catch {
            resolve('')
          }
        })
      }
    )
    req.on('error', reject)
    req.write(postData)
    req.end()
  })
}

async function ensureKbReady() {
  const running = await checkRagflowRunning()
  if (!running) return

  try {
    const token = await getRagflowToken()
    if (!token) return

    for (const kb of knowledgeBases) {
      try {
        const listRes = await ragflowRequest('GET', `/api/v1/datasets?name=${encodeURIComponent(kb.name)}`)
        let datasetId = null
        if (listRes.data?.data?.length > 0) {
          datasetId = listRes.data.data[0].id
        } else {
          const createRes = await ragflowRequest('POST', '/api/v1/datasets', {
            name: kb.name,
            description: `${kb.name}知识库`,
            embedding_model: 'BAAI/bge-large-zh-v1.5',
            chunk_method: 'naive',
          })
          datasetId = createRes.data?.data?.id
        }
        kb.datasetId = datasetId
      } catch {
        continue
      }
    }
  } catch {
    /* silently fail */
  }
}

ensureKbReady()

app.get('/api/status', async (req, res) => {
  const dockerOk = checkDockerAvailable()
  const ragflowRunning = await checkRagflowRunning()
  ragflowReady = ragflowRunning

  res.json({
    docker: dockerOk,
    ragflow: ragflowRunning,
    ready: dockerOk && ragflowRunning,
    mode: ragflowRunning ? 'ragflow' : 'direct',
    knowledgeBases,
    docsPath: currentDocsPath || getCompanyDocsDir(),
    autoDiscovered: !currentDocsPath,
    wecomConfigured: !!(wecomConfig.token && wecomConfig.encodingAESKey && wecomConfig.corpId),
    mpConfigured: !!(mpConfig.appId && mpConfig.appSecret && mpConfig.token),
  })
})

app.get('/api/ragflow/health', async (req, res) => {
  const running = await checkRagflowRunning()
  res.json({ running })
})

app.post('/api/ragflow/start', async (req, res) => {
  const dockerOk = checkDockerAvailable()
  if (!dockerOk) {
    return res.status(503).json({ error: 'Docker 未安装或未启动，请先安装 Docker Desktop' })
  }

  if (!fs.existsSync(RAGFLOW_DOCKER_DIR)) {
    fs.mkdirSync(RAGFLOW_DOCKER_DIR, { recursive: true })
    const srcDir = path.join(__dirname, '..', '..', 'ragflow', 'docker')
    if (fs.existsSync(srcDir)) {
      fs.cpSync(srcDir, RAGFLOW_DOCKER_DIR, { recursive: true })
    }
  }

  try {
    execSync(`${DOCKER_PATH} compose -f "${path.join(RAGFLOW_DOCKER_DIR, 'docker-compose.yml')}" up -d`, {
      cwd: RAGFLOW_DOCKER_DIR,
      stdio: 'pipe',
      timeout: 120000,
    })
    res.json({ success: true, message: 'RAGFlow 容器启动中，请等待约 2-5 分钟初始化...' })
  } catch (e) {
    res.status(500).json({ error: `启动失败: ${e.message}` })
  }
})

app.post('/api/ragflow/stop', (req, res) => {
  try {
    execSync(`${DOCKER_PATH} compose -f "${path.join(RAGFLOW_DOCKER_DIR, 'docker-compose.yml')}" down`, {
      cwd: RAGFLOW_DOCKER_DIR,
      stdio: 'pipe',
    })
    ragflowReady = false
    res.json({ success: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

app.post('/api/kb/init', async (req, res) => {
  if (kbInitInProgress) return res.status(409).json({ error: { code: 'INIT_IN_PROGRESS', message: '知识库初始化正在进行中' } })
  kbInitInProgress = true

  const running = await checkRagflowRunning()
  if (!running) {
    kbInitInProgress = false
    return res.status(503).json({ error: { code: 'RAGFLOW_UNAVAILABLE', message: 'RAGFlow 服务未运行，请先启动', action: 'start_ragflow' } })
  }

  const docsDir = getCompanyDocsDir()
  if (!docsDir) {
    kbInitInProgress = false
    return res.status(400).json({ error: '未找到 company_docs 目录' })
  }

  const results = []

  for (const kb of knowledgeBases) {
    try {
      const listRes = await ragflowRequest('GET', `/api/v1/datasets?name=${encodeURIComponent(kb.name)}`)
      let datasetId = null
      if (listRes.data?.data?.length > 0) {
        datasetId = listRes.data.data[0].id
      } else {
        const createRes = await ragflowRequest('POST', '/api/v1/datasets', {
          name: kb.name,
          description: `${kb.name}知识库`,
          embedding_model: 'BAAI/bge-large-zh-v1.5',
          chunk_method: 'naive',
        })
        datasetId = createRes.data?.data?.id
      }

      kb.datasetId = datasetId

      if (datasetId) {
        const deptDir = path.join(docsDir, kb.name)
        if (fs.existsSync(deptDir)) {
          const files = fs.readdirSync(deptDir).filter((f) => f.endsWith('.txt'))
          if (files.length === 0) {
            results.push({ name: kb.name, status: 'warning', reason: '目录为空，无文档可上传' })
            continue
          }
          for (const file of files) {
            const existingRes = await ragflowRequest('GET', `/api/v1/datasets/${datasetId}/documents?name=${encodeURIComponent(file)}&page=1&page_size=1`)
            const alreadyExists = existingRes.data?.data?.length > 0 && existingRes.data.data[0].run !== 'FAIL'
            if (alreadyExists) {
              results.push({ name: `${kb.name}/${file}`, status: 'skipped', reason: '已存在' })
              continue
            }
            const filePath = path.join(deptDir, file)
            const buf = fs.readFileSync(filePath)
            const detected = jschardet.detect(buf)
            let content
            try {
              content = iconv.decode(buf, detected.encoding || 'utf-8')
            } catch {
              content = iconv.decode(buf, 'gbk')
            }
            await ragflowRequest('POST', `/api/v1/datasets/${datasetId}/documents`, {
              name: file,
              content: content,
              chunk_method: 'naive',
            })
          }
        } else {
          results.push({ name: kb.name, status: 'warning', reason: '目录为空，无文档可上传' })
          continue
        }
        await ragflowRequest('POST', `/api/v1/datasets/${datasetId}/chunks`)
      }

      results.push({ name: kb.name, status: 'ok', datasetId })
    } catch (e) {
      results.push({ name: kb.name, status: 'error', error: e.message })
    }
  }

  kbInitInProgress = false
  res.json({ success: true, results })
})

app.post('/api/chat', async (req, res) => {
  const { message, datasets, sources: sourceFilters } = req.body
  if (!message) return res.status(400).json({ error: '消息不能为空' })

  if (!llmConfig.apiKey || !llmConfig.apiKey.trim()) {
    return res.status(400).json({ error: { code: 'API_KEY_MISSING', message: '请先在设置中配置 LLM API Key', action: 'open_settings' } })
  }

  const running = await checkRagflowRunning()

  if (running) {
    const targetDatasets = datasets && datasets.length > 0 ? datasets : knowledgeBases.filter((kb) => kb.datasetId).map((kb) => kb.datasetId)
    try {
      const sessionKey = JSON.stringify(targetDatasets.sort())
      if (!chatSessionCache[sessionKey]) {
        const chatRes = await ragflowRequest('POST', '/api/v1/chats', {
          name: `session_${Date.now()}`,
          dataset_ids: targetDatasets,
        })
        chatSessionCache[sessionKey] = chatRes.data?.data?.id
        setTimeout(() => { delete chatSessionCache[sessionKey] }, 30 * 60 * 1000)
      }
      const chatId = chatSessionCache[sessionKey]
      if (!chatId) {
        return res.json({ role: 'assistant', content: '对话创建失败，请检查 RAGFlow 配置。', sources: [] })
      }
      const completionRes = await ragflowRequest('POST', `/api/v1/chats/${chatId}/completions`, {
        question: message,
        stream: false,
        model: llmConfig.model,
        base_url: llmConfig.baseUrl,
        api_key: llmConfig.apiKey,
      })
      const answer = completionRes.data?.data?.answer || completionRes.data?.answer || '抱歉，暂时无法获取回答。'
      const sources = (completionRes.data?.data?.reference || completionRes.data?.reference || []).map((ref) => ({
        name: ref.doc_name || ref.name || '未知文档',
        chunk: (ref.content || ref.chunk || '').substring(0, 200),
      }))
      return res.json({ role: 'assistant', content: answer, sources, mode: 'ragflow' })
    } catch (e) {
      return res.json({ role: 'assistant', content: `RAGFlow 请求出错: ${e.message}`, sources: [], mode: 'ragflow' })
    }
  }

  try {
    const searchResults = searchLocalDocs(message, sourceFilters || {})
    let context = ''
    const sources = []
    if (searchResults.length > 0) {
      context = searchResults.map(r => {
        const body = r.matches.map(m => m.text).join('\n---\n')
        sources.push({ name: `${r.dept}/${r.name}`, chunk: r.matches[0]?.text?.substring(0, 200) || '' })
        return `【${r.dept} - ${r.name}】\n${body}`
      }).join('\n\n')
    }

    const systemPrompt = context
      ? `你是企业知识库助手。请严格基于以下参考资料回答用户问题。如果参考资料中没有相关信息，请明确说明"知识库中暂未收录相关信息"${llmConfig.strictMode ? '，不得引用知识库以外的知识' : ''}。\n\n=== 参考资料 ===\n${context}\n=== 参考资料结束 ===`
      : `你是企业知识库助手。当前知识库中暂无与问题直接相关的文档。${llmConfig.strictMode ? '请明确告知用户知识库中未收录相关信息。' : '请基于你的通用知识尽力回答，并提示用户补充相关文档。'}`

    const llmRes = await callDeepSeekDirect([{ role: 'user', content: message }], systemPrompt)
    const answer = llmRes.choices?.[0]?.message?.content || llmRes.error?.message || '抱歉，暂时无法获取回答。'

    res.json({ role: 'assistant', content: answer, sources, mode: 'direct' })
  } catch (e) {
    res.json({ role: 'assistant', content: `直连模式请求出错: ${e.message}`, sources: [], mode: 'direct' })
  }
})

app.get('/api/kb/list', async (req, res) => {
  const running = await checkRagflowRunning()
  if (!running) {
    return res.json(knowledgeBases.map((kb) => ({ ...kb, ragflowConnected: false })))
  }

  try {
    const listRes = await ragflowRequest('GET', '/api/v1/datasets')
    const datasets = listRes.data?.data || []
    const enriched = knowledgeBases.map((kb) => {
      const match = datasets.find((d) => d.name === kb.name)
      return { ...kb, datasetId: match?.id || kb.datasetId, docCount: match?.doc_count || kb.docs?.length || 0, ragflowConnected: true }
    })
    res.json(enriched)
  } catch {
    res.json(knowledgeBases.map((kb) => ({ ...kb, ragflowConnected: false })))
  }
})

app.get('/api/kb/files', (req, res) => {
  const docs = loadAllDocuments()
  const tree = {}
  for (const doc of docs) {
    if (!tree[doc.dept]) tree[doc.dept] = []
    tree[doc.dept].push({ name: doc.name, size: doc.content.length })
  }
  res.json(tree)
})

app.get('/api/llm/config', (req, res) => {
  res.json(llmConfig)
})

app.post('/api/llm/config', (req, res) => {
  const { apiKey, baseUrl, model, strictMode } = req.body
  if (baseUrl) {
    try {
      const u = new URL(baseUrl)
      if (u.protocol !== 'https:') return res.status(400).json({ error: { code: 'INVALID_BASE_URL', message: '仅支持 HTTPS 协议' } })
      const hostname = u.hostname
      if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname.startsWith('192.168.') || hostname.startsWith('10.') || hostname.startsWith('172.')) {
        return res.status(400).json({ error: { code: 'INVALID_BASE_URL', message: '不允许使用内网地址' } })
      }
    } catch { return res.status(400).json({ error: { code: 'INVALID_BASE_URL', message: 'Base URL 格式不合法' } }) }
  }
  if (apiKey) llmConfig.apiKey = apiKey
  if (baseUrl) llmConfig.baseUrl = baseUrl
  if (model) llmConfig.model = model
  if (strictMode !== undefined) llmConfig.strictMode = strictMode
  res.json({ success: true, config: llmConfig })
})

app.get('/api/platform/integrations', (req, res) => {
  res.json([
    { id: 'feishu', name: '飞书', icon: 'MessageSquare', status: 'available', desc: '支持飞书企业自建应用和商店应用' },
    { id: 'wecom', name: '企业微信', icon: 'Building2', status: 'available', desc: '支持企业微信 AI 机器人和外部客服' },
    { id: 'dingtalk', name: '钉钉', icon: 'Cloud', status: 'available', desc: '支持钉钉官方机器人' },
    { id: 'qq', name: 'QQ', icon: 'Zap', status: 'available', desc: '支持 QQ 个人号和官方 API' },
    { id: 'wechat', name: '微信', icon: 'MessageCircle', status: 'available', desc: '支持微信公众号和个人号' },
  ])
})

const wecomCrypto = require('./wecom-crypto')

function extractCDATA(xml, tag) {
  const re = new RegExp(`<${tag}><!\\[CDATA\\[(.*?)\\]\\]></${tag}>`, 's')
  const m = xml.match(re)
  return m ? m[1] : null
}

function extractTag(xml, tag) {
  const re = new RegExp(`<${tag}>(.*?)</${tag}>`, 's')
  const m = xml.match(re)
  return m ? m[1] : null
}

function parseWecomMsg(decryptedXml) {
  return {
    toUserName: extractCDATA(decryptedXml, 'ToUserName'),
    fromUserName: extractCDATA(decryptedXml, 'FromUserName'),
    createTime: extractTag(decryptedXml, 'CreateTime'),
    msgType: extractCDATA(decryptedXml, 'MsgType'),
    content: extractCDATA(decryptedXml, 'Content'),
    msgId: extractTag(decryptedXml, 'MsgId'),
  }
}

function buildWecomReplyXML(fromUser, toUser, content) {
  const ts = Math.floor(Date.now() / 1000)
  return `<xml>
<ToUserName><![CDATA[${toUser}]]></ToUserName>
<FromUserName><![CDATA[${fromUser}]]></FromUserName>
<CreateTime>${ts}</CreateTime>
<MsgType><![CDATA[text]]></MsgType>
<Content><![CDATA[${content}]]></Content>
</xml>`
}

app.get('/api/wecom/callback', (req, res) => {
  const { msg_signature, timestamp, nonce, echostr } = req.query
  if (!wecomConfig.token || !wecomConfig.encodingAESKey) {
    return res.status(503).send('WeChat Work not configured')
  }
  try {
    if (!wecomCrypto.verifySignature(wecomConfig.token, timestamp, nonce, msg_signature, echostr)) {
      return res.status(403).send('Signature verification failed')
    }
    const decrypted = wecomCrypto.decrypt(echostr, wecomConfig.encodingAESKey, wecomConfig.corpId)
    res.send(decrypted)
  } catch (e) {
    console.error('[WeCom] URL verify error:', e.message)
    res.status(500).send('Verification error')
  }
})

app.post('/api/wecom/callback', async (req, res) => {
  const { msg_signature, timestamp, nonce } = req.query

  if (!wecomConfig.token || !wecomConfig.encodingAESKey) {
    return res.status(503).send('WeChat Work not configured')
  }

  let xmlBody = ''
  if (typeof req.body === 'string') {
    xmlBody = req.body
  } else if (Buffer.isBuffer(req.body)) {
    xmlBody = req.body.toString('utf-8')
  } else {
    xmlBody = JSON.stringify(req.body)
  }

  const encryptField = extractCDATA(xmlBody, 'Encrypt')
  if (!encryptField) {
    return res.status(400).send('Invalid message format')
  }

  try {
    if (!wecomCrypto.verifySignature(wecomConfig.token, timestamp, nonce, msg_signature, encryptField)) {
      return res.status(403).send('Signature verification failed')
    }

    const decrypted = wecomCrypto.decrypt(encryptField, wecomConfig.encodingAESKey, wecomConfig.corpId)
    const msg = parseWecomMsg(decrypted)

    if (msg.msgType !== 'text' || !msg.content) {
      const echoXml = buildWecomReplyXML(msg.toUserName, msg.fromUserName, '暂仅支持文本消息，请发送文字提问。')
      const encrypted = wecomCrypto.encrypt(echoXml, wecomConfig.encodingAESKey, wecomConfig.corpId)
      const replyXml = wecomCrypto.buildReplyXML(encrypted, wecomConfig.token, timestamp, nonce)
      return res.type('xml').send(replyXml)
    }

    const searchResults = searchLocalDocs(msg.content.trim(), {})
    let replyContent = ''
    const sources = []

    if (searchResults.length > 0) {
      const topResult = searchResults[0]
      replyContent = `【${topResult.dept} - ${topResult.name}】\n${topResult.matches.map((m) => m.text).join('\n---\n')}`
      if (replyContent.length > 1800) replyContent = replyContent.substring(0, 1800) + '...\n\n(内容过长已截断)'
      for (const r of searchResults.slice(0, 3)) {
        sources.push({ name: `${r.dept}/${r.name}`, chunk: r.matches[0]?.text?.substring(0, 100) || '' })
      }
    } else {
      replyContent = '知识库中暂未收录相关信息，请换个问题试试。'
    }

    const replyMsgXml = buildWecomReplyXML(msg.toUserName, msg.fromUserName, replyContent)
    const encryptedReply = wecomCrypto.encrypt(replyMsgXml, wecomConfig.encodingAESKey, wecomConfig.corpId)
    const finalXml = wecomCrypto.buildReplyXML(encryptedReply, wecomConfig.token, timestamp, nonce)

    res.type('xml').send(finalXml)

    if (wecomConfig.webhookUrl && llmConfig.apiKey && searchResults.length > 0) {
      const systemPrompt = `你是企业知识库助手。请严格基于以下参考资料，用简洁的语言回答用户问题。\n\n=== 参考资料 ===\n${searchResults.map((r) => r.matches.map((m) => m.text).join('\n---\n')).join('\n\n')}\n=== 参考资料结束 ===\n\n用户问题：${msg.content}`
      callDeepSeekDirect([{ role: 'user', content: msg.content }], systemPrompt)
        .then((llmRes) => {
          const llmAnswer = llmRes.choices?.[0]?.message?.content || ''
          if (llmAnswer) {
            const payload = JSON.stringify({
              msgtype: 'text',
              text: { content: `🤖 AI 增强回答:\n\n${llmAnswer.substring(0, 1800)}` },
            })
            const webhookUrl = new URL(wecomConfig.webhookUrl)
            const transport = webhookUrl.protocol === 'https:' ? require('https') : require('http')
            const wr = transport.request({
              method: 'POST', hostname: webhookUrl.hostname, port: webhookUrl.port || (webhookUrl.protocol === 'https:' ? 443 : 80),
              path: webhookUrl.pathname + webhookUrl.search, timeout: 10000,
              headers: { 'Content-Type': 'application/json' },
            }, () => {})
            wr.on('error', (e) => console.error('[WeCom] webhook push error:', e.message))
            wr.write(payload)
            wr.end()
          }
        })
        .catch((e) => console.error('[WeCom] LLM follow-up error:', e.message))
    }
  } catch (e) {
    console.error('[WeCom] message error:', e.message)
    res.status(500).send('Processing error')
  }
})

app.get('/api/wecom/config', (req, res) => {
  res.json({
    token: wecomConfig.token ? '***' : '',
    encodingAESKey: wecomConfig.encodingAESKey ? '***' : '',
    corpId: wecomConfig.corpId || '',
    webhookUrl: wecomConfig.webhookUrl || '',
    configured: !!(wecomConfig.token && wecomConfig.encodingAESKey && wecomConfig.corpId),
  })
})

const crypto = require('crypto')

function mpSha1(token, timestamp, nonce) {
  const sorted = [token, timestamp, nonce].sort()
  return crypto.createHash('sha1').update(sorted.join('')).digest('hex')
}

function mpExtractXml(xml, tag) {
  const re = new RegExp(`<${tag}><!\\[CDATA\\[(.*?)\\]\\]></${tag}>`, 's')
  const m = xml.match(re)
  return m ? m[1] : null
}

function mpExtractTag(xml, tag) {
  const re = new RegExp(`<${tag}>(.*?)</${tag}>`, 's')
  const m = xml.match(re)
  return m ? m[1] : null
}

app.get('/api/wechat/mp/callback', (req, res) => {
  const { signature, timestamp, nonce, echostr } = req.query
  if (!mpConfig.token || !mpConfig.appId) return res.status(503).send('MP not configured')
  try {
    if (mpSha1(mpConfig.token, timestamp, nonce) !== signature) return res.status(403).send('Signature failed')
    res.send(echostr)
  } catch (e) { res.status(500).send(e.message) }
})

app.post('/api/wechat/mp/callback', async (req, res) => {
  const { signature, timestamp, nonce } = req.query
  if (!mpConfig.token || !mpConfig.appId) return res.status(503).send('MP not configured')

  let xmlBody = ''
  if (typeof req.body === 'string') xmlBody = req.body
  else if (Buffer.isBuffer(req.body)) xmlBody = req.body.toString('utf-8')
  else if (req.body) xmlBody = JSON.stringify(req.body)

  try {
    if (mpSha1(mpConfig.token, timestamp, nonce) !== signature) return res.status(403).send('Signature failed')

    const fromUser = mpExtractXml(xmlBody, 'FromUserName')
    const toUser = mpExtractXml(xmlBody, 'ToUserName')
    const msgType = mpExtractXml(xmlBody, 'MsgType')
    const content = mpExtractXml(xmlBody, 'Content')

    if (!fromUser || msgType !== 'text' || !content) {
      const replyXml = `<xml><ToUserName><![CDATA[${fromUser || ''}]]></ToUserName><FromUserName><![CDATA[${toUser || ''}]]></FromUserName><CreateTime>${Math.floor(Date.now() / 1000)}</CreateTime><MsgType><![CDATA[text]]></MsgType><Content><![CDATA[暂仅支持文本消息]]></Content></xml>`
      return res.type('xml').send(replyXml)
    }

    const searchResults = searchLocalDocs(content.trim(), {})
    let replyContent = ''
    if (searchResults.length > 0) {
      replyContent = `【${searchResults[0].dept}/${searchResults[0].name}】\n${searchResults[0].matches.map(m => m.text).join('\n---\n')}`
      if (replyContent.length > 1800) replyContent = replyContent.substring(0, 1800) + '...'
    } else {
      replyContent = '知识库中暂未找到相关信息，换个问题试试？'
    }

    const ts = Math.floor(Date.now() / 1000)
    const replyXml = `<xml>
<ToUserName><![CDATA[${fromUser}]]></ToUserName>
<FromUserName><![CDATA[${toUser}]]></FromUserName>
<CreateTime>${ts}</CreateTime>
<MsgType><![CDATA[text]]></MsgType>
<Content><![CDATA[${replyContent}]]></Content>
</xml>`

    res.type('xml').send(replyXml)

    if (llmConfig.apiKey && searchResults.length > 0) {
      callDeepSeekDirect([{ role: 'user', content }], `你是企业知识库助手。基于以下资料简洁回答：\n${searchResults.map(r => r.matches.map(m => m.text).join('\n')).join('\n\n')}`)
        .then(llmRes => { console.log('[MP] LLM follow-up ready for user:', fromUser) })
        .catch(() => {})
    }
  } catch (e) { res.status(500).send(e.message) }
})

app.get('/api/wechat/mp/config', (req, res) => {
  res.json({ appId: mpConfig.appId ? mpConfig.appId.substring(0, 8) + '****' : '', token: mpConfig.token || '', configured: !!(mpConfig.appId && mpConfig.appSecret && mpConfig.token) })
})

app.post('/api/wechat/mp/config', (req, res) => {
  const { appId, appSecret, token } = req.body
  if (!appId || !appSecret || !token) return res.status(400).json({ error: 'appId, appSecret, token 均为必填' })
  mpConfig = { appId, appSecret, token }
  const cfg = getSharedConfig()
  cfg.mp = mpConfig
  try { fs.writeFileSync(CONFIG_FILE + '.tmp', JSON.stringify(cfg, null, 2), 'utf-8'); fs.renameSync(CONFIG_FILE + '.tmp', CONFIG_FILE) } catch {}
  res.json({ success: true, configured: true })
})

app.post('/api/platform/connect', async (req, res) => {
  const { platform, config } = req.body

  try {
    const url = new URL('/api/feishu/callback', 'http://localhost:5300')
    res.json({
      success: true,
      message: `${platform} 平台连接请求已提交`,
      webhook: `http://localhost:5300/api/${platform}/callback`,
      qrCode: null,
      instructions:
        platform === 'feishu'
          ? '请在飞书开放平台创建自建应用，将以下回调地址填入"事件订阅"配置'
          : '请在企业微信管理后台创建 AI 机器人，配置 API 回调地址',
    })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

let pendingRebuild = null

async function rebuildKnowledgeBase() {
  if (pendingRebuild) return pendingRebuild
  pendingRebuild = (async () => {
    docCache = null
    knowledgeBases = discoverKnowledgeBases()
    loadAllDocuments()
    await new Promise(r => setTimeout(r, 100))
    pendingRebuild = null
  })()
  return pendingRebuild
}

app.get('/api/docs/path', (req, res) => {
  res.json({ docsPath: currentDocsPath || getCompanyDocsDir(), configPath: currentDocsPath, autoDiscovered: !currentDocsPath })
})

app.post('/api/docs/path', async (req, res) => {
  const { docsPath: newPath } = req.body
  if (!newPath || typeof newPath !== 'string') {
    return res.status(400).json({ error: '请提供有效的文件夹路径' })
  }
  const absPath = path.resolve(newPath)
  if (!fs.existsSync(absPath)) {
    return res.status(400).json({ error: `文件夹不存在: ${absPath}` })
  }
  const stat = fs.statSync(absPath)
  if (!stat.isDirectory()) {
    return res.status(400).json({ error: '路径不是文件夹' })
  }
  currentDocsPath = absPath
  await rebuildKnowledgeBase()
  res.json({ success: true, docsPath: absPath, knowledgeBases })
})

app.post('/api/docs/refresh', async (req, res) => {
  await rebuildKnowledgeBase()
  res.json({ success: true, knowledgeBases })
})

const upload = multer({ dest: path.join(__dirname, '..', 'uploaded_docs'), limits: { fileSize: 10 * 1024 * 1024 } })

app.post('/api/docs/upload', upload.array('files', 50), (req, res) => {
  try {
    const folderName = req.body.folderName || 'uploaded_kb'
    const targetDir = path.join(__dirname, '..', 'uploaded_docs', folderName)
    if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true })

    const files = req.files || []
    let savedCount = 0
    for (const file of files) {
      const originalName = file.originalname || `doc_${Date.now()}.txt`
      const targetPath = path.join(targetDir, originalName)
      fs.renameSync(file.path, targetPath)
      savedCount++
    }

    const absDir = path.resolve(targetDir)
    currentDocsPath = absDir
    docCache = null
    knowledgeBases = discoverKnowledgeBases()

    res.json({ success: true, docsPath: absDir, savedFiles: savedCount, knowledgeBases })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

app.get('/api/debug/kb', (req, res) => {
  const docsDir = getCompanyDocsDir()
  const rawEntries = docsDir && fs.existsSync(docsDir) ? fs.readdirSync(docsDir, { withFileTypes: true }).map(e => ({ name: e.name, isDir: e.isDirectory() })) : []
  const kbs = discoverKnowledgeBases()
  res.json({ docsDir, rawEntries: rawEntries.length ? rawEntries : [], kbs, currentDocsPath })
})

app.listen(PORT, () => {
  console.log(`[BFF] Server running on http://0.0.0.0:${PORT}`)
})
