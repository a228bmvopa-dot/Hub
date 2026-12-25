const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('serverForgeDesktop', {
  platform: process.platform,
  isDesktop: true,
});
