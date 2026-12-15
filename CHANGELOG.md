# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [2.7.2] - 2026-12-15
### Changed
- The Docker image runs on Python 3.15 instead of 3.12.
- Routine dependency update: idna 3.22.
- The CI and image build workflows use the current major versions of their GitHub Actions, pinned to commit hashes.

## [2.7.1] - 2026-12-02
### Fixed
- `/api/summary` falls back to the current year for years outside 1-9999 instead of failing with an error 500.
- Saving an empty or malformed timezone such as `../x` is rejected with a clear error instead of an error 500.
- The billing-period charts on the Finances and Grid & Energy pages show month names in the selected UI language. They used to be German in every language, e.g. "Mär 2026" or "Mai 2026" in the English UI.

### Security
- Logout only works via POST. The sidebar button now submits a small form, so a link on a foreign website can no longer log users out.

## [2.7.0] - 2026-12-02
### Added
- The year selector has a new "Last 12 months" option that shows the rolling year from one year ago up to today (e.g. 03.12.2025 to 02.12.2026) instead of a calendar year. KPIs, monthly and cumulative charts, the heatmap, top days and day quality all follow that window; the monthly charts show the partial first and last month as separate bars labelled with the year. Targets are prorated to the days inside the window, so they add up to exactly one annual target. Grid and self-consumption figures use the 12 billing months starting with the window's first month, because bills are allocated per calendar month.

