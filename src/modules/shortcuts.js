const { globalShortcut } = require('electron');
const store = require('./store');
const { launchGroup } = require('./launcher');

let onLaunchCallback = null;

function registerActiveProfile() {
  unregisterAll();
  const profile = store.getActiveProfile();
  if (!profile) return;

  for (const shortcut of profile.shortcuts) {
    if (!shortcut.enabled || !shortcut.keybinding) continue;
    registerShortcut(shortcut);
  }
}

function registerShortcut(shortcut) {
  const accelerator = shortcut.keybinding;
  try {
    const registered = globalShortcut.register(accelerator, async () => {
      const results = await launchGroup(shortcut.apps);
      if (onLaunchCallback) {
        onLaunchCallback({ shortcut, results });
      }
    });
    if (!registered) {
      console.warn(`Failed to register shortcut: ${accelerator}`);
    }
  } catch (err) {
    console.error(`Error registering ${accelerator}:`, err.message);
  }
}

function unregisterAll() {
  globalShortcut.unregisterAll();
}

function onLaunch(callback) {
  onLaunchCallback = callback;
}

module.exports = {
  registerActiveProfile,
  registerShortcut,
  unregisterAll,
  onLaunch
};
