# PROJECT_HANDOFF.md — Starsys Financial Reporting

AI-agnostic source of truth for this repo. Section 1 is kept current; Section 2 is append-only.
No secrets belong in this file (no keys, tokens, passwords or `.env` values).

---

## 1. Current State (Keep Updated)

_Last updated: 2026-12-27 · current version 1.6.1 (on `main`)_

### Project overview & tech stack
Starsys collects, reviews and exports **monthly church offertory returns** (tithe + offering types such as
Combined, Camp, 13th Sabbath, GC, KAH, Prime Radio, Hope TV; currency **UGX**) per church and district, with
role-based access, an audit trail, Excel export and paper/PDF printing. Runs as a **web app** and as a
**Windows desktop app** sharing one backend.

- **Frontend:** Vite + vanilla JS (no framework), Tailwind CSS 3 (`darkMode: 'class'`), `exceljs`, `supabase-js` v2.
- **Design:** Material 3 "Workbench" theme (direction 09): violet seed `#6750a4`, nav drawer with "New entry" FAB,
  white 16px cards on a tinted canvas, pill buttons, sentence case. Fonts **Google Sans Flex** + icons
  **Material Symbols Rounded**, both bundled via `@fontsource-variable/*` (offline; no CDN).
- **Desktop:** Electron + electron-builder (NSIS, per-user install, x64), in-app updates via `electron-updater`
  from GitHub Releases.
- **Backend:** Supabase (Postgres, Auth, RLS, Realtime). Project name `starsys-financial-reporting`
  (ref `fwczzdckzyeszlgdelip`).
- **Hosting/CI:** GitHub Pages (web) and GitHub Actions (Windows build). Repo `jamesking-23/starsys` (public).

### Architecture & key files
| Path | Purpose |
|---|---|
| `index.html` | All markup/views (`view-signin`, `view-dashboard`, tabs `tab-overview/entry/progress/export/admin`, admin subtabs incl. `tab-profile`). Keep every `id` / `data-*` — JS depends on them. |
| `src/main.js` (~2.5k lines) | App logic: Supabase CONFIG block, rendering, entry, progress, exports, admin. Imports fonts. |
| `src/styles.css` | M3 tokens (`--m3-*` RGB triplets, light `:root` + `.dark`), legacy palette mapping (`--ink-*`, `--gold-*`, `--paper`, `--cream` → M3 roles), component classes, "Material 3 component layer" overrides, print (`pp-*`) styles, then `@tailwind` layers. |
| `tailwind.config.cjs` | Colours = `rgb(var(--x) / <alpha-value>)`; exposes `m3-*` roles plus legacy `ink/gold/paper/cream`. |
| `src/icons.js` | `refreshIcons()` swaps `<i data-lucide="kebab-name">` for `<span class="ms">ligature</span>`; name map in `MAP`. (Attribute name kept from old Lucide set; `lucide` package removed.) |
| `src/ui.js` | Seal logo SVG (vars `--ink --acc --accd --cthi`), theme toggle (`theme-color` meta `#f2ecf4`/`#141218`), text-size slider. |
| `src/notifications.js` | Notification centre (bell, to-dos, toasts). |
| `src/session.js` | 30 min idle / 12 h absolute session limits. |
| `src/print.js` | Print engine + preview; printed pages keep their own paper look and old fonts (DM Sans, JetBrains Mono, Fraunces). |
| `src/updates.js` | "Software update" card in My Profile (desktop only; hidden on web). |
| `electron/main.cjs` | Window, single-instance, registers printing + updater IPC. |
| `electron/preload.cjs` | Bridge `window.starsysDesktop` = `print`, `savePdf`, `updates.{state,check,download,install,onStatus}`. |
| `electron/updater.cjs` | electron-updater: `autoDownload=false`, user-driven check/download, `quitAndInstall(true,true)` silent install + relaunch. |
| `electron-builder.yml` | NSIS config; `publish: github jamesking-23/starsys` (generates `app-update.yml` + `latest.yml`). |
| `.github/workflows/build-exe.yml` | Windows build on every push; on `v*` tag attaches `.exe`, `.exe.blockmap`, `latest.yml` to the GitHub Release; fails if `latest.yml` missing. |
| `.github/workflows/deploy-pages.yml` | Builds and deploys web app to https://jamesking-23.github.io/starsys/ on push to `main`. |
| `supabase/migrations/` | Schema, functions, RLS, seed, grants (reconstructed from live DB). |