### Security
- `POST /api/settings` only accepts the known setting keys. Before, any key could be written, including `session_secret`, which lets anyone who sets it forge a session cookie after the next restart.
- Write endpoints require a JSON body with `Content-Type: application/json` and answer 415 otherwise. They used to parse any body as JSON, so a plain HTML form on a foreign website could post to them, without any login while the instance runs in zero-config mode.
- The login no longer redirects to another site when `next` starts with `//` or `/\`.

### Fixed
- Dates for production, costs, grid bills and the commissioning date must be plain `YYYY-MM-DD`. Values like `20260601` or `2026-06-01T12:00` were stored as they came, counted the same day twice and broke the dashboard with an error 500.
- `inf` and `nan` are rejected as kWh, amounts, targets and prices instead of breaking the summary with an error 500 or invalid JSON.

## [2.6.6] - 2026-11-26
### Changed
- Routine dependency updates: requests 2.34.2, click 8.5.1, charset-normalizer 3.5.3, packaging 26.3, python-dotenv 1.2.4, MarkupSafe 3.0.4 and websocket-client 1.9.2. Dependency updates are now proposed by Renovate through the shared `xenofex7/renovate-config` preset.

## [2.6.5] - 2026-11-24
### Security
- Update certifi to 2026.11.20, which drops the emSign root CAs with compromised intermediate keys, and urllib3 to 2.8.0, Werkzeug to 3.1.9 and idna to 3.20 to close the open Dependabot advisories.

## [2.6.4] - 2026-10-25
### Fixed
- The MCP server now pins the Python MCP SDK below 2.x. `mcp>=1.2.0` resolved to 2.3.0, where `mcp.server.fastmcp` no longer exists (FastMCP was renamed to MCPServer), so a fresh `pip install -e mcp_server` produced a server that died on import. Existing installs on an SDK 1.x were never affected.

### Changed
- CI also installs the `mcp_server` package, so the tests for its tools run there instead of only in a local venv.

## [2.6.3] - 2026-10-25
### Fixed
- MCP server: filing a grid bill no longer fails when the client sends the invoice number as a number instead of a string. `add_grid_billing` and `update_grid_billing` accept both and always store it as text, so an invoice number like 4824534 ends up on the row instead of being rejected by schema validation.

## [2.6.2] - 2026-10-16
### Added
- Settings > Sync now shows how the last sync run ended: the time of the last successful sync and, when the most recent run failed, a warning with its time and error message. Both paths record it - the `scripts/sync_ha.py` / `scripts/sync_solarweb.py` CLIs the nightly sidecar calls, and the sync endpoints behind the UI buttons. A locked `solar.db` is recorded as a failed run instead of ending in a traceback. Until now a failing sync was only visible in `docker logs solar-tracker-sync`: from 07.10. to 16.10.2026 the nightly run hit an invalid Home Assistant token every night, and the dashboard simply showed days without data.

### Changed
- Docker: a push to `main` now only builds the image as a check and no longer publishes it. The `main` tag is gone; images come from `v*` tags only. Build the current branch locally with `docker compose build` if you need it.


## [2.6.1] - 2026-10-06
### Fixed
- Phone layout: the app had no breakpoint below 900px for its content, which showed. Charts collapsed to a 4px plot area on a 375px screen (the payback chart was a flat line), the cost and grid-bill tables pushed the whole page 130px sideways, and KPI info popovers rendered 93 percent off-screen. Charts now get a fixed height instead of a 2:1 ratio, tables scroll inside their own container, popovers dock to the bottom of the screen, KPI tiles sit in two columns, and controls reach a 44px touch target. The overview went from 3'731px of scrolling to 2'523px, with the first chart at 1'448px instead of 2'997px.

### Changed
- The sync sidecar now runs at a fixed time (03:15, Europe/Zurich) instead of every 24 hours from container start, so a restart no longer drifts the sync into the middle of the day.
- Docker: the `latest` tag is now published from version tags only. A push to `main` still builds the image as a check, but no longer moves `latest` - so a README or script commit cannot trigger a rollout.

## [2.6.0] - 2026-10-05
### Added
- Finances: two new KPIs. "Return p.a." puts the expected annual revenue against the investment, and "LCOE" names what one self-produced kWh costs over the plant's service life, turning green while it stays below the grid tariff. The LCOE tile carries an info popover with investment, expected lifetime yield and the formula.
- Settings: new "Service life (years)" field under plant data (default 25, range 1-50). It feeds the LCOE calculation.
- Compare: new "Monthly yield against previous years" chart - the running year drawn over the min/max corridor of the completed years, with their median as a reference line. Months a previous year has no data for stay out of the corridor instead of dragging it to zero. The chart needs two completed years and stays hidden until then.
- Compare: below that chart, a degradation line comparing the specific yield of the two years that share the most ground, annualised and stated with the number of shared full months it rests on.
- New CLI `scripts/sync_ha.py` for manual and cron-based Home Assistant syncs, mirroring the existing Solar.web script. Until now the only sync trigger was opening the dashboard.
- Docker: a `solar-tracker-sync` service in `docker-compose.yml` runs that CLI once a day against the same database, so production data no longer depends on someone opening the dashboard.
- Costs can now be filed as investment or operating cost. Operating costs stay out of the investment total and reduce the cumulative yield from their date on, so payback, progress, return p.a. and LCOE stop treating a recurring insurance premium like a one-off installer invoice. Existing entries migrate to "investment", which leaves every figure unchanged.

## [2.5.4] - 2026-10-04
### Added
- Overview: new "Year-end projection" chart - cumulative actuals plus a dashed projection of the remaining months, drawn against the full annual target. The projection carries the pace reached so far (actual vs. pro-rated target) into the open months, and a line below the chart names the expected year-end total, the annual target and the gap.
- Production: new "Yield duration curve" - every day of the selected scope sorted by yield, with the cumulative share of the total yield on the right axis. Shows how few days carry the year.

### Fixed
- The "Specific yield" KPI summed several years into one kWh/kWp figure when the year filter was set to "All". It now shows the annualised value (normalised to the recorded span) with the raw total as a sub-line.

## [2.5.3] - 2026-08-03
### Changed
- Settings: areas holding several cards now split them into sub-tabs, so no page stacks a long column of cards any more. "Plant & Prices" becomes Plant data / Investment costs / Electricity costs, "Data" becomes Targets / Production, "Sync" becomes General / Data source, "Access" becomes Users / API tokens. The sub-tab label replaces the card heading it duplicated.

## [2.5.2] - 2026-07-26
### Changed
- The year filter is now global: the selection persists (localStorage) and is applied on every dashboard page, so switching pages keeps the chosen view instead of resetting to the current year.

## [2.5.1] - 2026-07-26
### Changed
- The page header (title + year filter) is now sticky: it stays visible at the top while scrolling, on mobile docked below the topbar - the year can be changed at any time without scrolling back up.
- Tariff trend chart now honors the year filter: with a year selected it shows only billing periods overlapping that year; "All" keeps the full history.

### Fixed
- Number inputs in the German UI showed a comma as decimal separator (e.g. "0,17"): the html lang attribute now carries the full locale (de-CH, en-GB, ...) instead of the bare language code, so browsers render number fields with the Swiss decimal point.

## [2.5.0] - 2026-07-26
### Added
- Finances: new "Tariff trend" chart - import and export price per kWh as a stepped line per billing period, straight from the recorded grid bills.
- Finances: two new KPIs, "Revenue per day (avg)" (with blended price and projection basis as sub-info) and "Projected per year".
- Grid & Energy: new "Self-sufficiency vs. self-consumption rate" chart - how much of the household consumption the PV covers vs. how much of the production is used directly, per billed month.

### Changed
- Payback chart: the yearly bars are replaced by the actual daily cumulative revenue line, with a dashed monthly forecast up to the investment line - the intersection now matches the payback KPI date.
- Production: the min/median/max bar triplets are replaced by a boxplot (min-max whisker, Q1-Q3 box, median marker); quartiles were already computed but never shown.

### Fixed
- Deviation chart: months without a target no longer show a misleading "0 %" tooltip; they are simply skipped.
- Specific yield chart: a real 0 kWh month is drawn as 0 instead of disappearing as a gap (now consistent with the year comparison).
- Payback chart: forecast bars now also appear when the projection is history-based (previously only with maintained monthly targets, while the KPI showed a payback date either way).
- Heatmap: dates are parsed as local dates; in timezones west of UTC every day shifted to the previous weekday.
- Theme toggle no longer refetches /api/summary and rebuilds every chart (charts recolor in place); rapid year switching can no longer end up displaying a stale response.

### Added
- New optional setting "Marginal import price" (Settings > Plant & Prices): the variable per-kWh price (energy + grid usage + levies, no standing charges). When set, self-consumption is valued at this marginal price in the payback projection, monthly savings and the "Savings vs. no PV" KPI. Previously the average bill price was used, which includes fixed fees (metering, demand charges) and therefore overstated the avoided cost - especially in low-consumption quarters. Empty keeps the old behavior.

## [2.4.0] - 2026-07-26
### Changed
- Number formatting is now consistent everywhere: plain numbers (kWh, percentages) use the same locale as money amounts, derived from the plant currency (CHF -> 1'826 kWh and 1'877 CHF). Previously kWh values followed the UI language while amounts followed the currency, which mixed separators (1,826 kWh next to 1'877 CHF).
- Settings: content column is centered.
- Settings: the nine tabs are grouped into five areas (Plant & Prices, Data, Sync, Access, General) that appear as indented sub-items in the sidebar while on the settings page; the tab bar is gone. Each area is deep-linkable via URL hash (e.g. `/settings#access`) and survives reloads. Settings cards are capped at 960px width for a calmer layout.
- Sidebar polish: theme toggle without border, collapse button without top separator line.
- Navigation redesigned as a left sidebar (in the style of the Elementar-App): logo on top, icon nav items with active state, footer with user/logout, theme toggle and version/changelog button. On desktop the sidebar collapses to an icons-only rail (persisted in `localStorage`); on mobile it becomes an overlay drawer with hamburger topbar and backdrop.
- The dashboard is split into five focused pages, each with its own route and sidebar entry: Overview (`/`, KPIs + monthly/cumulative charts), Production (`/production`), Finances (`/finance`), Grid & Energy (`/energy`) and Comparisons (`/compare`). The year filter moved from the old header into a page header on each dashboard page. Pages only render their own charts, so they load less work per view; all data still comes from the single `/api/summary` call.

