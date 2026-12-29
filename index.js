require('dotenv').config({ quiet: true });
const RPC = require('discord-rpc');
const fetch = require('node-fetch');
const fs = require('fs-extra');

// Environment variables configuration
const DISCORD_APP_ID = process.env.DISCORD_APP_ID;
const TSW_REST_URL = process.env.TSW_REST_URL || 'http://localhost:31270';
const TSW_API_KEY = process.env.TSW_API_KEY || '';
const POLL_INTERVAL = parseInt(process.env.POLL_INTERVAL || '15000', 10);
const SERVICES_FILE = process.env.SERVICES_FILE || 'services.json';
const EMOJI_ENABLED = process.env.EMOJI_ENABLED === 'true';
const DETAILS_FORMAT = process.env.DETAILS_FORMAT || '{loco} | {route}';
const LANG = 'en';
const LARGE_IMAGE_KEY = process.env.DISCORD_LARGE_IMAGE_KEY || 'tsw7_logo';
const TEXT = LANG === 'de'
  ? { menu: 'Im Menü', enRoute: 'Unterwegs', locationPrefix: 'in', platform: 'Gleis' }
  : { menu: 'In Menu', enRoute: 'En Route', locationPrefix: 'at', platform: 'Platform' };
const MENU_LOCATION = '__MENU__';

// Discord Rich Presence Buttons
const PRESENCE_BUTTONS = [
  {
    label: 'TSW7 Wiki',
    url: 'https://trainsimworld.fandom.com/wiki/Train_Sim_World_7'
  },
  {
    label: 'Get Rich Presence for TSW7 here',
    url: 'https://github.com/LucBre-2009/TSW7-Rich-Presence'
  }
];

function formatLocation(stationName) {
  const localizedStationName = LANG === 'en'
    ? stationName
      .replace(/\bBahnsteig\b/gi, 'Platform')
      .replace(/\bGleis\b/gi, 'Track')
    : stationName;
  return `${TEXT.locationPrefix} ${localizedStationName}`;
}

if (!DISCORD_APP_ID) {
  console.error('ERROR: DISCORD_APP_ID missing in .env');
  process.exit(1);
}

RPC.register(DISCORD_APP_ID);
const rpc = new RPC.Client({ transport: 'ipc' });

let startTime = null;
let lastPresenceHash = null;
let previousInMenu = null;
let sessionStartTime = null;
let hasSeenGame = false;
let gameNotRunningSince = null;
let locoMap = {};

async function loadLocoMap() {
  try {
    locoMap = await fs.readJson('locos.json');
  } catch (err) {
    locoMap = {
      'RVM_CRG_DB_BR101_C': 'BR 101',
      'RVM_FTF_DB_BR146_-2_C': 'BR 146',
      'RVM_VBRG_OBB_4024_T1_C': 'ÖBB 4024',
      'RVM_ICE3_DB_BR403_C': 'ICE 3 (BR 403)',
      'RVM_ICE4_DB_BR412_C': 'ICE 4 (BR 412)'
    };
    await fs.writeJson('locos.json', locoMap, { spaces: 2 });
  }
}

async function fetchWithRetry(url, options, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      return await fetch(url, options);
    } catch (err) {
      if (i === retries - 1) throw err;
      await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
    }
  }
}

async function isTSWRunning() {
  try {
    const headers = TSW_API_KEY ? { 'DTGCommKey': TSW_API_KEY } : {};
    const res = await fetchWithRetry(`${TSW_REST_URL}/info`, { headers }, 1);
    if (!res.ok) return false;
    const data = await res.json();
    const gameName = data?.Meta?.GameName || data?.GameName || '';
    return /Train Sim World/i.test(gameName);
  } catch {
    return false;
  }
}

