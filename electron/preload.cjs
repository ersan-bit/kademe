// Web uygulamasının seçtiği temayı ana sürece bildirir (Görünüm menüsü bununla eşitlenir).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kademeDesktop', {
  themeChanged: (t) => ipcRenderer.send('theme-changed', t === 'dark' ? 'dark' : 'light'),
  savePdf: (fileName) => ipcRenderer.invoke('save-pdf', String(fileName || 'KADEME raporu.pdf')),
});