- **Data model:** `profiles`, `districts`, `churches`, `user_district_access`, `admin_scope`, `entries` (JSON amounts),
  `offering_types`, `audit`, `audit_log`, `support_access`, `system_config`. RLS on every table; writes via
  `SECURITY DEFINER` RPCs. Roles: `audit_user`, `admin`, `super_admin` ("Sys Admin").
- **Environment:** Node 20.19+ (22 in CI). Browser needs only the Supabase URL + anon key (in `src/main.js` CONFIG; public by design).
  Build-time `VITE_PUBLIC_APP_URL` set in both workflows. CLI-only secrets (`SUPABASE_ACCESS_TOKEN`, DB password) live
  outside the repo — see `.env.example` for names only.
- **Commands:** `npm run dev` · `npm run build` · `npm run electron` · `npm run dist:win` (Windows only; Linux cross-build needs wine).
- **No automated tests exist** in this repo; verification so far = `npm run build` + Playwright screenshots of views.

### What works now & known issues
Working:
- Web app live on GitHub Pages with the M3 Workbench UI (light + dark).
- Releases v1.5.0 and v1.6.0 published with installers; v1.6.0 release has `latest.yml` + blockmap (updater-ready).
- In-app updates (v1.6.0+): My Profile → Software update → Check / Download / Restart and install.
- Printed reports: header shows only "DISTRICT · YEAR" (logo and "Starsys | Financial Reporting" removed in 1.6.1).

Known issues / unfinished:
- **v1.6.1 GitHub Release not yet published** (code is on `main`). Needs tag `v1.6.1` created via GitHub UI → then the
  first real end-to-end in-app update test (1.6.0 → 1.6.1) on Windows.
- **Installer is unsigned** → Windows Smart App Control blocks install; SmartScreen warns. Not fixed (needs code signing or Microsoft Store/MSIX).
- Signed-in screens were never visually verified with real data (no test account created on production DB); the
  notification panel, toasts and session dialog are styled but unseen.
- Users on ≤1.5.0 have no updater and must install ≥1.6.0 manually once (installs over the old version).
- Icon font adds ~1.4 MB to the bundle.
- A GitHub PAT was pasted into chat on 2026-12-09; the user was told to revoke it — confirm it has been revoked.

### Next steps
1. User publishes GitHub Release `v1.6.1` (tag from `main`); verify assets and test the in-app update on Windows.
2. Decide on fixing Smart App Control: (a) Microsoft Store MSIX (recommended; free individual registration; would hide the
   updater card in the Store build), (b) OV code-signing certificate (~USD 300–500/yr) added to CI, or (c) web app/PWA install.
   For (a) the user must supply Partner Center identity values (Package/Identity/Name, Publisher `CN=…`, Publisher display name).
3. Fill in the client proposal placeholders (prices, names, dates) in the Claude Doc:
   https://claude.ai/artifact/2hSNcH1Wip3H5W1QfLHagz
4. Optional: sign in with a real account and visually check data-filled screens.

---

## 2. Chronological Session Log (Append-Only)

### 2026-12-09 - Second Supabase account and repo access
- **Goal:** Let the assistant work on a project in a different Supabase account (Starsys) than the one connected in settings.
- **Changes Made:** No code. A Supabase personal access token was saved as a cloud-environment credential for
  `api.supabase.com` (via the secure credential form, not chat); it can see project `starsys-financial-reporting`.
  Repo `jamesking-23/starsys` attached with push access and cloned.
- **Decisions & Gotchas:** Inviting the account to the org (option 1) did not work, so the token route was used. The token lacks
  `organizations_read`. The user pasted a GitHub PAT in chat; it was **not used** and must be revoked. Never accept credentials in chat.

### 2026-12-09/10 - 20 UI/UX redesign samples
- **Goal:** Produce ≥20 "top-tier enterprise" redesign samples before implementing anything; then make them interactive; then
  make them look like Google product design.
- **Changes Made:** Design canvas artifact with 20 interactive directions: https://claude.ai/artifact/5Erj1oxqZyjoK7HBsAEa3f .
  Generated by scratch scripts (not in repo); final round rebuilt on Material 3 schemes (`materialyoucolor` `SchemeContent`),
  Google Sans Flex, Material Symbols.
- **Decisions & Gotchas:** No Google branding/logos used (only open-source M3, fonts, icons). User chose **direction 09 "Workbench"**.

