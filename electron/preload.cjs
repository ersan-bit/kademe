// Web uygulamasının seçtiği temayı ana sürece bildirir (Görünüm menüsü bununla eşitlenir).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kademeDesktop', {
  themeChanged: (t) => ipcRenderer.send('theme-changed', t === 'dark' ? 'dark' : 'light'),
  // Seçilen dildeki menü ve pencere metinleri (yalnız metin değerleri iletilir)
  setLanguage: (strings) => {
    const out = {};
    if (strings && typeof strings === 'object') for (const [k, v] of Object.entries(strings)) if (typeof v === 'string') out[k] = v.slice(0, 400);
    ipcRenderer.send('set-language', out);
  },
  savePdf: (fileName) => ipcRenderer.invoke('save-pdf', String(fileName || 'KADEME raporu.pdf')),
  // Excel raporu ve yedek dosyası: baytlar ana sürece gönderilir, kaydetme penceresi orada açılır.
  saveFile: (req) =>
    ipcRenderer.invoke('save-file', {
      fileName: String((req && req.fileName) || 'KADEME'),
      kind: req && req.kind === 'json' ? 'json' : 'xlsx',
      data: req && req.data,
    }),
});
