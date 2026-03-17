let profiles = [];
let activeProfileId = null;
let editingShortcut = null;
let recordingKeys = false;
let currentKeybinding = '';
let pendingApps = [];

async function init() {
  const theme = await window.api.getTheme();
  applyTheme(theme.effective);
  profiles = await window.api.getProfiles();
  activeProfileId = await window.api.getActiveProfileId();
  renderProfiles();
  renderShortcuts();
}

window.api.on('profile-changed', () => init());
window.api.on('refresh', () => init());
window.api.on('theme-changed', ({ effective }) => applyTheme(effective));
window.api.on('shortcut-fired', ({ shortcutId }) => {
  const card = document.querySelector(`[data-id="${shortcutId}"]`);
  if (card) {
    card.style.borderColor = 'var(--success)';
    setTimeout(() => card.style.borderColor = '', 1000);
  }
});

function applyTheme(effective) {
  const body = document.body;
  body.classList.toggle('theme-dark', effective === 'dark');
  body.classList.toggle('theme-light', effective === 'light');
}

function renderProfiles() {
  const list = document.getElementById('profile-list');
  list.innerHTML = '';
  profiles.forEach(p => {
    const item = document.createElement('div');
    item.className = 'profile-item' + (p.id === activeProfileId ? ' active' : '');

    const emojiSpan = document.createElement('span');
    emojiSpan.className = 'profile-emoji';
    emojiSpan.textContent = p.icon;

    const labelSpan = document.createElement('span');
    labelSpan.className = 'profile-label';
    labelSpan.textContent = p.name;

    const delBtn = document.createElement('button');
    delBtn.className = 'profile-del';
    delBtn.title = 'Delete profile';
    delBtn.textContent = '✕';

    item.appendChild(emojiSpan);
    item.appendChild(labelSpan);
    item.appendChild(delBtn);
    item.addEventListener('click', () => switchProfile(p.id));
    item.querySelector('.profile-del').addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!confirm(`Delete profile "${p.name}"?`)) return;
      const res = await window.api.deleteProfile(p.id);
      if (res.error) return showToast(res.error, 'error');
      await init();
    });
    list.appendChild(item);
  });
}

async function switchProfile(id) {
  activeProfileId = id;
  await window.api.setActiveProfile(id);
  profiles = await window.api.getProfiles();
  renderProfiles();
  renderShortcuts();
}

async function renderShortcuts() {
  const profile = profiles.find(p => p.id === activeProfileId);
  const nameEl = document.getElementById('active-profile-name');
  const countEl = document.getElementById('shortcut-count');
  const grid = document.getElementById('shortcut-grid');
  const empty = document.getElementById('empty-state');
  const noProfiles = document.getElementById('no-profiles');
  const addShortcutBtn = document.getElementById('btn-add-shortcut');

  if (!profile) {
    nameEl.textContent = 'Profiles';
    countEl.textContent = 'Get started';
    grid.classList.add('hidden');
    empty.classList.add('hidden');
    noProfiles.classList.remove('hidden');
    addShortcutBtn.disabled = true;
    addShortcutBtn.style.opacity = '0.55';
    addShortcutBtn.style.cursor = 'not-allowed';
    return;
  }

  noProfiles.classList.add('hidden');
  addShortcutBtn.disabled = false;
  addShortcutBtn.style.opacity = '';
  addShortcutBtn.style.cursor = '';

  nameEl.textContent = `${profile.icon} ${profile.name}`;
  const shortcuts = profile.shortcuts || [];
  countEl.textContent = `${shortcuts.length} shortcut${shortcuts.length !== 1 ? 's' : ''}`;

  grid.innerHTML = '';
  if (shortcuts.length === 0) {
    grid.classList.add('hidden');
    empty.classList.remove('hidden');
  } else {
    grid.classList.remove('hidden');
    empty.classList.add('hidden');
    shortcuts.forEach(sc => grid.appendChild(createShortcutCard(sc)));
  }
}

