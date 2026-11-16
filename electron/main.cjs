'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const {
  app,
  BrowserWindow,
  Menu,
  dialog,
  session,
} = require('electron');

const DIST_DIR = path.resolve(__dirname, '../dist');
const INDEX_HTML_PATH = path.join(DIST_DIR, 'index.html');
const ROOT_PUBLIC_FOLDERS = new Set(['cards', 'cardbacks', 'wasm']);

/**
 * Resolves root-relative public asset URLs (e.g. file:///cards/... or file:///C:/cards/...)
 * to the bundled files inside dist/ when running from file:// in Electron.
 */
function resolveLocalDistAssetPath(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'file:') {
      return null;
    }

    const decodedPath = decodeURIComponent(parsed.pathname);
    // Strip optional Windows drive letter prefix like /C:/ when root-relative /cards/... was resolved
    const normalized = decodedPath.replace(/^\/[A-Za-z]:(?=\/)/, '');
    const segments = normalized.split('/').filter(Boolean);
    if (segments.length < 2) {
      return null;
    }

    const topFolder = segments[0];
    if (!ROOT_PUBLIC_FOLDERS.has(topFolder)) {
      return null;
    }

    const candidate = path.resolve(DIST_DIR, ...segments);
    if (!candidate.startsWith(DIST_DIR + path.sep)) {
      return null;
    }

    return fs.existsSync(candidate) ? candidate : null;
  } catch {
    return null;
  }
}

function isAllowedNavigation(targetUrl) {
  try {
    const parsed = new URL(targetUrl);
    if (parsed.protocol === 'file:') {
      const targetPath = path.resolve(decodeURIComponent(parsed.pathname).replace(/^\/([A-Za-z]:)/, '$1'));
      return targetPath === INDEX_HTML_PATH || targetPath.startsWith(DIST_DIR + path.sep);
    }
    const devUrl = process.env.ELECTRON_START_URL;
    if (devUrl) {
      return parsed.origin === new URL(devUrl).origin;
    }
    return false;
  } catch {
    return false;
  }
}

function getSaveFilters(filename) {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.pbn') {
    return [
      { name: 'Portable Bridge Notation (*.pbn)', extensions: ['pbn'] },
      { name: 'Alle bestanden', extensions: ['*'] },
    ];
  }
  if (ext === '.json') {
    return [
      { name: 'JSON-bestand (*.json)', extensions: ['json'] },
      { name: 'Alle bestanden', extensions: ['*'] },
    ];
  }
  if (ext === '.pdf') {
    return [
      { name: 'PDF-document (*.pdf)', extensions: ['pdf'] },
      { name: 'Alle bestanden', extensions: ['*'] },
    ];
  }
  return [{ name: 'Alle bestanden', extensions: ['*'] }];
}

async function exportCurrentPageToPdf(win) {
  if (!win || win.isDestroyed()) {
    return;
  }
  const result = await dialog.showSaveDialog(win, {
    title: 'Opslaan als PDF',
    defaultPath: path.join(app.getPath('documents'), 'MyBridge-systeemkaart.pdf'),
    filters: [{ name: 'PDF-document (*.pdf)', extensions: ['pdf'] }],
  });

  if (result.canceled || !result.filePath) {
    return;
  }

  const pdfBuffer = await win.webContents.printToPDF({
    printBackground: true,
    pageSize: 'A4',
  });
  await fs.promises.writeFile(result.filePath, pdfBuffer);
}

function buildAppMenu(win) {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' },
              { type: 'separator' },
              { role: 'services' },
              { type: 'separator' },
              { role: 'hide' },
              { role: 'hideOthers' },
              { role: 'unhide' },
              { type: 'separator' },
              { role: 'quit' },
            ],
          },
        ]
      : []),
    {
      label: 'Bestand',
      submenu: [
        {
          label: 'Afdrukken...',
          accelerator: 'CmdOrCtrl+P',
          click: () => {
            if (win && !win.isDestroyed()) {
              win.webContents.print({ printBackground: true });
            }
          },
        },
        {
          label: 'Opslaan als PDF...',
          accelerator: 'CmdOrCtrl+Shift+P',
          click: () => {
            void exportCurrentPageToPdf(win);
          },
        },
        { type: 'separator' },
        isMac ? { role: 'close', label: 'Venster sluiten' } : { role: 'quit', label: 'Afsluiten' },
      ],
    },
    {
      label: 'Bewerken',
      submenu: [
        { role: 'undo', label: 'Ongedaan maken' },
        { role: 'redo', label: 'Opnieuw' },
        { type: 'separator' },
        { role: 'cut', label: 'Knippen' },
        { role: 'copy', label: 'Kopiëren' },
        { role: 'paste', label: 'Plakken' },
        { role: 'selectAll', label: 'Alles selecteren' },
      ],
    },
    {
      label: 'Beeld',
      submenu: [
        { role: 'reload', label: 'Opnieuw laden' },
        { role: 'resetZoom', label: 'Ware grootte' },
        { role: 'zoomIn', label: 'Inzoomen' },
        { role: 'zoomOut', label: 'Uitzoomen' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Volledig scherm' },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function configureSessionHandlers(activeSession) {
  activeSession.webRequest.onBeforeRequest({ urls: ['file://*'] }, (details, callback) => {
    const resolvedAsset = resolveLocalDistAssetPath(details.url);
    if (resolvedAsset) {
      callback({ redirectURL: pathToFileURL(resolvedAsset).toString() });
      return;
    }
    callback({});
  });

  activeSession.on('will-download', (_event, item) => {
    const filename = item.getFilename() || 'mybridge-export';
    item.setSaveDialogOptions({
      title: 'Bestand opslaan',
      defaultPath: path.join(app.getPath('downloads'), filename),
      filters: getSaveFilters(filename),
    });
  });
}

function createMainWindow() {
  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 700,
    title: 'MyBridge',
    autoHideMenuBar: process.platform !== 'darwin',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  win.webContents.on('will-navigate', (event, targetUrl) => {
    if (!isAllowedNavigation(targetUrl)) {
      event.preventDefault();
    }
  });

  buildAppMenu(win);

  const devUrl = process.env.ELECTRON_START_URL;
  if (devUrl) {
    void win.loadURL(devUrl);
  } else {
    void win.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  return win;
}

if (typeof app !== 'undefined') {
  app.whenReady().then(() => {
    configureSessionHandlers(session.defaultSession);
    createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}

module.exports = {
  resolveLocalDistAssetPath,
  isAllowedNavigation,
  getSaveFilters,
};
