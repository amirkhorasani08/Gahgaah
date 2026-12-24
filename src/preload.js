const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('rz', {
  platform: process.platform,
  prayer: (q) => ipcRenderer.invoke('prayer', q),
  holidays: (q) => ipcRenderer.invoke('holidays', q),
  geocode: (q) => ipcRenderer.invoke('geocode', q),
  reverse: (q) => ipcRenderer.invoke('reverse', q),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (p) => ipcRenderer.invoke('settings:set', p),
  pin: (on) => ipcRenderer.send('pin', on),
  resize: (h) => ipcRenderer.send('resize', h),
  open: (url) => ipcRenderer.send('open', url),
  hide: () => ipcRenderer.send('hide'),
  setLang: (l) => ipcRenderer.send('lang', l),
  checkUpdate: () => ipcRenderer.invoke('update:check'),
  onUpdate: (fn) => ipcRenderer.on('update:state', (_e, u) => fn(u)),
  onShow: (fn) => ipcRenderer.on('popup:show', fn),
  onHide: (fn) => ipcRenderer.on('popup:hide', fn),
});
