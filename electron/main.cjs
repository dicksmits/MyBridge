'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const {
  app,
  BrowserWindow,
  Menu,
  dialog,
  screen,
  session,
} = require('electron');

const DIST_DIR = path.resolve(__dirname, '../dist');
const ELECTRON_ICONS_DIR = path.resolve(__dirname, 'icons');
const INDEX_HTML_PATH = path.join(DIST_DIR, 'index.html');
const ROOT_PUBLIC_FOLDERS = new Set(['cards', 'cardbacks', 'wasm']);

function resolveWindowIconPath() {
  const candidates =
    process.platform === 'win32'
      ? [
          path.join(ELECTRON_ICONS_DIR, 'icon.ico'),
          path.join(DIST_DIR, 'favicon.ico'),
          path.join(ELECTRON_ICONS_DIR, 'icon.png'),
          path.join(DIST_DIR, 'icon-512.png'),
        ]
      : [
          path.join(ELECTRON_ICONS_DIR, 'icon.png'),
          path.join(DIST_DIR, 'icon-512.png'),
          path.join(DIST_DIR, 'pwa-512x512.png'),
        ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

const DEFAULT_WINDOW_WIDTH = 1440;
const DEFAULT_WINDOW_HEIGHT = 920;
const MIN_WINDOW_WIDTH = 1024;
const MIN_WINDOW_HEIGHT = 680;
const MIN_ZOOM_FACTOR = 0.6;
const MAX_ZOOM_FACTOR = 1.5;
const ZOOM_STEP = 0.1;

function calculateInitialWindowBounds(workArea) {
  const safeAreaWidth =
    workArea && Number.isFinite(workArea.width) && workArea.width > 0
      ? Math.floor(workArea.width)
      : DEFAULT_WINDOW_WIDTH;
  const safeAreaHeight =
    workArea && Number.isFinite(workArea.height) && workArea.height > 0
      ? Math.floor(workArea.height)
      : DEFAULT_WINDOW_HEIGHT;

  const width = Math.min(DEFAULT_WINDOW_WIDTH, safeAreaWidth);
  const height = Math.min(DEFAULT_WINDOW_HEIGHT, safeAreaHeight);
  const minWidth = Math.min(MIN_WINDOW_WIDTH, width);
  const minHeight = Math.min(MIN_WINDOW_HEIGHT, height);

  const bounds = {
    width,
    height,
    minWidth,
    minHeight,
  };

  if (workArea && Number.isFinite(workArea.x) && Number.isFinite(workArea.y)) {
    bounds.x = Math.round(workArea.x + Math.max(0, (safeAreaWidth - width) / 2));
    bounds.y = Math.round(workArea.y + Math.max(0, (safeAreaHeight - height) / 2));
  }

  return bounds;
}

function calculateRecommendedZoomFactor(workAreaHeight) {
  if (!Number.isFinite(workAreaHeight) || workAreaHeight <= 0) {
    return 1.0;
  }
  if (workAreaHeight <= 900) {
    return 0.8;
  }
  if (workAreaHeight <= 1050) {
    return 0.88;
  }
  return 1.0;
}

function clampZoomFactor(factor) {
  const numeric = Number.isFinite(factor) ? factor : 1.0;
  const clamped = Math.min(MAX_ZOOM_FACTOR, Math.max(MIN_ZOOM_FACTOR, numeric));
  return Math.round(clamped * 100) / 100;
}

function stepZoomFactor(currentFactor, direction) {
  const base = Number.isFinite(currentFactor) ? currentFactor : 1.0;
  const delta = direction === 'in' ? ZOOM_STEP : -ZOOM_STEP;
  return clampZoomFactor(base + delta);
}

function parseZoomShortcut(input) {
  if (!input || input.type !== 'keyDown' || input.alt || (!input.control && !input.meta)) {
    return null;
  }
  const key = typeof input.key === 'string' ? input.key : '';
  const code = typeof input.code === 'string' ? input.code : '';

  if (key === '+' || key === '=' || code === 'Equal' || code === 'NumpadAdd') {
    return 'in';
  }
  if (key === '-' || key === '_' || code === 'Minus' || code === 'NumpadSubtract') {
    return 'out';
  }
  if (key === '0' || code === 'Digit0' || code === 'Numpad0') {
    return 'reset';
  }
  return null;
}

function isBackAppCommand(command) {
  return command === 'browser-backward';
}

function triggerInAppBackNavigation(win) {
  if (!win || win.isDestroyed() || !win.webContents) {
    return;
  }
  void win.webContents
    .executeJavaScript("window.dispatchEvent(new CustomEvent('mybridge:navigate-back'))", true)
    .catch(() => {});
}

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

function buildAppMenu(win, zoomActions) {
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
        {
          label: 'Aanbevolen schaal',
          accelerator: 'CmdOrCtrl+0',
          click: () => zoomActions?.resetZoom(),
        },
        {
          label: 'Inzoomen',
          accelerator: 'CmdOrCtrl+=',
          click: () => zoomActions?.zoomIn(),
        },
        {
          label: 'Uitzoomen',
          accelerator: 'CmdOrCtrl+-',
          click: () => zoomActions?.zoomOut(),
        },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Volledig scherm' },
      ],
    },
    {
      label: 'Navigatie',
      submenu: [
        {
          label: 'Terug',
          accelerator: isMac ? 'Cmd+[' : 'Alt+Left',
          click: () => triggerInAppBackNavigation(win),
        },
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
  const primaryDisplay = screen.getPrimaryDisplay();
  const primaryWorkAreaSize = primaryDisplay.workAreaSize;
  const primaryWorkArea = primaryDisplay.workArea || {
    x: 0,
    y: 0,
    width: primaryWorkAreaSize.width,
    height: primaryWorkAreaSize.height,
  };
  const initialBounds = calculateInitialWindowBounds({
    x: primaryWorkArea.x,
    y: primaryWorkArea.y,
    width: primaryWorkAreaSize.width,
    height: primaryWorkAreaSize.height,
  });

  const windowIconPath = resolveWindowIconPath();
  const win = new BrowserWindow({
    width: initialBounds.width,
    height: initialBounds.height,
    minWidth: initialBounds.minWidth,
    minHeight: initialBounds.minHeight,
    ...(Number.isFinite(initialBounds.x) && Number.isFinite(initialBounds.y)
      ? { x: initialBounds.x, y: initialBounds.y }
      : { center: true }),
    title: 'MyBridge',
    ...(windowIconPath ? { icon: windowIconPath } : {}),
    autoHideMenuBar: process.platform !== 'darwin',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  let hasManualZoomOverride = false;
  let currentRecommendedZoom = calculateRecommendedZoomFactor(primaryWorkAreaSize.height);

  const getRecommendedZoomForWindow = () => {
    try {
      const display =
        !win.isDestroyed() && typeof screen.getDisplayMatching === 'function'
          ? screen.getDisplayMatching(win.getBounds())
          : screen.getPrimaryDisplay();
      return calculateRecommendedZoomFactor(display?.workAreaSize?.height);
    } catch {
      return currentRecommendedZoom;
    }
  };

  const applyZoomFactor = (nextFactor, { isManual, force = false }) => {
    if (!win || win.isDestroyed()) {
      return;
    }
    const clamped = clampZoomFactor(nextFactor);
    hasManualZoomOverride = Boolean(isManual);
    const current = win.webContents.getZoomFactor();
    if (force || Math.abs(current - clamped) > 0.001) {
      win.webContents.setZoomFactor(clamped);
    }
  };

  const syncRecommendedZoom = ({ force = false } = {}) => {
    if (!win || win.isDestroyed()) {
      return;
    }
    const nextRecommended = getRecommendedZoomForWindow();
    const changed = nextRecommended !== currentRecommendedZoom;
    currentRecommendedZoom = nextRecommended;
    if (!hasManualZoomOverride && (force || changed)) {
      applyZoomFactor(currentRecommendedZoom, { isManual: false, force });
    }
  };

  const zoomActions = {
    zoomIn: () => {
      if (!win || win.isDestroyed()) return;
      const current = win.webContents.getZoomFactor();
      applyZoomFactor(stepZoomFactor(current, 'in'), { isManual: true });
    },
    zoomOut: () => {
      if (!win || win.isDestroyed()) return;
      const current = win.webContents.getZoomFactor();
      applyZoomFactor(stepZoomFactor(current, 'out'), { isManual: true });
    },
    resetZoom: () => {
      currentRecommendedZoom = getRecommendedZoomForWindow();
      applyZoomFactor(currentRecommendedZoom, { isManual: false, force: true });
    },
  };

  win.webContents.on('did-finish-load', () => {
    syncRecommendedZoom({ force: true });
  });

  win.on('moved', () => {
    syncRecommendedZoom();
  });

  win.on('resized', () => {
    syncRecommendedZoom();
  });

  win.on('maximize', () => {
    syncRecommendedZoom();
  });

  win.on('unmaximize', () => {
    syncRecommendedZoom();
  });

  const handleDisplayMetricsChanged = () => {
    syncRecommendedZoom();
  };
  if (typeof screen.on === 'function') {
    screen.on('display-metrics-changed', handleDisplayMetricsChanged);
  }
  win.on('closed', () => {
    if (typeof screen.removeListener === 'function') {
      screen.removeListener('display-metrics-changed', handleDisplayMetricsChanged);
    }
  });

  win.webContents.on('before-input-event', (event, input) => {
    const zoomAction = parseZoomShortcut(input);
    if (!zoomAction) {
      return;
    }
    event.preventDefault();
    if (zoomAction === 'in') {
      zoomActions.zoomIn();
    } else if (zoomAction === 'out') {
      zoomActions.zoomOut();
    } else if (zoomAction === 'reset') {
      zoomActions.resetZoom();
    }
  });

  win.on('app-command', (_event, command) => {
    if (isBackAppCommand(command)) {
      triggerInAppBackNavigation(win);
    }
  });

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  win.webContents.on('will-navigate', (event, targetUrl) => {
    if (!isAllowedNavigation(targetUrl)) {
      event.preventDefault();
    }
  });

  buildAppMenu(win, zoomActions);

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
  resolveWindowIconPath,
  isAllowedNavigation,
  getSaveFilters,
  calculateInitialWindowBounds,
  calculateRecommendedZoomFactor,
  clampZoomFactor,
  stepZoomFactor,
  parseZoomShortcut,
  isBackAppCommand,
};
