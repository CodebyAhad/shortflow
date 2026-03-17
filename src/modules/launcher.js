const { spawn } = require('child_process');

function launchApp(appPath) {
  return new Promise((resolve, reject) => {
    try {
      const proc = spawn(appPath, [], {
        detached: true,
        stdio: 'ignore',
        shell: false,
        windowsHide: false
      });
      proc.unref();
      resolve({ success: true, appPath });
    } catch (err) {
      reject({ success: false, appPath, error: err.message });
    }
  });
}

async function launchGroup(apps) {
  const results = [];
  for (const app of apps) {
    if (app.delayMs && app.delayMs > 0) {
      await delay(app.delayMs);
    }
    try {
      const result = await launchApp(app.appPath);
      results.push({ ...result, appName: app.appName });
    } catch (err) {
      results.push({ ...err, appName: app.appName });
    }
  }
  return results;
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = { launchApp, launchGroup };
