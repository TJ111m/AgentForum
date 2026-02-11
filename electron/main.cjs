const { app, BrowserWindow } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

const isDev = process.env.NODE_ENV === 'development';
let mainWindow;
let serverPromise = null;

function getServerPath() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'app.asar.unpacked', 'src', 'server.js');
  }
  return path.join(__dirname, '..', 'src', 'server.js');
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

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('closed', () => { mainWindow = null; });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  app.quit();
});
