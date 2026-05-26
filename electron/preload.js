const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  getAppPath: () => ipcRenderer.invoke('get-app-path'),
  selectFolder: () => ipcRenderer.invoke('select-folder'),
  getConfig: () => ipcRenderer.invoke('config:get'),
  setDocsPath: (docsPath) => ipcRenderer.invoke('config:setDocsPath', docsPath),
  setWecomConfig: (wecomConfig) => ipcRenderer.invoke('config:setWecom', wecomConfig),
  getTunnelUrl: () => ipcRenderer.invoke('tunnel:getUrl'),
  restartTunnel: () => ipcRenderer.invoke('tunnel:restart'),
  onTunnelUrl: (callback) => {
    ipcRenderer.on('tunnel:url', (_event, url) => callback(url))
  },
})