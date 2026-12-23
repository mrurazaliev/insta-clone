---
status: approved
change: "001"
spec: changes/001-app-foundation/spec.md
created: 2026-12-23
---

# 001 — Plan

## Approach
Two programs in one repository: `backend` (Express, TypeScript, Prisma) and `web` (Next.js, TypeScript, Tailwind, shadcn/ui, RTK Query). Folders and naming follow the author's notes backend and task manager frontend; TypeScript settings follow the task manager backend. The backend comes first: error answers, body limit, one `/api/health` request that touches the database. Then the site: texts in two languages, menu, themes, and one shared `SectionScreen` that shows loading, empty and error states for all seven sections. Every AC gets a test before its code. Backend rules are tested with Vitest against the real local PostgreSQL, everything visible with Playwright against a production build.

## Decisions
- D1 — The browser calls `/api/*` on the site's address and Next.js passes it to the backend, so login cookies work on Render → [ADR-0001](../../docs/adr/0001-one-address-for-site-and-api.md).
- D2 — Language and theme live in cookies and pages are rendered per request, so the first paint is right and foreign scripts are refused → [ADR-0002](../../docs/adr/0002-render-pages-per-request.md).
- D3 — The backend is TypeScript with Prisma 7, and raw SQL only in its safe form, enforced by ESLint → [ADR-0003](../../docs/adr/0003-prisma-and-safe-raw-sql.md).
- D4 — RTK Query is the only data tool, shadcn/ui gives the basic components → [ADR-0004](../../docs/adr/0004-rtk-query-and-shadcn.md). Language and theme are a small `preferences` slice in the same store; its first values come from the cookies.
- D5 — Texts are flat dictionaries `en.ts` and `ru.ts` with `useT()`, as in the task manager. `ru` is typed by the keys of `en`, a test names any missing or empty text, and ESLint `react/jsx-no-literals` refuses text typed straight into JSX.
- D6 — Requests use `fetchBaseQuery` with a 10-second `timeout`, `refetchOnMountOrArgChange` and `refetchOnReconnect` with `setupListeners`. RTK Query does not repeat failed requests by itself, so the error is shown in time. The retry in the offline message uses the same signal as a returned connection, so it repeats every request of the open screen.
- D7 — The layout changes by CSS only, at Tailwind's own `md` (768 px) and `xl` (1280 px). Both menus read the same list, `sections.ts`.
- D8 — Language and theme are chosen in shadcn/ui `dropdown-menu` with radio items behind an icon button: keyboard and screen reader support comes with it. Only `button`, `skeleton` and `dropdown-menu` are added in this feature.
- D9 — The name «Instagram» is text in an open-licence script font (Grand Hotel, loaded by `next/font`), and the icon is our own SVG. No original logo files.
- D10 — Next.js `experimental.useOffline` is on, and menu links use `prefetch`. Without it, a menu click while offline replaces our site with the browser's own error page and breaks AC22. If the flag misbehaves, `prefetch` alone stays and the gap is reported.
- D11 — A page that breaks on purpose is needed to test AC28 and AC29. It is `broken/page.e2e.tsx`, and Next.js sees that extension only when `E2E=1`, so a normal build does not contain it.
- D12 — Versions: Next.js 16.5, React 19.3, Express 5.3, Prisma 7.10, Redux Toolkit 2.17, Tailwind 4.3, TypeScript 5, ESLint 9. TypeScript 7 is out, but `eslint-config-next` accepts only versions below 6.1.
- D13 — Colours keep the shadcn/ui names, each written once as `light-dark(…)`. The `dark:` variant is redefined to follow `data-theme` and, for "Device", the device; the usual `.dark` class would need a script before the first paint.
- D14 — The protection policy allows inline styles (`style-src 'unsafe-inline'`), because the menu library adds them. Scripts stay strict.

## Contracts
**`GET /api/health`** → `200 { "ok": true }` after `SELECT 1`; `503` when the database is down.

