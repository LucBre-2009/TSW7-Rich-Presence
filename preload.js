const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('tswRpc', {
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveSettings: settings => ipcRenderer.invoke('save-settings', settings),
  start: settings => ipcRenderer.invoke('start-rpc', settings),
  stop: () => ipcRenderer.invoke('stop-rpc'),
  onStatus: callback => ipcRenderer.on('rpc-status', (_event, status) => callback(status))
});
