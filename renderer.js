const copy = {
  de: {
    welcome: 'Einmal einrichten, dann losfahren.',
    intro: 'Der CommAPI-Schlüssel von Train Sim World wird automatisch erkannt. Deine Zugangsdaten bleiben nur auf diesem Computer.',
    apiChecking: 'CommAPI wird geprüft …', apiFound: 'CommAPI-Schlüssel automatisch gefunden', apiMissing: 'CommAPI-Schlüssel nicht gefunden',
    discord: 'Discord Application ID',
    hint: 'Du benötigst nur deine Discord Application ID. Die TSW-CommAPI wird automatisch erkannt.', start: 'Rich Presence starten', stop: 'Stoppen', status: 'Status', ready: 'Bereit zur Einrichtung.',
    running: 'Rich Presence läuft.', stopped: 'Rich Presence wurde gestoppt.', missingApi: 'CommAPIKey.txt wurde nicht gefunden. Starte TSW 7 einmal und aktiviere die CommAPI.',
    missingFields: 'Bitte gib deine Discord Application ID ein.', saved: 'Einstellungen gespeichert.'
  },
  en: {
    welcome: 'Set it up once, then start driving.',
    intro: 'The Train Sim World CommAPI key is found automatically. Your credentials stay on this computer only.',
    apiChecking: 'Checking CommAPI …', apiFound: 'CommAPI key found automatically', apiMissing: 'CommAPI key not found',
    discord: 'Discord Application ID',
    hint: 'You only need your Discord Application ID. The TSW CommAPI is detected automatically.', start: 'Start Rich Presence', stop: 'Stop', status: 'Status', ready: 'Ready to set up.',
    running: 'Rich Presence is running.', stopped: 'Rich Presence stopped.', missingApi: 'CommAPIKey.txt was not found. Start TSW 7 once and enable the CommAPI.',
    missingFields: 'Please enter your Discord Application ID.', saved: 'Settings saved.'
  }
};

const fields = ['discordAppId'];
let commApiFound = false;
let currentLanguage = 'de';
let rpcRunning = false;
const $ = id => document.getElementById(id);

function t() { return copy[currentLanguage]; }
function setStatus(message, kind = '') {
  $('statusText').textContent = message;
  $('statusText').className = kind;
}
function render() {
  const text = t();
  document.documentElement.lang = currentLanguage;
  $('welcome').textContent = text.welcome; $('intro').textContent = text.intro;
  $('discordLabel').textContent = text.discord;
  $('hint').textContent = text.hint; $('startButton').textContent = text.start; $('stopButton').textContent = text.stop; $('statusTitle').textContent = text.status;
  $('apiTitle').textContent = commApiFound ? text.apiFound : text.apiMissing;
  $('apiCard').classList.toggle('missing', !commApiFound);
}
function settingsFromForm() {
  return Object.fromEntries([...fields, 'language'].map(id => [id, $(id).value]));
}

async function initialize() {
  const data = await window.tswRpc.getSettings();
  const settings = data.settings || {};
  currentLanguage = settings.language === 'en' ? 'en' : 'de';
  $('language').value = currentLanguage;
  fields.forEach(id => { $(id).value = settings[id] || ''; });
  commApiFound = data.commApi.found;
  $('apiPath').textContent = data.commApi.path;
  render();
  rpcRunning = data.running;
  setStatus(rpcRunning ? t().running : t().ready, rpcRunning ? 'success' : '');
}

$('language').addEventListener('change', async event => {
  currentLanguage = event.target.value;
  render();
  if (rpcRunning) {
    const result = await window.tswRpc.start(settingsFromForm());
    if (result.ok) setStatus(t().running, 'success');
    else setStatus(result.error === 'COMM_API_NOT_FOUND' ? t().missingApi : t().missingFields, 'error');
  } else {
    await window.tswRpc.saveSettings(settingsFromForm());
    setStatus(t().saved, 'success');
  }
});

$('settingsForm').addEventListener('submit', async event => {
  event.preventDefault();
  const result = await window.tswRpc.start(settingsFromForm());
  if (result.ok) { rpcRunning = true; setStatus(t().running, 'success'); }
  else if (result.error === 'COMM_API_NOT_FOUND') setStatus(t().missingApi, 'error');
  else setStatus(t().missingFields, 'error');
});

$('stopButton').addEventListener('click', async () => {
  await window.tswRpc.stop();
  rpcRunning = false;
  setStatus(t().stopped);
});

window.tswRpc.onStatus(status => {
  if (status.type === 'started') { rpcRunning = true; setStatus(t().running, 'success'); }
  if (status.type === 'stopped') { rpcRunning = false; setStatus(t().stopped); }
  if (status.type === 'error' && status.message) setStatus(status.message, 'error');
});

initialize();
