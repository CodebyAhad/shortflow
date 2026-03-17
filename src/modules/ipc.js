const { ipcMain, dialog, app, BrowserWindow, nativeTheme, shell } = require('electron');
const store = require('./store');
const { registerActiveProfile } = require('./shortcuts');

function resolveTheme(preference) {
  if (preference === 'light' || preference === 'dark') return preference;
  return nativeTheme.shouldUseDarkColors ? 'dark' : 'light';
}

function broadcastToAllWindows(channel, payload) {
  for (const win of BrowserWindow.getAllWindows()) {
    if (win.isDestroyed()) continue;
    win.webContents.send(channel, payload);
  }
}

function clampDelay(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n) || n < 0) return 0;
  if (n > 30000) return 30000;
  return Math.round(n);
}

function sanitizeApps(apps) {
  if (!Array.isArray(apps)) return [];
  return apps.map(a => ({
    appPath: typeof a.appPath === 'string' ? a.appPath : '',
    appName: typeof a.appName === 'string' ? a.appName : '',
    delayMs: clampDelay(a.delayMs)
  })).filter(a => a.appPath);
}

function sanitizeShortcutInput(shortcut) {
  if (!shortcut || typeof shortcut !== 'object') return null;
  const name = typeof shortcut.name === 'string' ? shortcut.name.slice(0, 80) : 'Unnamed';
  const keybinding = typeof shortcut.keybinding === 'string' ? shortcut.keybinding.slice(0, 80) : '';
  const apps = sanitizeApps(shortcut.apps || []);
  if (!name || !keybinding || apps.length === 0) {
    return null;
  }
  return { name, keybinding, apps };
}

function sanitizeShortcutUpdates(updates) {
  if (!updates || typeof updates !== 'object') return {};
  const out = {};
  if ('name' in updates && typeof updates.name === 'string') {
    out.name = updates.name.slice(0, 80);
  }
  if ('keybinding' in updates && typeof updates.keybinding === 'string') {
    out.keybinding = updates.keybinding.slice(0, 80);
  }
  if ('apps' in updates) {
    const apps = sanitizeApps(updates.apps);
    if (apps.length > 0) out.apps = apps;
  }
  if ('enabled' in updates) {
    out.enabled = !!updates.enabled;
  }
  return out;
}

function setupIPC(mainWindowRef) {
  ipcMain.handle('get-theme', () => {
    const preference = store.getThemePreference();
    return { preference, effective: resolveTheme(preference) };
  });

  ipcMain.handle('set-theme', (_, preference) => {
    const next = (preference === 'light' || preference === 'dark' || preference === 'system') ? preference : 'system';
    store.updateSettings({ theme: next });
    broadcastToAllWindows('theme-changed', { preference: next, effective: resolveTheme(next) });
    return { success: true };
  });

  nativeTheme.on('updated', () => {
    const preference = store.getThemePreference();
    if (preference !== 'system') return;
    broadcastToAllWindows('theme-changed', { preference, effective: resolveTheme(preference) });
  });

  ipcMain.handle('get-profiles', () => store.getProfiles());
  ipcMain.handle('get-active-profile-id', () => store.getActiveProfileId());

  ipcMain.handle('set-active-profile', (_, id) => {
    store.setActiveProfileId(id);
    registerActiveProfile();
    return { success: true };
  });

  ipcMain.handle('add-profile', (_, { name, icon }) => {
    const profile = store.addProfile(name, icon);
    return profile;
  });

  ipcMain.handle('update-profile', (_, { id, updates }) => {
    store.updateProfile(id, updates);
    return { success: true };
  });

  ipcMain.handle('delete-profile', (_, id) => {
    store.deleteProfile(id);
    registerActiveProfile();
    return { success: true };
  });

  ipcMain.handle('get-shortcuts', (_, profileId) => store.getShortcuts(profileId));

  ipcMain.handle('add-shortcut', (_, { profileId, shortcut }) => {
    const clean = sanitizeShortcutInput(shortcut);
    if (!clean) {
      return { error: 'Invalid shortcut data' };
    }
    if (clean.keybinding && store.isKeybindingTaken(clean.keybinding)) {
      return { error: `Keybinding "${clean.keybinding}" is already in use` };
    }
    store.addShortcut(profileId, clean);
    registerActiveProfile();
    return { success: true };
  });

  ipcMain.handle('update-shortcut', (_, { profileId, shortcutId, updates }) => {
    const cleanUpdates = sanitizeShortcutUpdates(updates);
    if (cleanUpdates.keybinding && store.isKeybindingTaken(cleanUpdates.keybinding, shortcutId)) {
      return { error: `Keybinding "${cleanUpdates.keybinding}" is already in use` };
    }
    store.updateShortcut(profileId, shortcutId, cleanUpdates);
    registerActiveProfile();
    return { success: true };
  });

  ipcMain.handle('delete-shortcut', (_, { profileId, shortcutId }) => {
    store.deleteShortcut(profileId, shortcutId);
    registerActiveProfile();
    return { success: true };
  });

  ipcMain.handle('toggle-shortcut', (_, { profileId, shortcutId, enabled }) => {
    store.updateShortcut(profileId, shortcutId, { enabled });
    registerActiveProfile();
    return { success: true };
  });

  ipcMain.handle('get-settings', () => store.getSettings());

  ipcMain.handle('update-settings', (_, updates) => {
    store.updateSettings(updates);
    if ('startWithWindows' in updates) {
      app.setLoginItemSettings({ openAtLogin: updates.startWithWindows });
    }
    return { success: true };
  });

  ipcMain.handle('pick-exe', async () => {
    const win = mainWindowRef.get();
    const result = await dialog.showOpenDialog(win, {
      title: 'Select Application',
      filters: [{ name: 'Executables', extensions: ['exe'] }],
      properties: ['openFile']
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    return result.filePaths[0];
  });

  ipcMain.handle('open-external', (_, url) => {
    const allowed = ['https://github.com/CodebyAhad/shortflow'];
    if (allowed.includes(url)) shell.openExternal(url);
  });
}

module.exports = { setupIPC, resolveTheme };
