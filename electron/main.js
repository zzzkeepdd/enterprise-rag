const { app, BrowserWindow, ipcMain, shell, dialog, Menu } = require('electron')
const path = require('path')
const fs = require('fs')
const { fork, spawn } = require('child_process')
const Store = require('electron-store')

let mainWindow = null
let serverProcess = null
let tunnelProcess = null
let tunnelUrl = ''

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    frame: true,
    autoHideMenuBar: true,
    titleBarStyle: 'hiddenInset',
    backgroundColor: '#0d1117',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false,
      preload: path.join(__dirname, 'preload.js'),
    },
  })

  Menu.setApplicationMenu(null)

  const isDev = !app.isPackaged
  const startUrl = isDev
    ? 'http://localhost:5173'
    : `file://${path.join(__dirname, '..', 'dist', 'index.html')}`

  mainWindow.loadURL(startUrl)

  mainWindow.webContents.session.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self' http://localhost:* https://api.deepseek.com; img-src 'self' data: https://*.loca.lt https://*.trycloudflare.com",
        ],
      },
    })
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })
}

const CONFIG_FILE = path.join(app.getPath('userData'), 'rag-config.json')

function getSharedConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'))
    }
  } catch {}
  return { docsPath: '', wecom: { token: '', encodingAESKey: '', corpId: '', webhookUrl: '' }, mp: { appId: '', appSecret: '', token: '' } }
}

function saveSharedConfig(config) {
  const tmpFile = CONFIG_FILE + '.tmp'
  fs.writeFileSync(tmpFile, JSON.stringify(config, null, 2), 'utf-8')
  fs.renameSync(tmpFile, CONFIG_FILE)
}

function startServer() {
  serverProcess = fork(path.join(__dirname, '..', 'server', 'index.js'), [], {
    env: { ...process.env, BFF_PORT: '3456', USER_DATA_PATH: app.getPath('userData') },
    silent: false,
  })
  serverProcess.on('error', (err) => console.error('[electron] BFF error:', err.message))
}

function stopServer() {
  if (serverProcess) { serverProcess.kill(); serverProcess = null }
}

function getTunnelBinPath() {
  const isDev = !app.isPackaged
  if (isDev) {
    return path.join(__dirname, '..', 'cloudflared.exe')
  }
  return path.join(process.resourcesPath, 'cloudflared.exe')
}

function startTunnel() {
  const binPath = getTunnelBinPath()
  if (!fs.existsSync(binPath)) {
    console.log('[electron] cloudflared not found at:', binPath)
    return
  }

  tunnelProcess = spawn(binPath, ['tunnel', '--url', 'http://localhost:3456', '--no-autoupdate'], {
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  let started = false
  tunnelProcess.stdout.on('data', (data) => {
    const text = data.toString()
    console.log('[tunnel]', text.trim())

    if (!started) {
      const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i)
      if (match) {
        tunnelUrl = match[0]
        started = true
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('tunnel:url', tunnelUrl)
        }
      }
    }
  })

  tunnelProcess.stderr.on('data', (data) => {
    const text = data.toString()
    console.log('[tunnel]', text.trim())
    if (!started) {
      const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i)
      if (match) {
        tunnelUrl = match[0]
        started = true
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('tunnel:url', tunnelUrl)
        }
      }
    }
  })

  tunnelProcess.on('error', (err) => { console.error('[tunnel] spawn error:', err.message); tunnelUrl = '' })
  tunnelProcess.on('exit', (code) => { console.log('[tunnel] exited with code', code); tunnelUrl = '' })
}

function stopTunnel() {
  if (tunnelProcess) { tunnelProcess.kill(); tunnelProcess = null; tunnelUrl = '' }
}

app.whenReady().then(() => {
  startServer()
  const isDev = !app.isPackaged
  setTimeout(() => {
    createWindow()
    startTunnel()
  }, isDev ? 0 : 1500)

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  stopTunnel()
  stopServer()
  if (process.platform !== 'darwin') app.quit()
})

const store = new Store({ encryptionKey: 'enterprise-rag-key', name: 'rag-config' })

ipcMain.handle('store:get', (_event, key) => store.get(key))
ipcMain.handle('store:set', (_event, key, value) => store.set(key, value))
ipcMain.handle('store:delete', (_event, key) => store.delete(key))
ipcMain.handle('get-app-path', () => app.getPath('userData'))

ipcMain.handle('select-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
    title: '选择企业知识库文件夹',
    buttonLabel: '选择此文件夹',
  })
  if (result.canceled || result.filePaths.length === 0) return null
  return result.filePaths[0]
})

ipcMain.handle('config:get', () => getSharedConfig())
ipcMain.handle('config:setDocsPath', (_event, docsPath) => {
  const config = getSharedConfig()
  config.docsPath = docsPath
  saveSharedConfig(config)
  return { success: true, docsPath }
})
ipcMain.handle('config:setWecom', (_event, wecomConfig) => {
  const config = getSharedConfig()
  config.wecom = { ...config.wecom, ...wecomConfig }
  saveSharedConfig(config)
  return { success: true, wecom: config.wecom }
})

ipcMain.handle('tunnel:getUrl', () => tunnelUrl || null)
ipcMain.handle('tunnel:restart', () => {
  stopTunnel()
  setTimeout(() => startTunnel(), 1000)
  return 'restarting'
})