**Every error answer** has one shape, `{ "code": string, "message": string }`. The site chooses the text for the person by status or `code`; `message` is for developers.

| Status | code | When |
|---|---|---|
| 400 | `bad_request` | broken body or address |
| 404 | `not_found` | no such API address |
| 413 | `too_large` | body over 100 KB |
| 500 | `server_error` | anything unexpected; details only in the server log |
| 503 | `service_unavailable` | database is down |

**Request bodies** are always JSON, up to 100 KB. File uploads get their own rule in feature 005.

**Cookies**: `locale` = `en` or `ru`; `theme` = `light`, `dark` or `device`; one year, `Path=/`, `SameSite=Lax`. A missing or unknown value means `en` and `device`.

**For the next features (web)**
- `useT()` → `t('key')`; `useLocale()`, `useTheme()` → value and setter.
- `baseApi` — RTK Query for `/api`; a feature adds its requests with `baseApi.injectEndpoints` in `src/features/<feature>/api.ts`.
- `<SectionScreen section="search" />` — loading, error and empty state of one section. A feature replaces it on its own page.
- `<Skeleton />`, `<LoadError onRetry />`, `<EmptyState text action href />` — the same parts for other screens.
- Colours only through the shadcn/ui names: `background`, `foreground`, `primary`, `muted-foreground`, `border` and so on.

**Addresses**: `/`, `/search`, `/explore`, `/reels`, `/messages`, `/notifications`, `/profile`.

## Files
```
backend/
  prisma.config.ts
  prisma/     schema.prisma (no tables yet, they start in 002)
  src/        app.ts  server.ts  prisma.ts
    routes/health.routes.ts  controllers/health.controller.ts  services/health.service.ts
    middlewares/logger.ts  middlewares/errors.ts
  test/       lint  requests  health  serverError  (*.test.ts), tcpProxy.ts
web/
  src/proxy.ts
  src/app/    layout.tsx  providers.tsx  globals.css  icon.svg  not-found.tsx
    (main)/   layout.tsx  error.tsx  page.tsx  search|explore|reels|messages|notifications|profile/page.tsx
  components.json
  src/shared/ api/  layout/  lib/  store/  ui/
  test/       lint.test.ts  i18n.test.ts
  e2e/        one file per group of ACs
```

## Before the code (the user does this)
1. Say yes to installing the libraries and the Chromium browser for tests (about 150 MB).
2. Create the database `insta_clone` and the file `backend/.env` with `PORT=4000` and `DATABASE_URL=postgresql://…/insta_clone`. The password never goes into the chat or the repository. The agent may not write `.env*` files, so the README lists the variables instead of `.env.example`.
3. After T4, paste these fields into `workflow.config.json`:

```json
"packages": [
  { "name": "backend", "path": "backend", "commands": {
    "typecheck": "npm --prefix backend run typecheck",
    "lint": "npm --prefix backend run lint",
    "test": "npm --prefix backend test" } },
  { "name": "web", "path": "web", "commands": {
    "typecheck": "npm --prefix web run typecheck",
    "lint": "npm --prefix web run lint",
    "test": "npm --prefix web test",
    "e2e": "npm --prefix web run e2e" } }
]
```

## Tasks
Backend:
- [x] T1 — Backend project in TypeScript, `.gitignore`, README with how to run, ESLint rules against unsafe raw SQL · AC: 001-AC37 · files: .gitignore, README.md, backend/package.json, backend/tsconfig.json, backend/vitest.config.ts, backend/eslint.config.js, backend/test/lint.test.ts
- [x] T2 — Express app: request log, JSON body up to 100 KB, one shape for errors, unknown address · AC: 001-AC38, 001-AC39 · files: backend/src/app.ts, backend/src/server.ts, backend/src/middlewares/logger.ts, backend/src/middlewares/errors.ts, backend/test/requests.test.ts
- [x] T3 — Prisma client and `/api/health`; 503 while the database is down, 200 when it is back, no details in a 500 · AC: 001-AC30, 001-AC31, 001-AC40 · files: backend/prisma.config.ts, backend/prisma/schema.prisma, backend/src/prisma.ts, backend/package.json, backend/src/routes/health.routes.ts, backend/src/controllers/health.controller.ts, backend/src/services/health.service.ts, backend/src/middlewares/errors.ts, backend/src/app.ts, backend/test/health.test.ts, backend/test/serverError.test.ts, backend/test/tcpProxy.ts

