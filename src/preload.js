const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getTheme: () => ipcRenderer.invoke('get-theme'),
  setTheme: (preference) => ipcRenderer.invoke('set-theme', preference),

  getProfiles: () => ipcRenderer.invoke('get-profiles'),
  getActiveProfileId: () => ipcRenderer.invoke('get-active-profile-id'),
  setActiveProfile: (id) => ipcRenderer.invoke('set-active-profile', id),
  addProfile: (name, icon) => ipcRenderer.invoke('add-profile', { name, icon }),
  updateProfile: (id, updates) => ipcRenderer.invoke('update-profile', { id, updates }),
  deleteProfile: (id) => ipcRenderer.invoke('delete-profile', id),

  getShortcuts: (profileId) => ipcRenderer.invoke('get-shortcuts', profileId),
  addShortcut: (profileId, shortcut) => ipcRenderer.invoke('add-shortcut', { profileId, shortcut }),
  updateShortcut: (profileId, shortcutId, updates) => ipcRenderer.invoke('update-shortcut', { profileId, shortcutId, updates }),
  deleteShortcut: (profileId, shortcutId) => ipcRenderer.invoke('delete-shortcut', { profileId, shortcutId }),
  toggleShortcut: (profileId, shortcutId, enabled) => ipcRenderer.invoke('toggle-shortcut', { profileId, shortcutId, enabled }),

  getSettings: () => ipcRenderer.invoke('get-settings'),
  updateSettings: (updates) => ipcRenderer.invoke('update-settings', updates),

  pickExe: () => ipcRenderer.invoke('pick-exe'),

  on: (channel, callback) => {
    const allowed = ['shortcut-fired', 'profile-changed', 'refresh', 'theme-changed'];
    if (allowed.includes(channel)) {
      ipcRenderer.on(channel, (_, data) => callback(data));
    }
  },

  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize'),
  close: () => ipcRenderer.send('window-close'),
  openSettings: () => ipcRenderer.send('open-settings'),

  openExternal: (url) => ipcRenderer.invoke('open-external', url)
});