### 2026-12-10 - Implement Workbench (M3) redesign
- **Goal:** Restyle the real app to direction 09 without breaking functionality.
- **Changes Made:** `src/styles.css` (M3 tokens, legacy palette remap, component layer), `tailwind.config.cjs` (CSS-var colours,
  `m3-*`), `src/icons.js` (Lucide → Material Symbols spans), `index.html` (drawer + FAB, top app bar with sync chip, hero card with
  yearly progress ring `heroRingVal`/`heroPct`, sentence case), `src/main.js` (font imports, FAB hidden for `audit_user`, hero ring
  update in `renderProgress`), `src/ui.js` + `electron/main.cjs` (theme colours), README. Removed `lucide`; added
  `@fontsource-variable/google-sans-flex` and `material-symbols-rounded`.
- **Decisions & Gotchas:** Remapped legacy palette names onto M3 roles instead of rewriting ~1,000 class usages; IDs untouched.
  Tailwind utilities load last, so overrides use `!important` where markup utilities clash (radius, uppercase). A legacy
  `.dark .input-field { background: … }` shorthand wiped the select caret — fixed with `.dark select.input-field`. Screenshots taken
  right after toggling dark mode look wrong because of CSS transitions — wait ~700 ms. The app re-shows sign-in after load
  without a backend session, so screenshot scripts must force views after a delay. Print pages deliberately keep old fonts/colours.

### 2026-12-10 - Deploy web + exe (v1.5.0)
- **Goal:** Ship the redesign.
- **Changes Made:** Version 1.5.0, fast-forwarded `main` → Pages deploy succeeded; Windows build succeeded.
- **Decisions & Gotchas:** This session **cannot create git tags** (git push of tags is cut off by the proxy; GitHub API ref writes
  are refused). Releases are created by the user in GitHub UI (Draft new release → new tag `vX.Y.Z` on `main`). The user published v1.5.0.

### 2026-12-10 - In-app "Check for updates" (v1.6.0)
- **Goal:** Let desktop users update without uninstalling/reinstalling.
- **Changes Made:** `electron/updater.cjs` (new), `electron/preload.cjs` (updates API), `electron/main.cjs` (register),
  `src/updates.js` (new card logic) + card markup in `index.html` (My Profile, `#updateCard`), `electron-builder.yml` (`publish:` github),
  `build-exe.yml` (assert + attach `latest.yml` and blockmap), README, dependency `electron-updater`. Pushed to `main`; user published v1.6.0
  (assets: exe, blockmap, latest.yml confirmed).
- **Decisions & Gotchas:** User-driven (no auto-download/auto-install). Silent NSIS install over the existing copy keeps app data.
  Use `style.display` not the `hidden` attribute (Tailwind `.flex` overrides `[hidden]`). Verified packaging (asar contains
  electron-updater; `app-update.yml` present) and UI states with a mocked bridge; real Windows update not yet tested.

### 2026-12-11 - Smart App Control blocks the installer
- **Goal:** Stop Windows from blocking installation.
- **Changes Made:** None (research + recommendation only).
- **Decisions & Gotchas:** Root cause: unsigned installer. SAC needs a trusted-CA signature or cloud reputation; no code-only fix.
  Azure Artifact Signing is limited to individuals in US/Canada. Recommended Microsoft Store (MSIX, Microsoft-signed, free individual
  registration); alternatives OV certificate or web/PWA. Awaiting user decision.

### 2026-12-13 - Remove branding from printed reports (v1.6.1)
- **Goal:** Printed copies should not show the Starsys logo or "Starsys | Financial Reporting".
- **Changes Made:** `src/print.js` (header now only `pp-headr`; `LOGO` const removed), `src/styles.css` (`.pp-head` right-aligned;
  `.pp-brand*` rules removed), version 1.6.1. Pushed to branch and `main` (user explicitly approved the `main` push).
- **Decisions & Gotchas:** Pushes to `main` may be blocked by the auto-mode classifier unless the user grants permission. Desktop users
  get the change only after a `v1.6.1` release is published.

### 2026-12-23 - Client proposal
- **Goal:** Formal proposal to submit to the client.
- **Changes Made:** Claude Doc "Starsys Financial Reporting — Software Proposal" (11 sections + implementation roadmap):
  https://claude.ai/artifact/2hSNcH1Wip3H5W1QfLHagz . Not in the repo.
- **Decisions & Gotchas:** All prices, names, dates, support terms, data region and backup arrangement left as `[placeholders]` —
  do not invent them.

### 2026-12-27 - AI handoff system
- **Goal:** Permanent, AI-agnostic project handoff.
- **Changes Made:** Created `PROJECT_HANDOFF.md` (this file) and `CLAUDE.md` with standing update rules.
- **Decisions & Gotchas:** Work branch is `claude/confident-goodall-v4tym4`; releases come from `main`.
