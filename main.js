const { app, BrowserWindow, Tray, Menu, nativeImage, Notification, ipcMain } = require('electron');
const path = require('path');
const store = require('./src/modules/store');
const shortcutManager = require('./src/modules/shortcuts');
const { setupIPC, resolveTheme } = require('./src/modules/ipc');

let tray = null;
let dashboardWindow = null;
let settingsWindow = null;

const mainWindowRef = { get: () => dashboardWindow };

app.whenReady().then(() => {
  createTray();
  createDashboard();
  setupIPC(mainWindowRef);
  shortcutManager.registerActiveProfile();

  shortcutManager.onLaunch(({ shortcut }) => {
    const settings = store.getSettings();
    if (settings.showNotifications) {
      new Notification({
        title: '⚡ Shortcut Launcher',
        body: `Launching "${shortcut.name}"...`,
        silent: false
      }).show();
    }
    if (dashboardWindow && !dashboardWindow.isDestroyed()) {
      dashboardWindow.webContents.send('shortcut-fired', { shortcutId: shortcut.id });
    }
  });
});

function themeBgColor() {
  return resolveTheme(store.getThemePreference()) === 'dark' ? '#0f1117' : '#f6f7fb';
}

function blockExternalNavigation(event, url) {
  if (new URL(url).protocol !== 'file:') event.preventDefault();
}

app.on('window-all-closed', (e) => {
  e.preventDefault();
});

app.on('will-quit', () => {
  shortcutManager.unregisterAll();
});

function createTray() {
  const icon = nativeImage.createFromPath(path.join(__dirname, 'assets', 'tray-icon.png'));

  tray = new Tray(icon);
  tray.setToolTip('Shortflow');
  updateTrayMenu();

  tray.on('double-click', () => {
    showDashboard();
  });
}

function updateTrayMenu() {
  const profiles = store.getProfiles();
  const activeId = store.getActiveProfileId();

  const profileItems = profiles.length === 0
    ? [{ label: 'No profiles yet', enabled: false }]
    : profiles.map(p => ({
        label: `${p.icon} ${p.name}`,
        type: 'radio',
        checked: p.id === activeId,
        click: () => {
          store.setActiveProfileId(p.id);
          shortcutManager.registerActiveProfile();
          updateTrayMenu();
          if (dashboardWindow && !dashboardWindow.isDestroyed()) {
            dashboardWindow.webContents.send('profile-changed');
          }
        }
      }));

  const menu = Menu.buildFromTemplate([
    { label: '⚡ Shortflow', enabled: false },
    { type: 'separator' },
    { label: 'Active Profile:', enabled: false },
    ...profileItems,
    { type: 'separator' },
    { label: '🖥 Open Dashboard', click: () => showDashboard() },
    { label: '⚙️ Settings', click: () => showSettings() },
    { type: 'separator' },
    { label: '❌ Quit', click: () => { shortcutManager.unregisterAll(); app.exit(0); } }
  ]);

  tray.setContextMenu(menu);
}

function createDashboard() {
  dashboardWindow = new BrowserWindow({
    width: 900,
    height: 650,
    minWidth: 750,
    minHeight: 500,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: themeBgColor(),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      safeDialogs: true,
      preload: path.join(__dirname, 'src/preload.js')
    },
    icon: path.join(__dirname, 'assets', 'tray-icon.png'),
    show: true
  });

  dashboardWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  dashboardWindow.webContents.on('will-navigate', blockExternalNavigation);

  dashboardWindow.loadFile('src/windows/dashboard/index.html');

  dashboardWindow.on('close', (e) => {
    e.preventDefault();
    dashboardWindow.hide();
  });
}

function showDashboard() {
  if (!dashboardWindow || dashboardWindow.isDestroyed()) {
    createDashboard();
  } else {
    dashboardWindow.show();
    dashboardWindow.focus();
    dashboardWindow.webContents.send('refresh');
  }
}

function showSettings() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.show();
    settingsWindow.focus();
    return;
  }
  settingsWindow = new BrowserWindow({
    width: 520,
    height: 560,
    frame: false,
    backgroundColor: themeBgColor(),
    resizable: false,
    parent: dashboardWindow,
    modal: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      safeDialogs: true,
      preload: path.join(__dirname, 'src/preload.js')
    }
  });
  settingsWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  settingsWindow.webContents.on('will-navigate', blockExternalNavigation);
  settingsWindow.loadFile('src/windows/settings/index.html');
  settingsWindow.on('closed', () => { settingsWindow = null; });
}

global.showSettings = showSettings;
global.updateTrayMenu = updateTrayMenu;

ipcMain.on('window-minimize', (e) => {
  BrowserWindow.fromWebContents(e.sender)?.minimize();
});
ipcMain.on('window-maximize', (e) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  if (!win) return;
  if (win.isMaximized()) { win.unmaximize(); } else { win.maximize(); }
});
ipcMain.on('window-close', (e) => {
  BrowserWindow.fromWebContents(e.sender)?.hide();
});
ipcMain.on('open-settings', () => {
  showSettings();
});
