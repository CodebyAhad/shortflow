const Store = require('electron-store');

function uuid() {
  return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
}

const schema = {
  activeProfileId: { type: 'string', default: '' },
  settings: {
    type: 'object',
    default: {
      startWithWindows: false,
      showNotifications: true,
      notificationDuration: 3000,
      theme: 'system'
    }
  },
  profiles: {
    type: 'array',
    default: []
  }
};

const store = new Store({ schema });

function getProfiles() {
  return store.get('profiles') || [];
}

function getActiveProfileId() {
  return store.get('activeProfileId');
}

function setActiveProfileId(id) {
  store.set('activeProfileId', id);
}

function getActiveProfile() {
  const id = getActiveProfileId();
  return getProfiles().find(p => p.id === id) || null;
}

function addProfile(name, icon = '📁') {
  const profiles = getProfiles();
  const newProfile = { id: uuid(), name, icon, shortcuts: [] };
  store.set('profiles', [...profiles, newProfile]);
  if (!getActiveProfileId()) {
    store.set('activeProfileId', newProfile.id);
  }
  return newProfile;
}

function updateProfile(id, updates) {
  const profiles = getProfiles().map(p =>
    p.id === id ? { ...p, ...updates } : p
  );
  store.set('profiles', profiles);
}

function deleteProfile(id) {
  const profiles = getProfiles().filter(p => p.id !== id);
  store.set('profiles', profiles);
  if (getActiveProfileId() === id) {
    store.set('activeProfileId', profiles.length > 0 ? profiles[0].id : '');
  }
}

function getShortcuts(profileId) {
  const profile = getProfiles().find(p => p.id === profileId);
  return profile ? profile.shortcuts : [];
}

function addShortcut(profileId, shortcut) {
  const profiles = getProfiles().map(p => {
    if (p.id !== profileId) return p;
    const newShortcut = {
      id: uuid(),
      name: shortcut.name || 'Unnamed',
      keybinding: shortcut.keybinding || '',
      enabled: true,
      apps: shortcut.apps || []
    };
    return { ...p, shortcuts: [...p.shortcuts, newShortcut] };
  });
  store.set('profiles', profiles);
}

function updateShortcut(profileId, shortcutId, updates) {
  const profiles = getProfiles().map(p => {
    if (p.id !== profileId) return p;
    const shortcuts = p.shortcuts.map(s =>
      s.id === shortcutId ? { ...s, ...updates } : s
    );
    return { ...p, shortcuts };
  });
  store.set('profiles', profiles);
}

function deleteShortcut(profileId, shortcutId) {
  const profiles = getProfiles().map(p => {
    if (p.id !== profileId) return p;
    return { ...p, shortcuts: p.shortcuts.filter(s => s.id !== shortcutId) };
  });
  store.set('profiles', profiles);
}

function getSettings() {
  return store.get('settings');
}

function updateSettings(updates) {
  const current = getSettings();
  store.set('settings', { ...current, ...updates });
}

function getThemePreference() {
  const settings = getSettings() || {};
  const theme = settings.theme;
  if (theme === 'light' || theme === 'dark' || theme === 'system') return theme;
  return 'system';
}

function isKeybindingTaken(keybinding, excludeShortcutId = null) {
  const profiles = getProfiles();
  for (const profile of profiles) {
    for (const shortcut of profile.shortcuts) {
      if (shortcut.id === excludeShortcutId) continue;
      if (shortcut.keybinding === keybinding && shortcut.enabled) return true;
    }
  }
  return false;
}

module.exports = {
  getProfiles,
  getActiveProfileId,
  setActiveProfileId,
  getActiveProfile,
  addProfile,
  updateProfile,
  deleteProfile,
  getShortcuts,
  addShortcut,
  updateShortcut,
  deleteShortcut,
  getSettings,
  updateSettings,
  getThemePreference,
  isKeybindingTaken
};
