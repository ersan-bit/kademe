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

// Menü ve pencere metinleri. Türkçe varsayılandır; web uygulaması seçilen dildeki metinleri
// 'set-language' ile gönderir ve menü yeniden kurulur.
let L = {
  windowTitle: 'KADEME | Kademeli İndirim Analizi',
  file: 'Dosya',
  savePdf: 'Raporu PDF olarak kaydet…',
  saveExcel: 'Raporu Excel olarak kaydet…',
  print: 'Raporu yazdır…',
  settings: 'Ayarlar…',
  quit: 'Çıkış',
  edit: 'Düzen',
  undo: 'Geri al',
  redo: 'Yinele',
  cut: 'Kes',
  copy: 'Kopyala',
  paste: 'Yapıştır',
  selectAll: 'Tümünü seç',
  view: 'Görünüm',
  lightTheme: 'Açık tema',
  darkTheme: 'Koyu tema',
  reload: 'Yeniden yükle',
  resetZoom: 'Gerçek boyut',
  zoomIn: 'Yakınlaştır',
  zoomOut: 'Uzaklaştır',
  fullscreen: 'Tam ekran',
  help: 'Yardım',
  manual: 'Kullanım kılavuzu',
  about: 'KADEME hakkında',
  aboutDetail: 'Kademeli (artımlı) fiyat indirimi altında ekonomik sipariş miktarı analizi.\nBütün hesaplar bu bilgisayarda yapılır; program internete bağlanmaz.',
  ok: 'Tamam',
  savePdfTitle: 'Raporu PDF olarak kaydet',
  pdfFilter: 'PDF belgesi',
  pdfDefaultName: 'KADEME raporu.pdf',
  xlsxFilter: 'Excel çalışma kitabı',
  xlsxTitle: 'Raporu Excel olarak kaydet',
  jsonFilter: 'KADEME yedek dosyası',
  jsonTitle: 'Yedek dosyasını kaydet',
  noData: 'Dosya içeriği alınamadı.',
};
let currentTheme = 'light';

const BG = { light: '#ffffff', dark: '#14181f' };

// Tema değişince pencere zemini, Windows başlık çubuğu ve menüdeki seçim eşitlenir.
function syncTheme(t) {
  currentTheme = t;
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
  const safe = path.basename(String(fileName)).replace(/[\\/:*?"<>|]+/g, '-') || L.pdfDefaultName;
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: L.savePdfTitle,
    defaultPath: path.join(app.getPath('documents'), safe.endsWith('.pdf') ? safe : `${safe}.pdf`),
    filters: [{ name: L.pdfFilter, extensions: ['pdf'] }],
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

// Excel raporu (.xlsx) ve yedek (.json) dosyalarını kaydeder. Excel raporu kaydedilince açılır.
const FILE_KINDS = {
  xlsx: { name: () => L.xlsxFilter, ext: 'xlsx', title: () => L.xlsxTitle, open: true },
  json: { name: () => L.jsonFilter, ext: 'json', title: () => L.jsonTitle, open: false },
};
ipcMain.handle('save-file', async (_e, req) => {
  if (!win) return { ok: false };
  const kind = FILE_KINDS[req && req.kind === 'json' ? 'json' : 'xlsx'];
  const base = path.basename(String((req && req.fileName) || 'KADEME')).replace(/[\\/:*?"<>|]+/g, '-') || 'KADEME';
  const data = req && req.data;
  if (!(data instanceof Uint8Array)) return { ok: false, error: L.noData };
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: kind.title(),
    defaultPath: path.join(app.getPath('documents'), base.endsWith(`.${kind.ext}`) ? base : `${base}.${kind.ext}`),
    filters: [{ name: kind.name(), extensions: [kind.ext] }],
  });
  if (canceled || !filePath) return { ok: false };
  try {
    await fs.writeFile(filePath, Buffer.from(data));
    if (kind.open) shell.openPath(filePath);
    return { ok: true, path: filePath };
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err) };
  }
});

const run = (js) => win && win.webContents.executeJavaScript(js).catch(() => {});
const goTo = (screen) => run(`window.kademeGo && window.kademeGo('${screen}')`);

function createWindow() {
  win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 420,
    minHeight: 600,
    title: L.windowTitle,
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
function buildMenu() {
  menu = Menu.buildFromTemplate([
  ...(isMac ? [{ role: 'appMenu' }] : []),
  {
    label: L.file,
    submenu: [
      {
        label: L.savePdf,
        accelerator: 'CmdOrCtrl+S',
        click: () => win && win.webContents.executeJavaScript('window.kademeExportPdf && window.kademeExportPdf()').catch(() => {}),
      },
      {
        label: L.saveExcel,
        accelerator: 'CmdOrCtrl+E',
        click: () => run('window.kademeExportExcel && window.kademeExportExcel()'),
      },
      { label: L.print, accelerator: 'CmdOrCtrl+P', click: () => win && win.webContents.print({}) },
      { type: 'separator' },
      { label: L.settings, accelerator: 'CmdOrCtrl+,', click: () => goTo('ayarlar') },
      { type: 'separator' },
      { role: 'quit', label: L.quit },
    ],
  },
  {
    label: L.edit,
    submenu: [
      { role: 'undo', label: L.undo },
      { role: 'redo', label: L.redo },
      { type: 'separator' },
      { role: 'cut', label: L.cut },
      { role: 'copy', label: L.copy },
      { role: 'paste', label: L.paste },
      { role: 'selectAll', label: L.selectAll },
    ],
  },
  {
    label: L.view,
    submenu: [
      { id: 'theme-light', label: L.lightTheme, type: 'radio', checked: currentTheme === 'light', click: () => chooseTheme('light') },
      { id: 'theme-dark', label: L.darkTheme, type: 'radio', checked: currentTheme === 'dark', click: () => chooseTheme('dark') },
      { type: 'separator' },
      { role: 'reload', label: L.reload },
      { type: 'separator' },
      { role: 'resetZoom', label: L.resetZoom },
      { role: 'zoomIn', label: L.zoomIn },
      { role: 'zoomOut', label: L.zoomOut },
      { type: 'separator' },
      { role: 'togglefullscreen', label: L.fullscreen },
    ],
  },
  {
    label: L.help,
    submenu: [
      { label: L.manual, accelerator: 'F1', click: () => goTo('yardim') },
      { type: 'separator' },
      {
        label: L.about,
        click: () =>
          win &&
          dialog.showMessageBox(win, {
            type: 'info',
            title: L.about,
            message: `KADEME ${app.getVersion()}`,
            detail: L.aboutDetail,
            buttons: [L.ok],
          }),
      },
    ],
  },
]);
  Menu.setApplicationMenu(menu);
}

// Web uygulaması dil değiştirince menü, pencere başlığı ve kaydetme pencereleri yeni dile geçer.
ipcMain.on('set-language', (_e, strings) => {
  if (!strings || typeof strings !== 'object') return;
  const next = { ...L };
  for (const k of Object.keys(L)) if (typeof strings[k] === 'string' && strings[k]) next[k] = strings[k];
  L = next;
  buildMenu();
  if (win) win.setTitle(L.windowTitle);
});

app.whenReady().then(() => {
  buildMenu();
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
