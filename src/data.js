/* ============================================================================
   Data access helpers: paging and retrying
   ----------------------------------------------------------------------------
   * fetchAll(): reads a whole table in pages. Supabase caps every request at 1,000 rows (or whatever the project's
     "max rows" setting is), so a plain select() silently returns a truncated list once a table grows past that, with no
     error. That would make progress, exports and printouts wrong without anyone noticing.
     Pages here use KEYSET paging (id > last id) instead of offsets: each page is cheap however far in it is (offset paging
     re-reads every skipped row, which is slow under per-row access rules), the order is stable while people are saving, and
     the loop ends on an empty page, so it is correct whatever page size the server actually honours.
   * withRetry(): retries only TRANSIENT failures (dropped connection, timeout, 5xx), a couple of times, with a short
     pause. Permission or validation errors are never retried.
   No imports.
   ============================================================================ */

export const PAGE = 1000;
const NETWORKY = /failed to fetch|networkerror|network request failed|load failed|fetch failed|timed? ?out|econn|socket hang up|network|offline/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function isTransient(err) {
  if (!err) return false;
  const status = err.status || err.statusCode;
  if (status === 408 || status === 429 || status >= 500) return true;
  if (err.code && String(err.code).length >= 4) return false;   // a database / PostgREST error (permissions, constraint...): never transient
  return NETWORKY.test(String(err.message || err));
}

/** fn returns a promise of {data, error} (a Supabase query) or throws. */
export async function withRetry(fn, delays = [600, 1800]) {
  for (let i = 0; ; i++) {
    let res, thrown;
    try { res = await fn(); } catch (e) { thrown = e; }
    const err = thrown || (res && res.error);
    if (!err) return res;
    if (!isTransient(err) || i >= delays.length) { if (thrown) throw thrown; return res; }
    await sleep(delays[i]);
  }
}

/** makeQuery(afterKey|null, pageSize) must return a query ordered by `key` ascending, limited to pageSize, and,
    when afterKey is not null, restricted to key > afterKey. */
export async function fetchAll(makeQuery, opts) {
  const key = (opts && opts.key) || 'id', size = (opts && opts.page) || PAGE;
  const rows = [];
  let after = null;
  for (;;) {
    const res = await withRetry(() => makeQuery(after, size));
    if (res.error) throw res.error;
    const data = res.data || [];
    if (!data.length) break;
    for (let i = 0; i < data.length; i++) rows.push(data[i]);
    after = data[data.length - 1][key];
    if (after === undefined || after === null) throw new Error('fetchAll: rows are missing the "' + key + '" column');
    if (rows.length > 5000000) throw new Error('fetchAll: runaway paging');
  }
  return rows;
}