## [2.3.3] - 2026-07-20
### Changed
- All date fields now enforce the dd.mm.yyyy format regardless of browser or OS locale: native `<input type="date">` is replaced by a masked text field with a calendar popup (day/month/year drill-down, week starts Monday). Typed dates are validated (e.g. 31.02. is rejected) and normalized on blur; values are still submitted as ISO (yyyy-mm-dd), so the API is unchanged.

## [2.3.2] - 2026-05-30
### Changed
- Dashboard KPI "Effective electricity price" now displays per-kWh prices in subunits where the currency has one (CHF -> Rp, EUR -> ct, USD -> ¢, GBP -> p), e.g. `14.5 Rp/kWh` instead of `0.145 CHF/kWh`. The info tooltip's comparison value uses the same unit. Currencies without a configured subunit keep the previous `0.145 CHF/kWh` format.

## [2.3.1] - 2026-05-26
### Fixed
- `mcp_server`: tool schemas now reflect the real parameter signatures. The previous `_safe` decorator wrapped each tool without `functools.wraps`, so FastMCP introspected `(*args, **kwargs)` instead of the actual arguments and every tool call from an MCP host failed with a Pydantic validation error.

## [2.3.0] - 2026-05-22
### Added
- API tokens (`Settings -> API tokens`): admins can create role-scoped bearer tokens for external tools. The raw token is shown exactly once; only a SHA-256 hash is persisted. Tokens carry their own role and authenticate `/api/*` via `Authorization: Bearer <token>`.
- `GET /api/settings` returns plant settings (kwp, price_per_kwh, currency, timezone, start_date, sync_source, auto_sync_on_open, entries_page_size).
- `mcp_server/`: standalone MCP server (`solar-tracker-mcp`) that wraps the full REST API as 26 tools and 4 guided prompts (`import_electricity_invoice`, `import_investment_receipt`, `yearly_report`, `sync_missing_days`). Lets MCP-aware hosts (Claude Desktop, Claude Code) read every metric and write every input - including importing electricity invoices straight from a PDF.

