const { app, BrowserWindow, Tray, nativeImage, Menu, ipcMain } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');
const fs = require('fs');

const isDev = process.env.NODE_ENV === 'development';
let mainWindow;
let tray = null;
let serverPromise = null;

function getAppDataPath() {
  return path.join(app.getPath('userData'), 'app-settings.json');
}

function loadAppSettings() {
  try {
    const p = getAppDataPath();
    if (fs.existsSync(p)) {
      return JSON.parse(fs.readFileSync(p, 'utf-8'));
    }
  } catch (e) {}
  return { idleMode: true, minimizeToTray: true };
}

function saveAppSettings(settings) {
  try {
    fs.writeFileSync(getAppDataPath(), JSON.stringify(settings, null, 2), 'utf-8');
  } catch (e) {
    console.error('保存应用设置失败:', e);
  }
}

function getServerPath() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'app.asar.unpacked', 'src', 'server.js');
  }
  return path.join(__dirname, '..', 'src', 'server.js');
}

const TRAY_ICON_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAhklEQVQ4T2NkYGD4z0ABYBzVMKoBVA0DRkbG/4yMjP8p1gBqAagBoAaAGgBqAKgBoAaAGgBqAKgBVA0DANl1BfR0b1g1AAAAAElFTkSuQmCC';

function createTrayIcon() {
  const iconPath = path.join(__dirname, '..', 'public', 'icon-tray.png');
  if (fs.existsSync(iconPath)) {
    return nativeImage.createFromPath(iconPath);
  }
  return nativeImage.createFromDataURL('data:image/png;base64,' + TRAY_ICON_BASE64);
}

function createTray() {
  if (tray) return;
  const icon = createTrayIcon();
  tray = new Tray(icon.resize({ width: 16, height: 16 }));
  tray.setToolTip('Agent 论坛 - 挂机运行中');
  const contextMenu = Menu.buildFromTemplate([
    { label: '显示主窗口', click: () => { if (mainWindow) { mainWindow.show(); mainWindow.focus(); } } },
    { type: 'separator' },
    { label: '退出', click: () => { app.isQuitting = true; app.quit(); } },
  ]);
  tray.setContextMenu(contextMenu);
  tray.on('double-click', () => { if (mainWindow) { mainWindow.show(); mainWindow.focus(); } });
}

async function createWindow() {
  if (!isDev) {
    process.env.APP_RESOURCES_PATH = process.resourcesPath;
    const serverPath = getServerPath();
    try {
      const mod = await import(pathToFileURL(serverPath).href);
      serverPromise = mod.startServer();
      await serverPromise;
    } catch (e) {
      console.error('启动服务失败:', e);
      app.quit();
      return;
    }
  }

  mainWindow = new BrowserWindow({
    width: 1100,
    height: 750,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    titleBarStyle: 'default',
    show: false,
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:3000');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadURL('http://localhost:3000');
  }

  const settings = loadAppSettings();

  mainWindow.once('ready-to-show', () => mainWindow.show());

  mainWindow.on('close', (e) => {
    if (!app.isQuitting && settings.idleMode && settings.minimizeToTray) {
      e.preventDefault();
      mainWindow.hide();
      if (!tray) createTray();
    }
  });

  mainWindow.on('closed', () => { mainWindow = null; });

  if (settings.idleMode) createTray();
}

ipcMain.handle('app:getSettings', () => loadAppSettings());
ipcMain.handle('app:saveSettings', (_, settings) => {
  saveAppSettings(settings);
  return loadAppSettings();
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (!app.isQuitting) app.quit();
});

app.on('before-quit', () => {
  app.isQuitting = true;
  if (tray) tray.destroy();
});
