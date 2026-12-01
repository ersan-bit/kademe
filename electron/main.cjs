// KADEME masaüstü uygulaması — Electron ana süreci.
// Derlenmiş web uygulamasını (dist/) yerel dosyadan açar; internet gerekmez.
const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('node:path');

// Tek örnek: program ikinci kez açılırsa mevcut pencere öne gelir.
if (!app.requestSingleInstanceLock()) {
  app.quit();
}

let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 420,
    minHeight: 600,
    title: 'KADEME | Kademeli İndirim Analizi',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    backgroundColor: '#f3f5f8',
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  win.once('ready-to-show', () => {
    win.maximize();
    win.show();
  });

  // Dış bağlantılar varsayılan tarayıcıda açılır; uygulama içinde yeni pencere açılmaz.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file:')) e.preventDefault();
  });
}

const isMac = process.platform === 'darwin';
const menu = Menu.buildFromTemplate([
  ...(isMac ? [{ role: 'appMenu' }] : []),
  {
    label: 'Dosya',
    submenu: [
      { label: 'Yazdır / PDF Kaydet…', accelerator: 'CmdOrCtrl+P', click: () => win && win.webContents.print({}) },
      { type: 'separator' },
      { role: 'quit', label: 'Çıkış' },
    ],
  },
  {
    label: 'Düzen',
    submenu: [
      { role: 'undo', label: 'Geri al' },
      { role: 'redo', label: 'Yinele' },
      { type: 'separator' },
      { role: 'cut', label: 'Kes' },
      { role: 'copy', label: 'Kopyala' },
      { role: 'paste', label: 'Yapıştır' },
      { role: 'selectAll', label: 'Tümünü seç' },
    ],
  },
  {
    label: 'Görünüm',
    submenu: [
      { role: 'reload', label: 'Yeniden yükle' },
      { type: 'separator' },
      { role: 'resetZoom', label: 'Gerçek boyut' },
      { role: 'zoomIn', label: 'Yakınlaştır' },
      { role: 'zoomOut', label: 'Uzaklaştır' },
      { type: 'separator' },
      { role: 'togglefullscreen', label: 'Tam ekran' },
    ],
  },
]);

app.whenReady().then(() => {
  Menu.setApplicationMenu(menu);
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('second-instance', () => {
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});

app.on('window-all-closed', () => {
  if (!isMac) app.quit();
});
