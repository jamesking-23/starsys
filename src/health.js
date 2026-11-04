/* ============================================================================
   Health: connection status, failed loads and unexpected errors
   ----------------------------------------------------------------------------
   One quiet banner at the top of the window, in priority order:
     1. offline                    "You're offline. Entries can't be saved until the connection returns."
     2. data that failed to load   "Some data could not be loaded, so figures may be incomplete."  [Retry]
     3. back online (3 s)          "Back online. Data refreshed."
     4. an unexpected error (12 s) "Something unexpected happened..."  [Reload]   (rate-limited, details go to the console)
   Without this, a failed load looks exactly like "nothing reported yet" and a dropped connection is invisible.
   No imports; ctx = { onReconnect: async () => void }.
   ============================================================================ */
export function createHealth(ctx) {
  let el, textEl, actEl, started = false, offline = false;
  const failures = new Map();            // name -> retry function (returns true when it worked)
  let backUntil = 0, errUntil = 0, lastErr = 0, timer = null;
  const BENIGN = /ResizeObserver loop|^Script error\.?$/i;

  function ensure() {
    if (el) return;
    el = document.createElement('div');
    el.className = 'hl-banner'; el.hidden = true;
    el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    el.innerHTML = '<span class="hl-dot" aria-hidden="true"></span><span class="hl-text"></span><button type="button" class="hl-act" hidden></button>';
    document.body.appendChild(el);
    textEl = el.querySelector('.hl-text'); actEl = el.querySelector('.hl-act');
  }
  function show(tone, text, action) {
    ensure();
    el.hidden = false; el.dataset.tone = tone; textEl.textContent = text;
    if (action) { actEl.hidden = false; actEl.textContent = action.label; actEl.onclick = action.run; } else { actEl.hidden = true; actEl.onclick = null; }
  }
  function render() {
    if (!started) { if (el) el.hidden = true; return; }
    const now = Date.now();
    if (offline) show('warn', 'You\u2019re offline. Entries can\u2019t be saved until the connection returns.');
    else if (failures.size) show('error', 'Some data could not be loaded, so figures on screen may be incomplete.', { label: 'Retry', run: retryAll });
    else if (now < backUntil) show('ok', 'Back online. Data refreshed.');
    else if (now < errUntil) show('error', 'Something unexpected happened. If a screen looks wrong, reload the app.', { label: 'Reload', run: () => location.reload() });
    else if (el) el.hidden = true;
    clearTimeout(timer);
    const next = Math.min(...[backUntil, errUntil].filter((t) => t > now));
    if (isFinite(next)) timer = setTimeout(render, next - now + 50);
  }
  async function retryAll() {
    for (const [name, fn] of Array.from(failures)) { try { if (await fn()) failures.delete(name); } catch (e) { /* stays failed */ } }
    render();
  }
  const onOffline = () => { offline = true; render(); };
  const onOnline = async () => {
    offline = false; backUntil = Date.now() + 3000; render();
    try { await ctx.onReconnect(); } catch (e) { console.error(e); }
    render();
  };
  function flagError() { const now = Date.now(); if (now - lastErr < 30000) return; lastErr = now; errUntil = now + 12000; render(); }
  const onRejection = (ev) => { console.error('Unhandled promise rejection:', ev.reason); flagError(); };
  const onError = (ev) => { if (BENIGN.test(String(ev.message || ''))) return; console.error('Uncaught error:', ev.error || ev.message); flagError(); };

  return {
    start() {
      if (started) return;
      started = true; offline = navigator.onLine === false;
      window.addEventListener('offline', onOffline); window.addEventListener('online', onOnline);
      window.addEventListener('unhandledrejection', onRejection); window.addEventListener('error', onError);
      render();
    },
    stop() {
      started = false; failures.clear(); clearTimeout(timer);
      window.removeEventListener('offline', onOffline); window.removeEventListener('online', onOnline);
      window.removeEventListener('unhandledrejection', onRejection); window.removeEventListener('error', onError);
      if (el) el.hidden = true;
    },
    reportLoadFailure(name, retry) { failures.set(name, retry); render(); },
    clearLoadFailure(name) { if (failures.delete(name)) render(); },
    get offline() { return offline; }
  };
}