## [2.2.1] - 2026-05-07
### Changed
- Instance heartbeat telemetry now posts to Umami instead of PostHog. The `posthog` Python dependency is dropped (heartbeats use stdlib only).

## [2.2.0] - 2026-05-06
### Added
- Fronius Solar.web integration: pulls daily PV production from the Solar.web cloud API and writes it into `daily_production` with `source="solarweb"`. Configurable via `SOLARWEB_ACCESS_KEY_ID` / `SOLARWEB_ACCESS_KEY_VALUE` (Premium account required); `SOLARWEB_PV_SYSTEM_ID` is auto-resolved when exactly one system is linked to the account.
- `POST /api/sync/solarweb` endpoint (admin-only).
- `scripts/sync_solarweb.py` CLI for manual or cron-based syncs (`--days N`, `--from`, `--to`, `--list-systems`, `--dry-run`).
- Settings > Sync: unified "Datensynchronisation" card with a data-source dropdown (Home Assistant / Fronius Solar.web). The choice persists in the `sync_source` setting and is honored by both the manual sync button and the dashboard auto-sync. Sources that are not configured in `.env` are still listed but greyed out so the picker stays self-explanatory.

### Changed
- Disabled buttons now have a clear visual state (greyed out, not-allowed cursor) instead of looking identical to enabled buttons.
- Settings > Production: the "Last 30 entries" list is replaced with a fully paginated table. Footer adds a per-page selector (25 / 50 / 100 / All) and prev/next navigation; the chosen page size persists in the `entries_page_size` setting. The full production history is now available in the UI without resorting to API calls or the database.
- Settings > Production: entries are visually grouped per month with a sticky month header (e.g. "April 2026 ... 1,857 kWh") that floats below the navbar while scrolling, so it is always clear which month the rows belong to. Headers also show the month total in kWh.

## [2.1.0] - 2026-05-03
### Added
- User accounts with two roles: `admin` (full access) and `readonly` (dashboard + GET APIs only). Read-only users have no access to the Settings page.
- Login screen and session-based auth with signed cookies; 30-day sliding window (each authenticated request re-issues the cookie, so active users never get logged out within the window; 30 days of inactivity expires the cookie). HTTP Basic Auth is honored on `/api/*` for scripted read-only access.
- "Users" tab in Settings (admin-only) to create, edit, and delete accounts.
- Zero-config behavior preserved: a fresh install seeds a single `admin` user without a password and auto-logs in like before. Setting any password (or adding a second user) switches the platform to normal login.

