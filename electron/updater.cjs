// In-app updates for the Windows desktop app, from the project's GitHub Releases.
//
// Flow (all started by the user from My Profile > Software update):
//   check    -> asks GitHub for the latest release's latest.yml and compares versions
//   download -> fetches the new installer in the background, reporting progress
//   install  -> closes the app, runs the installer silently over the current install, relaunches
// Settings and saved data live in the user's app-data folder, which the installer does not touch.
//
// A release only offers itself as an update if it carries latest.yml (and the .exe it names);
// the "Build Windows EXE" workflow attaches both on version-tag pushes.
const { app } = require('electron');

let autoUpdater = null;
let state = { status: 'idle' }; // idle | checking | available | not-available | downloading | downloaded | error
let sender = null;

function send() {
  if (sender && !sender.isDestroyed()) sender.send('update:status', state);
}
function set(next) { state = Object.assign({ version: app.getVersion() }, next); send(); }

function notesText(notes) {
  if (!notes) return '';
  if (Array.isArray(notes)) notes = notes.map((n) => n.note || '').join('\n\n');
  // GitHub release notes arrive as HTML; the UI shows them as plain text.
  return String(notes).replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|li|h\d)>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n').trim().slice(0, 2000);
}

function load() {
  if (autoUpdater) return autoUpdater;
  ({ autoUpdater } = require('electron-updater'));
  autoUpdater.autoDownload = false;          // the user decides when to download
  autoUpdater.autoInstallOnAppQuit = false;  // ...and when to install
  autoUpdater.allowPrerelease = false;
  autoUpdater.on('checking-for-update', () => set({ status: 'checking' }));
  autoUpdater.on('update-available', (info) => set({ status: 'available', latest: info.version, notes: notesText(info.releaseNotes), date: info.releaseDate }));
  autoUpdater.on('update-not-available', (info) => set({ status: 'not-available', latest: info && info.version }));
  autoUpdater.on('download-progress', (p) => set(Object.assign({}, state, { status: 'downloading', percent: Math.round(p.percent || 0), transferred: p.transferred, total: p.total, speed: p.bytesPerSecond })));
  autoUpdater.on('update-downloaded', (info) => set(Object.assign({}, state, { status: 'downloaded', latest: info.version, percent: 100 })));
  autoUpdater.on('error', (err) => set(Object.assign({}, state, { status: 'error', error: friendly(err) })));
  return autoUpdater;
}

function friendly(err) {
  const m = String((err && err.message) || err || '');
  if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|net::ERR_/i.test(m)) return 'Could not reach the update server. Check your internet connection and try again.';
  if (/latest\.yml|404/i.test(m)) return 'No downloadable update is published yet.';
  if (/sha512|checksum/i.test(m)) return 'The download was damaged. Please try again.';
  return 'The update could not be completed. Please try again later.';
}

function register(ipcMain) {
  ipcMain.handle('update:state', (e) => { sender = e.sender; return Object.assign({ version: app.getVersion(), supported: app.isPackaged }, state); });
  ipcMain.handle('update:check', async (e) => {
    sender = e.sender;
    if (!app.isPackaged) { set({ status: 'error', error: 'Updates are only available in the installed app.' }); return state; }
    if (state.status === 'downloading' || state.status === 'downloaded') return state;
    try { await load().checkForUpdates(); } catch (err) { set({ status: 'error', error: friendly(err) }); }
    return state;
  });
  ipcMain.handle('update:download', async (e) => {
    sender = e.sender;
    if (state.status !== 'available' && state.status !== 'error') return state;
    set(Object.assign({}, state, { status: 'downloading', percent: 0, error: undefined }));
    try { await load().downloadUpdate(); } catch (err) { set(Object.assign({}, state, { status: 'error', error: friendly(err) })); }
    return state;
  });
  ipcMain.handle('update:install', () => {
    if (state.status !== 'downloaded') return false;
    // Silent install over the current version, then start the new one.
    setImmediate(() => load().quitAndInstall(true, true));
    return true;
  });
}

module.exports = { register };
