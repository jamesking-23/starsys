// "Software update" card in My Profile. Only shown in the Windows desktop app, where the preload
// script exposes window.starsysDesktop.updates (see electron/updater.cjs). The web app is always
// current, so the card stays hidden there.
import { refreshIcons } from './icons.js';

const $ = (id) => document.getElementById(id);
const show = (el, on) => { if (el) el.style.display = on ? '' : 'none'; };
const mb = (n) => (n / 1048576).toFixed(1) + ' MB';

const ICON = {
  idle: ['check-circle', 'neutral'], 'not-available': ['check-circle', 'ok'], checking: ['refresh-cw', 'neutral'],
  available: ['download', 'accent'], downloading: ['download', 'accent'], downloaded: ['check-circle', 'accent'], error: ['alert-circle', 'error'],
};
const TONE = {
  neutral: 'bg-m3-surface-container-high text-m3-on-surface-variant',
  ok: 'bg-m3-success/15 text-m3-success',
  accent: 'bg-m3-secondary-container text-m3-on-secondary-container',
  error: 'bg-m3-error-container text-m3-on-error-container',
};

function render(s) {
  const st = s.status || 'idle';
  $('updVersion').textContent = s.version ? 'Version ' + s.version : '';
  const [icon, tone] = ICON[st] || ICON.idle;
  const ic = $('updIcon');
  ic.className = 'w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ' + TONE[tone];
  ic.innerHTML = '<i data-lucide="' + icon + '" class="w-5 h-5' + (st === 'checking' ? ' animate-spin' : '') + '"></i>';

  const t = {
    idle: ['Check for a newer version', 'Updates install over this copy. Your settings and saved sign-in stay as they are.'],
    checking: ['Checking for updates…', 'Contacting the update server.'],
    'not-available': ["You're up to date", 'Starsys ' + (s.version || '') + ' is the latest version.'],
    available: ['Version ' + s.latest + ' is available', 'Download it now; you can keep working while it downloads.'],
    downloading: ['Downloading version ' + s.latest + '…', 'You can keep working. Starsys will ask before restarting.'],
    downloaded: ['Version ' + s.latest + ' is ready to install', 'Starsys will close, install the update and open again. Save any unfinished entry first.'],
    error: ["Couldn't update", s.error || 'Please try again later.'],
  }[st] || ['', ''];
  $('updTitle').textContent = t[0];
  $('updSub').textContent = t[1];

  show($('updProgress'), st === 'downloading' || st === 'downloaded');
  const pct = Math.max(0, Math.min(100, s.percent || 0));
  $('updBar').style.width = pct + '%';
  $('updProgressText').textContent = st === 'downloaded' ? 'Download complete'
    : pct + '%' + (s.total ? ' · ' + mb(s.transferred || 0) + ' of ' + mb(s.total) : '');

  show($('updNotesWrap'), !!s.notes && ['available', 'downloading', 'downloaded'].includes(st));
  $('updNotes').textContent = s.notes || '';

  const busy = st === 'checking' || st === 'downloading';
  $('updCheckBtn').disabled = busy;
  show($('updCheckBtn'), st !== 'downloaded' && st !== 'downloading');
  show($('updDownloadBtn'), st === 'available' || (st === 'error' && !!s.latest));
  show($('updInstallBtn'), st === 'downloaded');
  refreshIcons($('updateCard'));
}

export function initUpdates() {
  const api = window.starsysDesktop && window.starsysDesktop.updates;
  const card = $('updateCard');
  if (!api || !card) return;
  show(card, true);
  api.onStatus(render);
  api.state().then(render).catch(() => {});
  $('updCheckBtn').addEventListener('click', () => api.check().then(render).catch(() => {}));
  $('updDownloadBtn').addEventListener('click', () => api.download().catch(() => {}));
  $('updInstallBtn').addEventListener('click', () => {
    $('updInstallBtn').disabled = true;
    $('updTitle').textContent = 'Restarting to install…';
    api.install().then((ok) => { if (!ok) $('updInstallBtn').disabled = false; }).catch(() => { $('updInstallBtn').disabled = false; });
  });
}