- `scripts/manage_users.py` CLI for offline user management and lockout recovery (`list`, `add`, `set-password`, `clear-password`, `set-role`, `delete`, `reset-admin`).
- `docs/COOKBOOK.md` with copy-pasteable recipes for user management, lockout recovery, backups, upgrades, telemetry, logs, and factory reset.

### Security
- Passwords hashed with PBKDF2-HMAC-SHA256 (200k iterations, stdlib only). Session secret read from `FLASK_SECRET_KEY` or auto-generated and stored in the settings table.
- Last admin cannot be demoted or deleted; users cannot delete their own account.
- `POST /api/users` requires a non-empty password. Creating a passwordless user via the web would have been a guaranteed lockout (a second passwordless user disables auto-login while no one can sign in). The CLI keeps the passwordless option for legitimate recovery.
- Lockout guard 2: while the calling admin still has no password (zero-config auto-login state), creating users is blocked - otherwise a second user would disable auto-login and the admin would be unreachable. The Users tab shows a warning banner nudging the admin to set their own password first.
- Lockout guard 3: a passwordless admin is only allowed as the sole user (zero-config auto-login mode). `PUT /api/users/<id>` refuses to clear an admin's password while other users exist, and refuses to promote a passwordless user to admin without supplying a password in the same call. The Users tab now exposes a "Remove password" toggle on the edit row so a sole admin who set a password by mistake can revert to the auto-login state.
- Self-edit confirmations: when an admin removes their own password or demotes their own admin role, a confirm dialog spells out the consequence (auto-login required next session / loss of settings access on next reload).
- Password confirmation field on user creation and edit: the request is only sent when both fields match, otherwise the form shows a localized "Passwords do not match" toast and does nothing.
- Users tab: the table is constrained to a tighter width so the four columns no longer sprawl across the page on wide screens.
- Backend error responses for `/api/users` switched to machine-readable codes (`invalid_username`, `password_required`, `username_taken`, `cannot_delete_last_admin`, `would_lock_platform`, ...) which the frontend translates per locale, so error toasts no longer leak German into other languages.

## [2.0.4] - 2026-04-28
### Fixed
- Empty Changelog modal on Docker builds by including `CHANGELOG.md` in the image (was excluded by the `*.md` rule in `.dockerignore`).

## [2.0.3] - 2026-04-27
### Added
- Optional auto-sync of the last 3 months when opening the dashboard, toggled in the new "General" card under Sync settings.

### Changed
- Reduce default sync window in the manual Home Assistant sync form from 6 to 3 months.

## [2.0.2] - 2026-04-27
### Added
- Anonymous instance telemetry (daily heartbeat with version and a random instance ID, opt out with `TELEMETRY_ENABLED=false`) and PostHog analytics on the docs site.

### Changed
- Switch README version badge from releases to latest tag.

## [2.0.1] - 2026-04-27
### Added
- Bright and dark logo variants with theme-based swap and centered hero logo on the docs site.
- Logo source files (Pixelmator documents and PNG masters) under `assets/`.

### Changed
- Make logo background transparent and switch the docs site header to solid white in light mode for a seamless logo blend.
- Update dark logo variant.

### Fixed
- Theme-based brand logo swap in the app header (raise selector specificity so only one variant renders).

## [2.0.0] - 2026-04-26
### Added
- User-configurable currency setting.

### Changed
- Replace SVG logo with new square PNG branding.
- Format amounts per currency and numbers per language.
- Rename `amount_chf` column to `amount` for currency-agnostic storage.

## [1.8.1] - 2026-04-26
### Added
- GitHub Pages landing site under `docs/` with DE/EN toggle, light/dark theme, screenshot slider, llms.txt, robots.txt, sitemap.xml, manifest.webmanifest, 404 page and SoftwareApplication JSON-LD.
- README badges, logo and screenshot showcase.
- Dashboard and settings screenshots (12 PNG + 12 WebP variants).