Site:
- [x] T4 — Next.js project with Tailwind and shadcn/ui settings, type check and ESLint rules against ready-made HTML and untranslated text · AC: 001-AC36 · files: web/package.json, web/components.json, web/next.config.ts, web/tsconfig.json, web/eslint.config.mjs, web/vitest.config.ts, web/src/app/layout.tsx, web/src/app/(main)/page.tsx, web/src/app/globals.css, web/test/lint.test.ts
- [x] T5 — All texts of the spec in English and Russian, and the check that names a missing one · AC: 001-AC12 · files: web/src/shared/lib/i18n/en.ts, web/src/shared/lib/i18n/ru.ts, web/src/shared/lib/i18n/index.ts, web/src/shared/lib/i18n/missing-texts.ts, web/test/i18n.test.ts
- [x] T6 — Playwright setup, seven pages, menu from one list, current section marked, tab title · AC: 001-AC1, 001-AC2, 001-AC3 · files: web/playwright.config.ts, web/e2e/menu.spec.ts, web/src/app/layout.tsx, web/src/app/icon.svg, web/src/app/(main)/layout.tsx, web/src/app/(main)/page.tsx, web/src/app/(main)/*/page.tsx, web/src/shared/layout/app-shell.tsx, web/src/shared/layout/nav-link.tsx, web/src/shared/layout/sections.ts
- [x] T7 — Language switcher, `locale` cookie, right language in the first HTML · AC: 001-AC9, 001-AC10, 001-AC11 · files: web/src/shared/lib/cookies.ts, web/src/shared/lib/i18n/index.ts, web/src/shared/store/store.ts, web/src/shared/store/hooks.ts, web/src/shared/store/preferences-slice.ts, web/src/shared/ui/button.tsx, web/src/shared/ui/dropdown-menu.tsx, web/src/shared/ui/language-switcher.tsx, web/src/app/layout.tsx, web/src/app/providers.tsx, web/e2e/language.spec.ts
- [x] T8 — Colour tokens, theme switcher, `theme` cookie, right theme in the first paint · AC: 001-AC13, 001-AC14, 001-AC15 · files: web/src/app/globals.css, web/src/shared/lib/theme.ts, web/src/shared/store/preferences-slice.ts, web/src/shared/ui/theme-switcher.tsx, web/src/app/layout.tsx, web/src/app/providers.tsx, web/e2e/theme.spec.ts
- [x] T9 — Three menu layouts by width, logo and name, a name for every icon · AC: 001-AC4, 001-AC5, 001-AC6, 001-AC8 · files: web/src/shared/layout/app-shell.tsx, web/src/shared/layout/nav-link.tsx, web/src/shared/ui/logo.tsx, web/e2e/layout.spec.ts
- [x] T10 — `SectionScreen`: skeleton, empty state with button, load error with retry, 10-second limit · AC: 001-AC17, 001-AC18, 001-AC19, 001-AC20, 001-AC21 · files: web/next.config.ts, web/src/shared/api/base-api.ts, web/src/shared/api/health-api.ts, web/src/shared/store/store.ts, web/src/shared/ui/section-screen.tsx, web/src/shared/ui/skeleton.tsx, web/src/shared/ui/load-error.tsx, web/src/shared/ui/empty-state.tsx, web/src/app/providers.tsx, web/src/app/(main)/page.tsx, web/src/app/(main)/*/page.tsx, web/e2e/section.spec.ts
- [x] T11 — "No internet connection" message over the screen, retry, return by itself · AC: 001-AC22, 001-AC23, 001-AC24, 001-AC25 · files: web/next.config.ts, web/src/shared/lib/use-online.ts, web/src/shared/layout/offline-banner.tsx, web/src/app/providers.tsx, web/e2e/offline.spec.ts
- [x] T12 — "Page not found" and "Something went wrong" screens · AC: 001-AC26, 001-AC27, 001-AC28, 001-AC29 · files: web/next.config.ts, web/src/app/not-found.tsx, web/src/app/(main)/error.tsx, web/src/app/(main)/broken/page.e2e.tsx, web/e2e/broken.spec.ts
- [x] T13 — Browser protection: Content-Security-Policy with a nonce, no framing · AC: 001-AC32, 001-AC33, 001-AC34, 001-AC35 · files: web/src/proxy.ts, web/e2e/protection.spec.ts
- [x] T14 — Sweep over all finished screens: no sideways scroll, readable text in both themes · AC: 001-AC7, 001-AC16 · files: web/e2e/sweep.spec.ts, web/e2e/contrast.ts, web/src/app/globals.css

