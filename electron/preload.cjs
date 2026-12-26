const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('serverForgeDesktop', {
  platform: process.platform,
  isDesktop: true,
  openMiniWindow: (serverId) => ipcRenderer.invoke('open-server-mini-window', String(serverId)),
});