### Changed
- Convert slider screenshots to WebP for a 79% smaller payload (6.6 MB to 1.4 MB) with PNG fallback.
- Harden the changelog markdown link parser against `javascript:` URLs and rebuild settings edit-row inputs without unescaped `innerHTML`; document the missing authentication explicitly in the README.
- Refresh README to v1.8.0 feature set: 14 charts, three KPI groups, realistic Docker tag examples, `FLASK_HOST` documented, project page link, Help section.
- Switch the commit-activity badge to yearly granularity.

### Removed
- Maintainer-only "Releasing a new version" section from the README.

## [1.8.0] - 2026-04-25
### Added
- Effective electricity price KPI.
- Info popover on Payback KPI with total runtime.

## [1.7.0] - 2026-04-23
### Added
- Inline row editing in Anlagekosten, Stromkosten and Produktion tables.
- Info popover on Self-consumption rate KPI explaining the calculation.

### Changed
- Polish scrollbar, form spacing and toast messages.

## [1.6.0] - 2026-04-23
### Added
- KPI info popover and Savings vs. no PV chart.

### Changed
- Make header sticky and move year filter into it.
- Scope Self-consumption & Grid KPIs to selected year.
- Normalize dash typography to ASCII hyphens.

## [1.5.1] - 2026-04-23
### Changed
- Move HA sync status into toast and auto-reload the page on success.
- Rename Home Assistant tab to Synchronisation to allow additional sync sources.
- Tint success/error toasts in light green/red and support an optional subtext line.
- Polish modal close icon to a Lucide SVG X for optical centering.
- Polish Saved confirmation by dropping the trailing period.

### Fixed
- Restore missing [1.4.1] changelog header and add a release.sh guard that verifies every tag has a matching entry.

## [1.5.0] - 2026-04-23
### Added
- System theme mode as default, cycling system/light/dark.
- Toast notifications replacing alert() in settings.
- Changelog modal and mobile hamburger nav menu.
- Light/dark theme toggle with persistence.

### Fixed
- Chart resize via `min-width: 0` on cards, removing full-reload resize handler.

## [1.4.1] - 2026-04-21
### Changed
- Reload page automatically after successful HA sync (1.5 s delay to show result message).
- Polish language switcher to always redirect to dashboard and set uniform KPI tile min-height.

### Fixed
- KPI tile heights are now uniform across all groups by measuring the tallest tile.

## [1.4.0] - 2026-04-21
### Added
- i18n support with language switching and localized UI labels (de, en, fr, es, it).
- Tagesqualität donut chart showing daily production split into 6 quality buckets (red → green).
- Specific Yield chart (kWh/kWp per month) to track panel degradation over time.

### Changed
- Payback chart redesigned as yearly cumulative bars with forecast until investment is recovered.
- Year Comparison now highlights the current year in yellow, older years in blue, with correct z-order and lines that stop at data boundaries.

### Removed
- Bottom 5 Days card - values were always near zero and not useful.

## [1.3.5] - 2026-04-21
### Changed
- `scripts/release.sh` now runs `ruff check` and `pytest` before bumping/tagging, matching CI so broken releases are caught locally.

## [1.3.4] - 2026-04-21
### Fixed
- Ruff I001 import sorting in `ha_client.py` that broke CI on v1.3.3.

## [1.3.3] - 2026-04-21
### Fixed
- HA sync now assigns daily buckets to the correct local calendar day via a configurable `timezone` setting (dropdown in Anlagendaten, default `Europe/Zurich`), replacing the host-local `astimezone()` that mis-attributed days in UTC containers.

## [1.3.2] - 2026-04-20
### Changed
- Exclude `.claude/` from version control.
- Rename Manuelle Eingabe tab to Produktion.

### Fixed
- Settings tabs and form handlers no longer blocked by `script-src 'self'` CSP (inline script extracted to `static/js/settings.js`).
- All-years (Gesamt) target now uses per-month seasonal weights prorated from `start_date`, instead of flat 1/12 proration that inflated the target.

