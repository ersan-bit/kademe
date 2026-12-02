// KADEME masaüstü uygulaması — Electron ana süreci.
// Derlenmiş web uygulamasını (dist/) yerel dosyadan açar; internet gerekmez.
const { app, BrowserWindow, Menu, shell, ipcMain, nativeTheme, dialog } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');

// Tek örnek: program ikinci kez açılırsa mevcut pencere öne gelir.
if (!app.requestSingleInstanceLock()) {
  app.quit();
}

let win = null;
let menu = null;

const BG = { light: '#ffffff', dark: '#14181f' };

// Tema değişince pencere zemini, Windows başlık çubuğu ve menüdeki seçim eşitlenir.
function syncTheme(t) {
  nativeTheme.themeSource = t;
  if (win) win.setBackgroundColor(BG[t]);
  const item = menu && menu.getMenuItemById(t === 'dark' ? 'theme-dark' : 'theme-light');
  if (item) item.checked = true;
}

function chooseTheme(t) {
  if (win) win.webContents.executeJavaScript(`window.kademeSetTheme && window.kademeSetTheme('${t}')`).catch(() => {});
  syncTheme(t);
}

ipcMain.on('theme-changed', (_e, t) => syncTheme(t === 'dark' ? 'dark' : 'light'));

// Raporu (yazdırma görünümü) PDF olarak kaydeder ve kaydedilen dosyayı açar.
ipcMain.handle('save-pdf', async (_e, fileName) => {
  if (!win) return { ok: false };
  const safe = path.basename(String(fileName)).replace(/[\\/:*?"<>|]+/g, '-') || 'KADEME raporu.pdf';
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: 'Raporu PDF olarak kaydet',
    defaultPath: path.join(app.getPath('documents'), safe.endsWith('.pdf') ? safe : `${safe}.pdf`),
    filters: [{ name: 'PDF belgesi', extensions: ['pdf'] }],
  });
  if (canceled || !filePath) return { ok: false };
  try {
    const data = await win.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true });
    await fs.writeFile(filePath, data);
    shell.openPath(filePath);
    return { ok: true, path: filePath };
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err) };
  }
});

function createWindow() {
  win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 420,
    minHeight: 600,
    title: 'KADEME | Kademeli İndirim Analizi',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    backgroundColor: BG.light,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      preload: path.join(__dirname, 'preload.cjs'),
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
menu = Menu.buildFromTemplate([
  ...(isMac ? [{ role: 'appMenu' }] : []),
  {
    label: 'Dosya',
    submenu: [
      {
        label: 'Raporu PDF olarak kaydet…',
        accelerator: 'CmdOrCtrl+S',
        click: () => win && win.webContents.executeJavaScript('window.kademeExportPdf && window.kademeExportPdf()').catch(() => {}),
      },
      { label: 'Raporu yazdır…', accelerator: 'CmdOrCtrl+P', click: () => win && win.webContents.print({}) },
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
      { id: 'theme-light', label: 'Açık tema', type: 'radio', checked: true, click: () => chooseTheme('light') },
      { id: 'theme-dark', label: 'Koyu tema', type: 'radio', click: () => chooseTheme('dark') },
      { type: 'separator' },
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