async function getLocationData(lat, lon) {
  try {
    if (!lat || !lon || isNaN(lat) || isNaN(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      console.log('Invalid coordinates – skip Geo');
      return null;
    }
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&addressdetails=1&accept-language=en`;
    const res = await fetchWithRetry(url, {
      headers: { 'User-Agent': 'TSW7-Discord-RPC/1.0' }
    });
    return await res.json();
  } catch (err) {
    console.error('Geocoding Error:', err.message);
    return null;
  }
}

function parseToStationName(geoData) {
  if (!geoData || !geoData.display_name) return null;

  if (geoData.address?.railway === 'station' && geoData.address.name) {
    return geoData.address.name;
  }
  if (geoData.address?.railway === 'platform' && geoData.address.name) {
    return geoData.address.name.replace(/ Platform .*?$/i, '').trim();
  }

  const parts = geoData.display_name.split(', ');
  let stationPart = parts.find(part => /hbf|bahnhof|station/i.test(part));
  if (stationPart) {
    stationPart = stationPart.replace(/ Platform \d+$/i, '').trim();
    if (stationPart) return stationPart;
  }

  let candidate = parts[1] || parts[0] || geoData.display_name;
  if (candidate.match(/St\.|Street|Road|Way|Place|Avenue/i) || /^\d+$/.test(candidate) || candidate.length < 3) {
    candidate = parts[2] || parts[1] || parts[0] || 'En Route';
  }
  if (candidate.toLowerCase().includes('hbf') || candidate.toLowerCase().includes('bahnhof') || candidate.toLowerCase().includes('station')) {
    return candidate.replace(/ Platform \d+$/i, '').trim();
  }
  return candidate;
}

async function logService(route, loco, duration) {
  try {
    let services = [];
    if (await fs.pathExists(SERVICES_FILE)) {
      services = await fs.readJson(SERVICES_FILE);
    }
    const datum = new Date().toLocaleString('de-DE', { timeZone: 'Europe/Berlin' });
    services.unshift({ service: route || 'Unknown', zug: loco || 'Unknown', dauer: duration, datum });
    if (services.length > 100) services = services.slice(0, 100);
    await fs.writeJson(SERVICES_FILE, services, { spaces: 2 });
    console.log(`Auto-Log: ${route || 'Unknown'} with ${loco || 'Unknown'} (${duration})`);
  } catch (err) {
    console.error('Logging Error:', err.message);
  }
}

async function readTSW7Data() {
  try {
    const headers = TSW_API_KEY ? { 'DTGCommKey': TSW_API_KEY } : {};
    const baseUrl = `${TSW_REST_URL}/get`;

    const [playerRes, trackRes, formationRes, actorRes, speedRes] = await Promise.all([
      fetchWithRetry(`${baseUrl}/DriverAid.PlayerInfo`, { headers }).catch(() => ({ ok: false })),
      fetchWithRetry(`${baseUrl}/DriverAid.TrackData`, { headers }).catch(() => ({ ok: false })),
      fetchWithRetry(`${baseUrl}/CurrentFormation/0.ObjectClass`, { headers }).catch(() => ({ ok: false })),
      fetchWithRetry(`${baseUrl}/CurrentDrivableActor`, { headers }).catch(() => ({ ok: false })),
      fetchWithRetry(`${baseUrl}/CurrentDrivableActor.Function.HUD_GetSpeed`, { headers }).catch(() => ({ ok: false }))
    ]);

    const playerData = playerRes.ok ? await playerRes.json().catch(() => null) : null;
    const trackData = trackRes.ok ? await trackRes.json().catch(() => null) : null;
    const formationData = formationRes.ok ? await formationRes.json().catch(() => null) : null;
    const actorData = actorRes.ok ? await actorRes.json().catch(() => null) : null;
    const speedData = speedRes.ok ? await speedRes.json().catch(() => null) : null;

    console.log('PlayerInfo:', JSON.stringify(playerData?.Values || {}, null, 2));
    console.log('TrackData:', JSON.stringify(trackData?.Values || {}, null, 2));
    console.log('Formation (Loco):', JSON.stringify(formationData?.Values || {}, null, 2));
    console.log('Actor (Service):', JSON.stringify(actorData?.Values || {}, null, 2));

    let loco = null, route = null, location = null;

    const actorLocoCode = actorData?.Values?.ObjectClass;
    const formationLocoCode = formationData?.Values?.ObjectClass;
    const locoCodeValue = actorLocoCode || formationLocoCode;

    if (locoCodeValue) {
      const locoCode = locoCodeValue;
      const match = locoCode.match(/(OBB|DB|SBB|Class|ICE|BR|S)_?(\d+)/i);

      if (match) {
        let prefix = match[1].toUpperCase();
        const number = match[2];

        if (prefix === 'DB') prefix = 'BR';
        if (prefix === 'CLASS') loco = `Class ${number}`;
        else loco = `${prefix} ${number}`;

        console.log(`Loco parsed: ${loco} from ${locoCode}`);
      } else {
        const mappedLoco = locoMap[locoCode];
        if (mappedLoco) loco = mappedLoco;
        else loco = locoCode.replace(/_/g, ' ').split(' ').slice(-2).join(' ');
        console.log(`Loco (Fallback) parsed: ${loco} from ${locoCode}`);
      }
    } else if (playerData?.Values) {
      const vals = playerData.Values;
      loco = vals.currentDrivableActor?.displayName ||
             vals.vehicle?.displayName ||
             vals.actorName ||
             vals.locoType ||
             null;
    }

    const serviceVals = playerData?.Values || actorData?.Values || {};
    let fullServiceName = serviceVals.currentServiceName || serviceVals.serviceName || serviceVals.journeyName || serviceVals.routeName || null;

    if (fullServiceName) {
      fullServiceName = fullServiceName.replace(/\(.*?\)/g, '').replace(/-\d+$/, '').trim();
      const serviceMatch = fullServiceName.match(/\b(ICE|IC|EC|RB|RE|RJX|REX|FLX|R|S)\s*[- ]?\s*(\d+)/i);

      if (serviceMatch) {
        route = `${serviceMatch[1].toUpperCase()} ${serviceMatch[2]}`;
      } else {
        const iceMatch = fullServiceName.match(/(ICE\s+\d+)/i);
        const brMatch = fullServiceName.match(/(BR\s+\d+)/i);
        const sMatch = fullServiceName.match(/(S\d+)/i);

        if (iceMatch) route = iceMatch[1];
        else if (brMatch) route = brMatch[1];
        else if (sMatch) route = sMatch[1];
        else route = fullServiceName.split(' ').slice(0, 2).join(' ');
      }

      console.log(`Service parsed: ${route} from "${fullServiceName}"`);
    }

    if (!route && trackData?.Values) {
      const vals = trackData.Values;
      let trackService = vals.routeName || vals.trackName || null;

      if (trackService) {
        trackService = trackService.replace(/\(.*?\)/g, '').replace(/-\d+$/, '').trim();
        const serviceMatch = trackService.match(/\b(ICE|IC|EC|RB|RE|RJX|REX|FLX|R|S)\s*[- ]?\s*(\d+)/i);

        if (serviceMatch) route = `${serviceMatch[1].toUpperCase()} ${serviceMatch[2]}`;
        else {
          const iceMatch = trackService.match(/(ICE\s+\d+)/i);
          const brMatch = trackService.match(/(BR\s+\d+)/i);
          const sMatch = trackService.match(/(S\d+)/i);

          if (iceMatch) route = iceMatch[1];
          else if (brMatch) route = brMatch[1];
          else if (sMatch) route = sMatch[1];
          else route = trackService.split(' ').slice(0, 2).join(' ');
        }

        console.log(`Service (Track-Fallback): ${route}`);
      }
    }

    if (!route) console.log('No service found');

    const trackValues = trackData?.Values || {};
    const geoLocation = playerData?.Values?.geoLocation;

    if (geoLocation?.latitude != null && geoLocation?.longitude != null) {
      const geoData = await getLocationData(geoLocation.latitude, geoLocation.longitude);
      location = parseToStationName(geoData);

      if (location) console.log(`Current location parsed: ${location}`);
      else console.log('Current location unavailable from GPS coordinates');
    }

    const cameraMode = String(playerData?.Values?.cameraMode || '');
    const hasService = Boolean(
      playerData?.Values?.currentServiceName ||
      playerData?.Values?.serviceName ||
      route
    );

    const hasTrackContext =
      (Array.isArray(trackValues.markers) && trackValues.markers.length > 0) ||
      (Array.isArray(trackValues.stations) && trackValues.stations.length > 0);

    const isInMenu = !/driving/i.test(cameraMode) && !hasService && !hasTrackContext;

    const speedValue = speedData?.Values?.["Speed (ms)"];
    const speedKmh = Number.isFinite(Number(speedValue))
      ? Math.round(Number(speedValue) * 3.6)
      : null;

    return { loco, route, location, speedKmh, isInMenu };
  } catch (err) {
    console.error('API Error:', err.message);
    return { loco: null, route: null, location: null, speedKmh: null, isInMenu: true };
  }
}

async function updatePresence() {
  try {
    const running = await isTSWRunning();

    if (running) {
      hasSeenGame = true;
      gameNotRunningSince = null;

      const { loco, route, location, speedKmh, isInMenu } = await readTSW7Data();

      if (isInMenu !== previousInMenu && sessionStartTime && !isInMenu) {
        const durationMs = Date.now() - sessionStartTime;
        const durationMin = Math.round(durationMs / 60000);
        const durationStr = `${durationMin}min`;
        await logService(route, loco, durationStr);
      }

      if (isInMenu !== previousInMenu) {
        startTime = null;
        previousInMenu = isInMenu;

        if (!isInMenu) {
          sessionStartTime = Date.now();
          console.log(`Session started: ${route || 'Unknown'} with ${loco || 'Unknown'}`);
        }

        console.log(`Timer reset: Switch to ${isInMenu ? 'Menu' : 'Route'}`);
      }

      if (!startTime) startTime = Math.floor(Date.now() / 1000);

      let details = '';
      let state = '';

      if (isInMenu) {
        details = TEXT.menu;
        state = '';
      } else {
        const currentLoco = loco || 'Train None';

        const hasTrain = Boolean(
          loco && String(loco).trim() &&
          !['none', 'train none', 'unknown'].includes(String(loco).trim().toLowerCase())
        );

        details = DETAILS_FORMAT.replace('{loco}', currentLoco).replace('{route}', route || '');

        if (EMOJI_ENABLED) details += ' 🚂';

        state = hasTrain ? (location ? `Close to ${location}` : 'Not available') : 'In Menu';

        if (hasTrain && speedKmh !== null) state += ` · ${speedKmh} km/h`;
      }

      const payload = {
        details: details,
        startTimestamp: startTime,
        largeImageKey: LARGE_IMAGE_KEY,
        largeImageText: 'Train Sim World 7',
        buttons: PRESENCE_BUTTONS
      };

      if (state && state.trim().length > 0) {
        payload.state = state;
      }

      const hash = JSON.stringify({ d: details, s: state });

      if (hash !== lastPresenceHash) {
        await rpc.setActivity(payload);
        lastPresenceHash = hash;
        console.log(`Presence updated: ${details}${state ? ' — ' + state : ''}`);
      }
    } else {
      if (!hasSeenGame) {
        if (!startTime) startTime = Math.floor(Date.now() / 1000);

        const details = TEXT.menu;
        const hash = JSON.stringify({ d: details, s: '' });

        if (hash !== lastPresenceHash) {
          await rpc.setActivity({
            details,
            startTimestamp: startTime,
            largeImageKey: LARGE_IMAGE_KEY,
            largeImageText: 'Train Sim World 7',
            buttons: PRESENCE_BUTTONS
          });

          lastPresenceHash = hash;
          console.log('Waiting for TSW Comm API; showing menu presence.');
        }
      } else if (lastPresenceHash !== 'cleared') {
        await rpc.clearActivity();
        lastPresenceHash = 'cleared';
        console.log('No Train Sim World 7 active – Presence cleared.');
      }

      if (hasSeenGame) {
        startTime = null;
        previousInMenu = null;
        sessionStartTime = null;
      }

      if (hasSeenGame) {
        if (!gameNotRunningSince) gameNotRunningSince = Date.now();

        if (Date.now() - gameNotRunningSince >= 30000) {
          console.log('Train Sim World 7 closed – shutting down Discord Rich Presence.');
          await rpc.clearActivity().catch(() => {});
          await rpc.destroy().catch(() => {});
          process.exit(0);
        }
      }
    }
  } catch (err) {
    console.error('Update Error:', err.message || err);
  } finally {
    setTimeout(updatePresence, POLL_INTERVAL);
  }
}

rpc.on('ready', async () => {
  console.log('Discord RPC connected successfully.');
  await loadLocoMap();
  console.log('TSW CommAPI monitoring started.');
  updatePresence();
});

rpc.on('disconnected', () => console.warn('Discord RPC disconnected.'));

rpc.login({ clientId: DISCORD_APP_ID }).catch(err => {
  console.error('Discord RPC Login failed:', err.message || err);
  process.exit(1);
});

process.on('SIGINT', async () => {
  console.log('Shutting down – clearing Presence...');

  if (sessionStartTime) {
    const durationMs = Date.now() - sessionStartTime;
    const durationMin = Math.round(durationMs / 60000);
    console.log(`Session ended after ${durationMin}min.`);
  }

  await rpc.clearActivity();
  await rpc.destroy();
  process.exit(0);
});