## [1.3.1] - 2026-04-19
### Fixed
- Test file import grouping to satisfy ruff 0.15 isort rules so CI
  passes on GitHub Actions.

## [1.3.0] - 2026-04-19
### Added
- `LICENSE` file (MIT).
- `requirements.lock.txt` with pinned exact versions; Dockerfile
  installs from the lock for reproducible builds.
- `pyproject.toml` with ruff config (line-length, select rules).
- `tests/test_metrics.py` - 21 unit tests covering `monthly_actual`,
  `monthly_targets`, `deviation_pct`, `self_consumption`,
  `financial_series`, `payback`, `monthly_flows`, `cumulative`,
  `rolling_avg` and `summary`.
- GitHub Actions `ci.yml` that runs ruff and pytest on push / PR.
- Chart.js and chartjs-chart-matrix are now bundled locally under
  `static/js/vendor/` instead of being loaded from jsdelivr; stricter
  CSP allows only self-hosted scripts.
- All dashboard canvases get `role="img"` and an `aria-label`
  describing the chart content for screen readers.

### Changed
- Flask app sets `Content-Security-Policy`, `X-Frame-Options: DENY`,
  `X-Content-Type-Options: nosniff` and `Referrer-Policy: same-origin`
  on every response.
- Global `:focus-visible` outline in the accent color so keyboard
  focus is always visible on the dark theme.

### Fixed
- `renderKpis` now HTML-escapes group titles, labels and class names
  before building the `innerHTML` string - defense in depth in case
  any of those ever become user-controlled.

## [1.2.1] - 2026-04-19
### Changed
- `seed_demo.py` now seeds a full dataset (commissioning date, price,
  plant costs, quarterly grid bills) so the app renders all KPIs and
  charts out of the box; idempotent on re-run.

### Fixed
- `db.set_target` no longer inserts duplicate generic monthly target
  rows when rerun, because SQLite's UNIQUE treats NULL as distinct.
- `seed_demo` seasonal daily kWh is now per-kWp so production scales
  realistically for any plant size.

## [1.2.0] - 2026-04-19
### Added
- SVG logo in the header brand and as browser favicon.

## [1.1.1] - 2026-04-19
### Fixed
- Per-period charts (Energieflüsse, Eigenverbrauchsquote, Finanzfluss)
  now honour the selected year instead of always showing all billing
  periods.

## [1.1.0] - 2026-04-19
### Added
- Footer showing the running app version (read from `VERSION`).
- Commissioning date setting in Anlagendaten: records, monthly
  targets and billing periods before this date are excluded from
  all KPIs and charts so pre-commissioning zeroes do not dilute
  averages and projections. The commissioning month is prorated
  from the configured day.
- Three new dashboard charts broken down per month: energy flows
  (self-consumed, exported, grid import), self-consumption ratio
  over time, financial flow (import cost, self-consumption savings,
  export credit). Quarterly bill data is prorated across months
  (exports by PV share, imports by day count).

### Changed
- Amortisation projection now uses yearly target × blended price
  (falls back to the historical daily average), with a sub-label
  showing the basis (Jahressoll or Verlauf).
- Future months are blank in deviation and cumulative target charts;
  monthly targets cap at today so there are no -100% bars for
  not-yet months.
- Anlagendaten form is a stacked key/value list with dividers, and
  the sync status message gets a small top margin so it no longer
  butts against the form.

### Fixed
- Settings page rendered narrower than the dashboard because `main`
  in the new flex column layout shrank to its content width; `main`
  now has `width: 100%` so both pages fill the same max-width.

## [1.0.2] - 2026-04-19
### Fixed
- HA sync returned a 500 when concurrent readers locked SQLite during
  per-day upserts; it now writes all days in a single transaction.

### Changed
- HA sync response and status text separate HA fetch time from DB
  write time so slow syncs can be attributed to the right side.
- Dashboard reloads on viewport width change so charts resize cleanly.

## [1.0.1] - 2026-04-19
### Fixed
- Worker crash on first boot when two gunicorn workers initialised the
  SQLite schema in parallel; app is now loaded with `--preload` and
  connections set `PRAGMA busy_timeout = 5000`.