function createShortcutCard(sc) {
  const card = document.createElement('div');
  card.className = 'shortcut-card' + (sc.enabled ? '' : ' disabled');
  card.dataset.id = sc.id;

  const top = document.createElement('div');
  top.className = 'card-top';

  const nameSpan = document.createElement('span');
  nameSpan.className = 'card-name';
  nameSpan.textContent = sc.name;

  const toggleLabel = document.createElement('label');
  toggleLabel.className = 'card-toggle';
  toggleLabel.title = sc.enabled ? 'Disable shortcut' : 'Enable shortcut';

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = !!sc.enabled;

  const toggleTrack = document.createElement('span');
  toggleTrack.className = 'toggle-track';

  toggleLabel.appendChild(checkbox);
  toggleLabel.appendChild(toggleTrack);

  top.appendChild(nameSpan);
  top.appendChild(toggleLabel);

  const keybindingDiv = document.createElement('div');
  keybindingDiv.className = 'card-keybinding';
  renderKeybindingInto(keybindingDiv, sc.keybinding);

  const appsDiv = document.createElement('div');
  appsDiv.className = 'card-apps';
  if (!sc.apps || sc.apps.length === 0) {
    const emptySpan = document.createElement('span');
    emptySpan.style.color = 'var(--text3)';
    emptySpan.style.fontSize = '12px';
    emptySpan.textContent = 'No apps configured';
    appsDiv.appendChild(emptySpan);
  } else {
    sc.apps.forEach(a => {
      const appDiv = document.createElement('div');
      appDiv.className = 'card-app';
      appDiv.textContent = a.appName || basename(a.appPath);
      appsDiv.appendChild(appDiv);
    });
  }

  const actionsDiv = document.createElement('div');
  actionsDiv.className = 'card-actions';

  const editBtn = document.createElement('button');
  editBtn.className = 'btn-ghost';
  editBtn.style.fontSize = '12px';
  editBtn.style.padding = '5px 10px';
  editBtn.dataset.action = 'edit';
  editBtn.textContent = 'Edit';

  const deleteBtn = document.createElement('button');
  deleteBtn.className = 'btn-danger';
  deleteBtn.style.fontSize = '12px';
  deleteBtn.style.padding = '5px 10px';
  deleteBtn.dataset.action = 'delete';
  deleteBtn.textContent = 'Delete';

  actionsDiv.appendChild(editBtn);
  actionsDiv.appendChild(deleteBtn);

  card.appendChild(top);
  card.appendChild(keybindingDiv);
  card.appendChild(appsDiv);
  card.appendChild(actionsDiv);

  checkbox.addEventListener('change', async (e) => {
    e.stopPropagation();
    await window.api.toggleShortcut(activeProfileId, sc.id, e.target.checked);
    profiles = await window.api.getProfiles();
    renderShortcuts();
  });

  editBtn.addEventListener('click', () => openModal(sc));
  deleteBtn.addEventListener('click', async () => {
    if (!confirm(`Delete shortcut "${sc.name}"?`)) return;
    await window.api.deleteShortcut(activeProfileId, sc.id);
    profiles = await window.api.getProfiles();
    renderShortcuts();
    showToast('Shortcut deleted');
  });

  return card;
}

function formatKeybinding(binding) {
  if (!binding) return null;
  return binding.split('+');
}

function renderKeybindingInto(container, binding) {
  while (container.firstChild) container.removeChild(container.firstChild);
  const parts = formatKeybinding(binding);
  if (!parts || parts.length === 0) {
    const span = document.createElement('span');
    span.style.color = 'var(--text3)';
    span.style.fontSize = '12px';
    span.textContent = 'No keybinding';
    container.appendChild(span);
    return;
  }
  parts.forEach((k, i) => {
    const keySpan = document.createElement('span');
    keySpan.className = 'key-badge';
    keySpan.textContent = k;
    container.appendChild(keySpan);
    if (i < parts.length - 1) {
      const plusSpan = document.createElement('span');
      plusSpan.className = 'key-plus';
      plusSpan.textContent = '+';
      container.appendChild(plusSpan);
    }
  });
}

function openModal(shortcut = null) {
  stopRecording();
  editingShortcut = shortcut;
  currentKeybinding = shortcut ? shortcut.keybinding : '';
  pendingApps = shortcut ? JSON.parse(JSON.stringify(shortcut.apps || [])) : [];

  document.getElementById('modal-title').textContent = shortcut ? 'Edit Shortcut' : 'New Shortcut';
  document.getElementById('sc-name').value = shortcut ? shortcut.name : '';
  updateKeyDisplay();
  renderAppList();
  document.getElementById('key-conflict').classList.add('hidden');
  document.getElementById('modal-overlay').classList.remove('hidden');
  setTimeout(() => document.getElementById('sc-name').focus(), 50);
}

function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
  stopRecording();
  editingShortcut = null;
}

async function saveShortcut() {
  const name = document.getElementById('sc-name').value.trim();
  if (!name) { showToast('Please enter a name', 'error'); return; }
  if (!currentKeybinding) { showToast('Please set a keybinding', 'error'); return; }
  if (pendingApps.length === 0) { showToast('Add at least one app', 'error'); return; }

  const shortcutData = { name, keybinding: currentKeybinding, apps: pendingApps };
  let res;

  if (editingShortcut) {
    res = await window.api.updateShortcut(activeProfileId, editingShortcut.id, shortcutData);
  } else {
    res = await window.api.addShortcut(activeProfileId, shortcutData);
  }

  if (res && res.error) {
    document.getElementById('key-conflict').textContent = res.error;
    document.getElementById('key-conflict').classList.remove('hidden');
    return;
  }

  closeModal();
  profiles = await window.api.getProfiles();
  renderShortcuts();
  showToast(editingShortcut ? 'Shortcut updated ✓' : 'Shortcut created ✓', 'success');
}

function startRecording() {
  recordingKeys = true;
  const el = document.getElementById('key-display');
  el.classList.add('recording');
  el.textContent = 'Press keys...';
  el.focus();
}

function stopRecording() {
  recordingKeys = false;
  const el = document.getElementById('key-display');
  el.classList.remove('recording');
  el.blur();
  updateKeyDisplay();
}

