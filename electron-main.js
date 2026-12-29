const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const { fork } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const os = require('os');

let mainWindow;
let rpcProcess;

// Keep settings separate for every extracted copy of the app. This prevents a
// release ZIP from reading credentials saved by another copy on the same PC.
const installationId = crypto.createHash('sha256').update(__dirname).digest('hex').slice(0, 16);
app.setPath('userData', path.join(app.getPath('appData'), 'TSW Discord Rich Presence', installationId));

function configPath() {
  return path.join(app.getPath('userData'), 'settings.json');
}

function loadSettings() {
  try {
    return JSON.parse(fs.readFileSync(configPath(), 'utf8'));
  } catch {
    return { language: 'de' };
  }
}

function saveSettings(settings) {
  fs.writeFileSync(configPath(), JSON.stringify(settings, null, 2), 'utf8');
}

function commApiCandidates() {
  const gameFolders = ['TrainSimWorld7WGDK', 'TrainSimWorld7'];
  const documentsFolders = [...new Set([
    app.getPath('documents'),
    path.join(os.homedir(), 'Documents'),
    path.join(os.homedir(), 'OneDrive', 'Documents')
  ])];
  return documentsFolders.flatMap(documentsPath => gameFolders.map(gameFolder =>
    path.join(documentsPath, 'My Games', gameFolder, 'Saved', 'Config', 'CommAPIKey.txt')
  ));
}

function findCommApiKey() {
  for (const filePath of commApiCandidates()) {
    try {
      const key = fs.readFileSync(filePath, 'utf8').trim();
      if (key) return { found: true, key, path: filePath };
    } catch {
      // The file does not exist in this possible Documents location.
    }
  }
  return { found: false, key: '', path: commApiCandidates()[0] };
}

function sendStatus(status) {
  mainWindow?.webContents.send('rpc-status', status);
}

function stopRpc() {
  if (rpcProcess) {
    rpcProcess.kill();
    rpcProcess = undefined;
  }
}

function startRpc(settings) {
  const commApi = findCommApiKey();
  if (!commApi.found) {
    throw new Error('COMM_API_NOT_FOUND');
  }
  if (!settings.discordAppId) {
    throw new Error('MISSING_FIELDS');
  }

  stopRpc();
  const child = fork(path.join(__dirname, 'index.js'), [], {
    env: {
      ...process.env,
      DISCORD_APP_ID: settings.discordAppId.trim(),
      TSW_API_KEY: commApi.key,
      LANG: settings.language === 'en' ? 'en' : 'de'
    },
    silent: true
  });

  rpcProcess = child;
  child.stdout?.on('data', data => sendStatus({ type: 'log', message: data.toString().trim() }));
  child.stderr?.on('data', data => sendStatus({ type: 'error', message: data.toString().trim() }));
  child.on('exit', code => {
    if (rpcProcess === child) {
      sendStatus({ type: 'stopped', message: `RPC process stopped (${code ?? 'unknown'}).` });
      rpcProcess = undefined;
    }
  });
  sendStatus({ type: 'started', commApiPath: commApi.path });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 720,
    height: 720,
    minWidth: 620,
    minHeight: 650,
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  mainWindow.loadFile('index.html');
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

ipcMain.handle('get-settings', () => {
  const settings = loadSettings();
  const commApi = findCommApiKey();
  return { settings, commApi: { found: commApi.found, path: commApi.path }, running: Boolean(rpcProcess) };
});

ipcMain.handle('save-settings', (_event, rawSettings) => {
  const settings = {
    discordAppId: String(rawSettings.discordAppId || '').trim(),
    language: rawSettings.language === 'en' ? 'en' : 'de'
  };
  saveSettings(settings);
  return { ok: true };
});

ipcMain.handle('start-rpc', (_event, rawSettings) => {
  const settings = {
    discordAppId: String(rawSettings.discordAppId || '').trim(),
    language: rawSettings.language === 'en' ? 'en' : 'de'
  };
  saveSettings(settings);
  try {
    startRpc(settings);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error.message };
  }
});

ipcMain.handle('stop-rpc', () => { stopRpc(); return { ok: true }; });
ipcMain.handle('choose-comm-api', async () => {
  const result = await dialog.showOpenDialog(mainWindow, { properties: ['openFile'], filters: [{ name: 'CommAPI key', extensions: ['txt'] }] });
  return result.canceled ? null : result.filePaths[0];
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('before-quit', stopRpc);
