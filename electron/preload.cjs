// The only bridge between the web app and the desktop shell: printing / save-as-PDF and in-app updates.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('starsysDesktop', {
  print: (opts) => ipcRenderer.invoke('print:run', opts),
  savePdf: (opts) => ipcRenderer.invoke('print:pdf', opts),
  updates: {
    state: () => ipcRenderer.invoke('update:state'),
    check: () => ipcRenderer.invoke('update:check'),
    download: () => ipcRenderer.invoke('update:download'),
    install: () => ipcRenderer.invoke('update:install'),
    onStatus: (cb) => {
      const fn = (_e, s) => cb(s);
      ipcRenderer.on('update:status', fn);
      return () => ipcRenderer.removeListener('update:status', fn);
    }
  }
});
