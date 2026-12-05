// Web uygulamasının seçtiği temayı ana sürece bildirir (Görünüm menüsü bununla eşitlenir).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kademeDesktop', {
  themeChanged: (t) => ipcRenderer.send('theme-changed', t === 'dark' ? 'dark' : 'light'),
  savePdf: (fileName) => ipcRenderer.invoke('save-pdf', String(fileName || 'KADEME raporu.pdf')),
  // Excel raporu ve yedek dosyası: baytlar ana sürece gönderilir, kaydetme penceresi orada açılır.
  saveFile: (req) =>
    ipcRenderer.invoke('save-file', {
      fileName: String((req && req.fileName) || 'KADEME'),
      kind: req && req.kind === 'json' ? 'json' : 'xlsx',
      data: req && req.data,
    }),
});