function updateKeyDisplay() {
  const el = document.getElementById('key-display');
  if (currentKeybinding) {
    el.textContent = currentKeybinding;
    el.classList.remove('placeholder');
  } else {
    el.textContent = 'Click to record...';
    el.classList.add('placeholder');
  }
}

document.getElementById('key-display').addEventListener('click', () => {
  if (recordingKeys) { stopRecording(); } else { startRecording(); }
});

document.getElementById('key-display').addEventListener('blur', () => {
  if (recordingKeys) stopRecording();
});

document.getElementById('key-display').addEventListener('keydown', (e) => {
  if (!recordingKeys) return;
  e.preventDefault();
  e.stopPropagation();

  const parts = [];
  if (e.ctrlKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  if (e.metaKey) parts.push('Super');

  const ignore = ['Control','Alt','Shift','Meta','Tab'];
  if (!ignore.includes(e.key)) {
    let key = e.key;
    if (key === ' ') key = 'Space';
    else if (key.length === 1) key = key.toUpperCase();
    parts.push(key);
  }

  if (parts.length > 0 && !ignore.includes(e.key)) {
    currentKeybinding = parts.join('+');
    stopRecording();
    document.getElementById('key-conflict').classList.add('hidden');
  }
});

document.getElementById('key-clear').addEventListener('click', () => {
  currentKeybinding = '';
  stopRecording();
  updateKeyDisplay();
});

function renderAppList() {
  const list = document.getElementById('app-list');
  list.innerHTML = '';
  pendingApps.forEach((app, i) => {
    const entry = document.createElement('div');
    entry.className = 'app-entry';
    entry.innerHTML = `
      <span class="app-entry-name" title="${escHtml(app.appPath)}">${escHtml(app.appName || basename(app.appPath))}</span>
      <div class="app-entry-delay">
        <input type="number" min="0" max="30000" step="500" value="${app.delayMs || 0}" title="Delay before launch (ms)" />
        <span>ms delay</span>
      </div>
      <button class="app-entry-remove" data-idx="${i}">✕</button>
    `;
    entry.querySelector('input').addEventListener('change', (e) => {
      pendingApps[i].delayMs = parseInt(e.target.value) || 0;
    });
    entry.querySelector('.app-entry-remove').addEventListener('click', () => {
      pendingApps.splice(i, 1);
      renderAppList();
    });
    list.appendChild(entry);
  });
}

document.getElementById('btn-add-app').addEventListener('click', async () => {
  const filePath = await window.api.pickExe();
  if (!filePath) return;
  pendingApps.push({ appPath: filePath, appName: basename(filePath).replace('.exe', ''), delayMs: 0 });
  renderAppList();
});

document.getElementById('btn-add-profile').addEventListener('click', () => {
  document.getElementById('profile-name').value = '';
  document.getElementById('profile-icon').value = '📁';
  document.getElementById('profile-modal-overlay').classList.remove('hidden');
  setTimeout(() => document.getElementById('profile-name').focus(), 50);
});

document.getElementById('profile-modal-close').addEventListener('click', () => {
  document.getElementById('profile-modal-overlay').classList.add('hidden');
});
document.getElementById('profile-cancel').addEventListener('click', () => {
  document.getElementById('profile-modal-overlay').classList.add('hidden');
});

document.getElementById('profile-save').addEventListener('click', async () => {
  const name = document.getElementById('profile-name').value.trim();
  const icon = document.getElementById('profile-icon').value.trim() || '📁';
  if (!name) { showToast('Enter a profile name', 'error'); return; }
  await window.api.addProfile(name, icon);
  document.getElementById('profile-modal-overlay').classList.add('hidden');
  profiles = await window.api.getProfiles();
  renderProfiles();
  showToast(`Profile "${name}" created ✓`, 'success');
});

document.getElementById('btn-add-shortcut').addEventListener('click', () => openModal());
document.getElementById('btn-empty-add').addEventListener('click', () => openModal());
document.getElementById('btn-empty-add-profile').addEventListener('click', () => {
  document.getElementById('btn-add-profile').click();
});
document.getElementById('modal-close').addEventListener('click', closeModal);
document.getElementById('modal-cancel').addEventListener('click', closeModal);
document.getElementById('modal-save').addEventListener('click', saveShortcut);
document.getElementById('modal-overlay').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) closeModal();
});
document.getElementById('profile-modal-overlay').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) document.getElementById('profile-modal-overlay').classList.add('hidden');
});

document.getElementById('btn-min').addEventListener('click', () => window.api.minimize());
document.getElementById('btn-max').addEventListener('click', () => window.api.maximize());
document.getElementById('btn-close').addEventListener('click', () => window.api.close());
document.getElementById('btn-settings').addEventListener('click', () => window.api.openSettings());

let toastTimer;
function showToast(msg, type = '') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast' + (type ? ' ' + type : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.className = 'toast hidden', 2500);
}

function basename(p) {
  if (!p) return '';
  return p.split(/[\\/]/).pop();
}
function escHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

init();