## Coverage matrix
| AC | Task | Proven by |
|---|---|---|
| 001-AC1 | T6 | e2e test `[001-AC1]`: from each section, click every other one |
| 001-AC2 | T6 | e2e test `[001-AC2]`: tab title in each section |
| 001-AC3 | T6 | e2e test `[001-AC3]`: exactly one item is marked, and it is the open section |
| 001-AC4 | T9 | e2e test `[001-AC4]` at 360 and 767 px: places, order, no labels; screenshot |
| 001-AC5 | T9 | e2e test `[001-AC5]` at 768 and 1279 px; screenshot |
| 001-AC6 | T9 | e2e test `[001-AC6]` at 1280 and 1920 px; screenshot |
| 001-AC7 | T14 | e2e test `[001-AC7]`: 8 widths from 360 to 1920 px, all sections, both languages |
| 001-AC8 | T9 | e2e test `[001-AC8]`: tooltip and accessible name in both languages |
| 001-AC9 | T7 | e2e test `[001-AC9]`: browsers set to Russian and German get English |
| 001-AC10 | T7 | e2e test `[001-AC10]`: all texts change, the page is not reloaded |
| 001-AC11 | T7 | e2e test `[001-AC11]`: first HTML is Russian with JavaScript off |
| 001-AC12 | T5 | unit test `[001-AC12]`: a removed text is named; the real dictionaries are complete |
| 001-AC13 | T8 | e2e test `[001-AC13]`: no choice and "Device", on light and dark devices |
| 001-AC14 | T8 | e2e test `[001-AC14]`: three choices change the colours without a reload |
| 001-AC15 | T8 | e2e test `[001-AC15]`: chosen theme with JavaScript off, against the device theme |
| 001-AC16 | T14 | e2e test `[001-AC16]`: contrast of every visible text on all screens, both themes |
| 001-AC17 | T10 | e2e test `[001-AC17]`: the answer is held back, skeleton is shown, empty text is not |
| 001-AC18 | T10 | e2e test `[001-AC18]`: real backend, 7 sections, both languages |
| 001-AC19 | T10 | e2e test `[001-AC19]`: each button opens the section from the table |
| 001-AC20 | T10 | e2e test `[001-AC20]`: no connection to the server, error answer, no answer for 10 seconds; menu works |
| 001-AC21 | T10 | e2e test `[001-AC21]`: error, then an answer, no reload |
| 001-AC22 | T11 | e2e test `[001-AC22]`: offline, content stays, also after a menu click |
| 001-AC23 | T11 | e2e test `[001-AC23]`: retry sends the request; still offline, content and message stay |
| 001-AC24 | T11 | e2e test `[001-AC24]`: the message goes away by itself |
| 001-AC25 | T11 | e2e test `[001-AC25]`: a failed section loads by itself |
| 001-AC26 | T12 | e2e test `[001-AC26]`: status 404, text and button in both languages |
| 001-AC27 | T12 | e2e test `[001-AC27]`: the button opens Home |
| 001-AC28 | T12 | e2e test `[001-AC28]`: a broken page inside a working menu |
| 001-AC29 | T12 | e2e test `[001-AC29]`: retry shows the page again, no reload |
| 001-AC30 | T3 | integration test `[001-AC30]`: database is down from the start, and cut after a working request; both give 503 |
| 001-AC31 | T3 | integration test `[001-AC31]`: connection is back, 200 from the same server process |
| 001-AC32 | T13 | e2e test `[001-AC32]`: an inserted inline script does not run |
| 001-AC33 | T13 | e2e test `[001-AC33]`: a script from another address is not requested |
| 001-AC34 | T13 | e2e test `[001-AC34]`: a click on a `javascript:` link runs nothing |
| 001-AC35 | T13 | e2e test `[001-AC35]`: a page on another address cannot show the site in a frame |
| 001-AC36 | T4 | unit test `[001-AC36]`: ESLint reports the line of each forbidden way |
| 001-AC37 | T1 | unit test `[001-AC37]`: ESLint reports the unsafe Prisma methods and a ready string, and accepts a tagged `$queryRaw` |
| 001-AC38 | T2 | integration test `[001-AC38]`: 100 KB is accepted, one byte more gets 413 |
| 001-AC39 | T2 | integration test `[001-AC39]`: broken JSON gets 400, the next request is answered |
| 001-AC40 | T3 | integration test `[001-AC40]`: an error holding SQL, a path and a setting; none of them in the answer |