## [1.0.0] - 2026-04-19

### Added
- Flask dashboard comparing actual vs. target solar yield with nine
  charts (monthly bars, deviation %, cumulative YTD, daily + 7-day
  rolling average, calendar heatmap, monthly distribution, year
  comparison, top/flop days, KPI tiles).
- Home Assistant sync over WebSocket using Long-Term Statistics
  (`recorder/statistics_during_period`).
- Manual day entry and monthly target management.
- Plant cost tracking with amortization chart and KPIs.
- Quarterly grid billing (import/export) with self-consumption metric
  and split revenue calculation (self-consumption savings vs. export
  credit vs. estimated fallback).
- "All time" (Gesamt) dashboard view.
- Dockerfile and docker compose setup, gunicorn runtime.
- GitHub Actions workflow that publishes multi-arch images to GHCR.

[Unreleased]: https://github.com/xenofex7/solar-tracker/compare/v2.7.2...HEAD
[1.0.0]: https://github.com/xenofex7/solar-tracker/releases/tag/v1.0.0
[1.0.1]: https://github.com/xenofex7/solar-tracker/releases/tag/v1.0.1
[1.0.2]: https://github.com/xenofex7/solar-tracker/releases/tag/v1.0.2
[1.1.0]: https://github.com/xenofex7/solar-tracker/releases/tag/v1.1.0
[1.1.1]: https://github.com/xenofex7/solar-tracker/releases/tag/v1.1.1
[1.2.0]: https://github.com/xenofex7/solar-tracker/releases/tag/v1.2.0
[1.2.1]: https://github.com/xenofex7/solar-tracker/releases/tag/v1.2.1
[1.3.0]: https://github.com/xenofex7/solar-tracker/releases/tag/v1.3.0
[1.3.1]: https://github.com/xenofex7/solar-tracker/releases/tag/v1.3.1
[1.3.2]: https://github.com/xenofex7/solar-tracker/releases/tag/v1.3.2
[1.3.3]: https://github.com/xenofex7/solar-tracker/releases/tag/v1.3.3
[1.3.4]: https://github.com/xenofex7/solar-tracker/releases/tag/v1.3.4
[1.3.5]: https://github.com/xenofex7/solar-tracker/releases/tag/v1.3.5
[1.4.0]: https://github.com/xenofex7/solar-tracker/releases/tag/v1.4.0
[1.4.1]: https://github.com/xenofex7/solar-tracker/releases/tag/v1.4.1
[1.5.0]: https://github.com/xenofex7/solar-tracker/releases/tag/v1.5.0
[1.5.1]: https://github.com/xenofex7/solar-tracker/releases/tag/v1.5.1
[1.6.0]: https://github.com/xenofex7/solar-tracker/releases/tag/v1.6.0
[1.7.0]: https://github.com/xenofex7/solar-tracker/releases/tag/v1.7.0
[1.8.0]: https://github.com/xenofex7/solar-tracker/releases/tag/v1.8.0
[1.8.1]: https://github.com/xenofex7/solar-tracker/releases/tag/v1.8.1
[2.0.0]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.0.0
[2.0.1]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.0.1
[2.0.2]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.0.2
[2.0.3]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.0.3
[2.0.4]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.0.4
[2.1.0]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.1.0
[2.2.0]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.2.0
[2.2.1]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.2.1
[2.3.0]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.3.0
[2.3.1]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.3.1
[2.3.2]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.3.2
[2.3.3]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.3.3
[2.4.0]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.4.0
[2.5.0]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.5.0
[2.5.1]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.5.1
[2.5.2]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.5.2
[2.5.3]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.5.3
[2.5.4]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.5.4
[2.6.0]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.6.0
[2.6.1]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.6.1
[2.6.2]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.6.2
[2.6.3]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.6.3
[2.6.4]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.6.4
[2.6.5]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.6.5
[2.6.6]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.6.6
[2.7.0]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.7.0
[2.7.1]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.7.1
[2.7.2]: https://github.com/xenofex7/solar-tracker/releases/tag/v2.7.2
