async function init() {
  const settings = await window.api.getSettings();
  document.getElementById('startWithWindows').checked = settings.startWithWindows;
  document.getElementById('showNotifications').checked = settings.showNotifications;

  const theme = await window.api.getTheme();
  applyTheme(theme.effective);
  const themeSelect = document.getElementById('themeSelect');
  themeSelect.value = theme.preference || 'system';
}

document.getElementById('btn-save').addEventListener('click', async () => {
  const updates = {
    startWithWindows: document.getElementById('startWithWindows').checked,
    showNotifications: document.getElementById('showNotifications').checked,
    theme: document.getElementById('themeSelect').value
  };
  await window.api.updateSettings(updates);
  await window.api.setTheme(updates.theme);
  showToast('Settings saved ✓', 'success');
});

document.getElementById('github-link').addEventListener('click', (e) => {
  e.preventDefault();
  window.api.openExternal('https://github.com/CodebyAhad/shortflow');
});

document.getElementById('btn-cancel').addEventListener('click', () => window.api.close());
document.getElementById('btn-close').addEventListener('click', () => window.api.close());

let toastTimer;
function showToast(msg, type = '') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast' + (type ? ' ' + type : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.className = 'toast hidden', 2500);
}

function applyTheme(effective) {
  const body = document.body;
  body.classList.toggle('theme-dark', effective === 'dark');
  body.classList.toggle('theme-light', effective === 'light');
}

window.api.on('theme-changed', ({ effective }) => applyTheme(effective));

document.getElementById('themeSelect').addEventListener('change', (e) => {
  applyTheme(e.target.value === 'system'
    ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : e.target.value);
});

init();