## Risks
- `experimental.useOffline` may change or misbehave → fallback in D10, caught by the AC22 test.
- Production builds of the site need internet for the font. Without it the build fails and says so.
- An `E2E=1` build contains the page that breaks on purpose → Render must build without that variable; the README says so.
- Prisma 7 has not been tried here yet. T3 starts with a small trial: generate without tables, connect, lose the connection. If it fails, we use 6.19: a trial of it generated the client without tables and reported a database that is down.
- Prisma 7 may report a lost connection in several ways → the AC30 test covers "down from the start" and "cut while working", with a 5-second connection limit (`connectionTimeoutMillis`), and T3 turns each into 503.
- shadcn/ui's grey text on a grey background can fall below 4.5 : 1 → our own colour values, caught by the AC16 test.
- Tests need a running local PostgreSQL. They only run `SELECT 1`; feature 002 adds a separate test database before anything is written.
- `/profile` and other section addresses may clash with usernames in addresses → feature 002 reserves these words.
- `check.mjs analyze 001` is not OK: 9 lines say that R-087, R-088 and R-092 are not in `tz/TZ.md`. They are in the approved `tz/changes/CR-001.md`, which the plugin does not read. Nothing else is reported. The fix belongs in the plugin, not here.
- 14 tasks before a deadline on 26 December. Feature 002 and the teammate's features wait for this one, so nothing outside the ACs is added here.

## Log
- 2026-12-23 — created.
- 2026-12-23 — the author chose Prisma instead of `pg`, shadcn/ui, and RTK Query. RTK Query replaces axios, TanStack Query and zustand.
- 2026-12-23 — the author chose TypeScript for the backend and Prisma 7.
- 2026-12-23 — implemented. T3 and T10 were closed last, once `backend/.env` existed: 001-AC31 and 001-AC18 need a working database. Files added beyond the plan: `.gitattributes`, `backend/tsconfig.build.json`, `backend/src/middlewares/databaseDown.ts`, `web/src/shared/lib/use-theme.ts`, `web/src/shared/lib/i18n/use-t.ts`, `web/src/shared/ui/message.tsx`.
