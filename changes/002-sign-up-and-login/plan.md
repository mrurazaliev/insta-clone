---
status: approved
change: "002"
spec: changes/002-sign-up-and-login/spec.md
created: 2026-12-23
---

# 002 — Plan

## Approach
The backend comes first: tables `Account` and `Session`, registration, login, logout, one's own account, and the limits. Everything except health, login and registration is closed by default, so the next features get login for free. Then the site: the browser tests move to a test database with their own accounts, the login and registration screens appear, the sections close for guests, and the menu «Ещё» replaces the two icons. Every AC gets a test before its code: rules and protection with Vitest against a real PostgreSQL, everything visible with Playwright against a production build. Code follows feature 001 and the author's samples: routes → controllers → services in the backend, `features/auth` with React Hook Form and Zod on the site.

## Decisions
- D1 — A session is a random number in an HttpOnly cookie and a hashed row in the database, not JWT; passwords are argon2id → [ADR-0005](../../docs/adr/0005-sessions-in-the-database.md).
- D2 — The backend is closed by default; `proxy.ts` checks the first page, and each section's own request checks the moves → [ADR-0006](../../docs/adr/0006-login-is-checked-in-two-places.md).
- D3 — Limits live in memory; the visitor's address is read only from trusted proxies → [ADR-0007](../../docs/adr/0007-limits-in-memory-and-the-visitors-address.md).
- D4 — Zod checks the fields, as the author decided: one schema in the backend, one on the site. The two packages share no code, so both schemas are tested with the same list of good and bad values. The backend answers a broken field with a plain `bad_request`: only someone who skips the form can get it.
- D5 — A request that changes something is refused when it comes from another site. The browser says where it comes from in `Sec-Fetch-Site`; for a browser without it, `Origin` is compared with the site's address. No CSRF token is needed, and login and registration are covered too.
- D6 — `Prisma` gets a global `omit` for `passwordHash` and `email`. They come out of the database only where a query asks for them by name, so a later feature cannot leak them by accident (R-054).
- D7 — A try takes its place in `AttemptLimit` before the password is checked and gives it back if the password was right. A burst of requests therefore cannot check more passwords than the limit allows. For a login nobody has, the same argon2 check runs against a ready hash.
- D8 — The backend sets the cookies `locale` and `theme` from the account in every answer about it. The browser always remembers the account's last choice, which gives the right language after logging out and when the backend is down.
- D9 — After login, registration and logout the browser opens the next page anew (`location.assign`) instead of a soft move. Nothing of the previous person stays in memory, and the server sends the right language at once.
- D10 — `GET /api/account` replaces `/api/health` as the request every empty section makes. It answers three questions in one request: does the server work, is the session alive, and who is this. `/api/health` stays for monitoring. If a later request fails while there is internet, the error replaces the empty section (002-AC33); without internet the screen stays as it is (001-AC22).
- D11 — The error about language, theme or logout is shown inside the menu «Ещё», which opens again if it was closed. No library for pop-up messages is added.
- D12 — New libraries. Backend: `zod`, `argon2`, `express-rate-limit`. Site: `zod`, `react-hook-form`, `@hookform/resolvers`. All but `express-rate-limit` are already in the author's other projects.
- D13 — Tests write to their own database, `insta_clone_test`. Its address is made from `DATABASE_URL` by adding `_test` to the name, so `.env` does not change and the working database is never touched. In the browser tests every test has its own account and its own visitor address, so the real limits stay on.

## Contracts
**Open to guests**: `GET /api/health`, `POST /api/auth/register`, `POST /api/auth/login`. Everything else needs a session.

| Request | Body | Good answer |
|---|---|---|
| `POST /api/auth/register` | `email, username, password, locale, theme` | `201` account, new session |
| `POST /api/auth/login` | `login, password` | `200` account, new session |
| `POST /api/auth/logout` | — | `204`, the session is deleted |
| `GET /api/account` | — | `200` account, the session is 30 days longer |
| `PATCH /api/account` | `locale` and/or `theme` | `200` account |

An account in an answer is always exactly `{ "username", "locale", "theme" }`.

**New error answers**, the same shape as in 001, `{ code, message }`:

| Status | code | Extra | When |
|---|---|---|---|
| 401 | `login_required` | | no session, or it has ended |
| 401 | `wrong_credentials` | | wrong login or password |
| 403 | `forbidden` | | the request comes from another site |
| 409 | `taken` | `fields: ["email", "username"]` | one or both are taken |
| 429 | `too_many_attempts` | `minutes`, rounded up | login is closed |
| 429 | `too_many_requests` | | any other limit |

**Tables**
```prisma
enum Locale { en ru }
enum Theme { light dark device }

model Account {
  id           String    @id @default(uuid(7))
  email        String    @unique // lower case
  username     String    @unique // lower case
  passwordHash String
  locale       Locale
  theme        Theme
  createdAt    DateTime  @default(now())
  sessions     Session[]
}

model Session {
  tokenHash String   @id
  accountId String
  account   Account  @relation(fields: [accountId], references: [id], onDelete: Cascade)
  expiresAt DateTime

  @@index([accountId])
}
```

**Settings**: `TRUST_PROXY` — how many proxies in front of the backend add the visitor's address, `0` by default.

**For the next features (backend)**
- A route added in `app.ts` after `requireAccount` is closed to guests; `req.account` is `{ id, username, locale, theme }` and the only source of the author.
- `sendError(res, code, extra?)` for every error answer.
- The two common limits already cover every route; a feature adds only its own, such as likes.

**For the next features (site)**
- `useGetAccountQuery()` — one's own account. A section with data makes its own request instead of `SectionScreen`.
- "Login required" is handled in `base-api.ts` for every request; a feature does nothing about it.
- `<LoadError error onRetry />` chooses between the load error and "too many requests".
- `<TextField />` — label, input and error of one field.
- `closedPaths` in `proxy.ts` — add a page there if it is not a menu section and is only for people who are logged in.

**Addresses**: `/login`, `/register`, both with an optional `?next=/reels`.

## Files
```
backend/
  prisma/schema.prisma, prisma/migrations/…
  src/  app.ts  prisma.ts
    routes/       auth.routes.ts  account.routes.ts
    controllers/  auth.controller.ts  account.controller.ts
    services/     auth.service.ts  account.service.ts  session.service.ts
    middlewares/  sameSite.ts  requireAccount.ts  limits.ts  errors.ts
    lib/          passwords.ts  attemptLimit.ts  sessionCookie.ts
    validation/   auth.schema.ts  account.schema.ts  reservedUsernames.ts
  test/ testDatabase.ts  globalSetup.ts  setup.ts  helpers.ts  server.ts  *.test.ts
web/
  src/proxy.ts
  src/app/(auth)/ layout.tsx  login/page.tsx  register/page.tsx
  src/features/auth/ api.ts  schema.ts  next-path.ts  components/login-form|register-form|form-error.tsx
  src/shared/ api/account-api.ts  layout/more-menu.tsx
              ui/text-field|password-field|language-options|theme-options.tsx
  e2e/  fixtures.ts  silent-server.mjs  auth-screens|register|login|form-errors|guest|session|more-menu|preferences.spec.ts
```

## Before the code (the user does this)
1. By approving the plan, say yes to installing the libraries of D12, to creating the database `insta_clone_test` on this computer, and to adding the two new tables to `insta_clone`.
2. PostgreSQL must be running, and the user in `DATABASE_URL` must be allowed to create databases.
3. Nothing in `backend/.env` or `workflow.config.json` changes.

## Tasks
Backend:
- [x] T1 — Test database made by itself before the tests, tables `Account` and `Session` with the migration, global `omit` · AC: 002-AC18 · files: backend/package.json, backend/prisma/schema.prisma, backend/prisma/migrations/, backend/src/prisma.ts, backend/vitest.config.ts, backend/test/testDatabase.ts, backend/test/globalSetup.ts, backend/test/setup.ts, backend/test/helpers.ts, README.md
- [x] T2 — Requests from another site are refused, answers are never kept by the browser, visitor's address through `TRUST_PROXY`, 600 requests a minute per address · AC: 002-AC53, 002-AC62, 002-AC65 · files: backend/src/app.ts, backend/src/middlewares/sameSite.ts, backend/src/middlewares/limits.ts, backend/src/middlewares/errors.ts, backend/test/sameSite.test.ts, backend/test/limits.test.ts, README.md
- [ ] T3 — Registration: field rules, reserved names, taken email and name, argon2id · AC: 002-AC11, 002-AC14, 002-AC15, 002-AC16, 002-AC17, 002-AC18, 002-AC19, 002-AC20, 002-AC75 · files: backend/src/app.ts, backend/src/routes/auth.routes.ts, backend/src/controllers/auth.controller.ts, backend/src/services/auth.service.ts, backend/src/lib/passwords.ts, backend/src/validation/auth.schema.ts, backend/src/validation/reservedUsernames.ts, backend/src/middlewares/errors.ts, backend/test/register.test.ts
- [ ] T4 — Session, given at registration: random number, cookie, hash in the database, 30 days that start again, everything closed by default, `GET /api/account` · AC: 002-AC11, 002-AC26, 002-AC27, 002-AC49, 002-AC51, 002-AC52 · files: backend/src/app.ts, backend/src/services/session.service.ts, backend/src/lib/sessionCookie.ts, backend/src/middlewares/requireAccount.ts, backend/src/routes/account.routes.ts, backend/src/controllers/account.controller.ts, backend/src/controllers/auth.controller.ts, backend/test/session.test.ts, backend/test/requests.test.ts
- [ ] T5 — Login by email or username, the same answer and the same work for an unknown account, logout on one device, nothing secret in the log · AC: 002-AC6, 002-AC21, 002-AC22, 002-AC23, 002-AC28, 002-AC29, 002-AC30, 002-AC70, 002-AC76 · files: backend/src/routes/auth.routes.ts, backend/src/controllers/auth.controller.ts, backend/src/services/auth.service.ts, backend/src/lib/passwords.ts, backend/src/app.ts, backend/test/login.test.ts, backend/test/log.test.ts
- [ ] T6 — `AttemptLimit`: 5 wrong passwords per login, 20 per address, 20 new accounts an hour · AC: 002-AC56, 002-AC57, 002-AC58, 002-AC59, 002-AC60, 002-AC61, 002-AC62, 002-AC63, 002-AC67, 002-AC74 · files: backend/src/lib/attemptLimit.ts, backend/src/services/auth.service.ts, backend/src/controllers/auth.controller.ts, backend/src/middlewares/errors.ts, backend/test/attemptLimit.test.ts, backend/test/loginLimits.test.ts
- [ ] T7 — `PATCH /api/account` for language and theme, 300 requests a minute per account · AC: 002-AC39, 002-AC54, 002-AC55, 002-AC64 · files: backend/src/app.ts, backend/src/routes/account.routes.ts, backend/src/controllers/account.controller.ts, backend/src/services/account.service.ts, backend/src/validation/account.schema.ts, backend/src/middlewares/limits.ts, backend/test/account.test.ts, backend/test/limits.test.ts

Site:
- [ ] T8 — Browser tests on the test database, each test with its own account and address; the specs of 001 use them; all texts of the spec in two languages · AC: 002-AC71 · files: backend/test/server.ts, web/playwright.config.ts, web/e2e/fixtures.ts, web/e2e/*.spec.ts, web/src/shared/lib/i18n/en.ts, web/src/shared/lib/i18n/ru.ts, web/test/i18n.test.ts
- [ ] T9 — Login and registration screens: name «Insta Clone», fields, show password, links, language and theme, «Нет интернета» without the button · AC: 002-AC7, 002-AC8, 002-AC9, 002-AC25, 002-AC71, 002-AC72 · files: web/package.json, web/src/app/(auth)/layout.tsx, web/src/app/(auth)/login/page.tsx, web/src/app/(auth)/register/page.tsx, web/src/features/auth/components/login-form.tsx, web/src/features/auth/components/register-form.tsx, web/src/shared/ui/text-field.tsx, web/src/shared/ui/password-field.tsx, web/src/shared/ui/logo.tsx, web/src/shared/layout/offline-banner.tsx, web/e2e/auth-screens.spec.ts
- [ ] T10 — Registration works: Zod rules under the fields, errors go away on typing, taken email and name, then inside · AC: 002-AC11, 002-AC12, 002-AC13, 002-AC15, 002-AC16, 002-AC17, 002-AC20 · files: web/src/features/auth/api.ts, web/src/features/auth/schema.ts, web/src/features/auth/components/register-form.tsx, web/test/auth-schema.test.ts, web/e2e/register.spec.ts
- [ ] T11 — Login works and opens the page the person wanted, never another site · AC: 002-AC3, 002-AC4, 002-AC21, 002-AC23, 002-AC24, 002-AC57 · files: web/src/features/auth/next-path.ts, web/src/features/auth/api.ts, web/src/features/auth/schema.ts, web/src/features/auth/components/login-form.tsx, web/src/features/auth/components/form-error.tsx, web/test/next-path.test.ts, web/e2e/login.spec.ts
- [ ] T12 — A form that was not sent: message, «Повторить», typed text stays, never sent twice, too many requests · AC: 002-AC44, 002-AC45, 002-AC46, 002-AC47, 002-AC63, 002-AC68 · files: web/src/features/auth/components/form-error.tsx, web/src/features/auth/components/login-form.tsx, web/src/features/auth/components/register-form.tsx, web/e2e/form-errors.spec.ts
- [ ] T13 — `proxy.ts` sends guests to login before anything is rendered; language and theme of the account from the first paint · AC: 002-AC1, 002-AC2, 002-AC5, 002-AC40, 002-AC41, 002-AC48, 002-AC50 · files: web/src/proxy.ts, web/src/app/layout.tsx, web/e2e/guest.spec.ts, web/e2e/session.spec.ts, web/e2e/preferences.spec.ts
- [ ] T14 — Sections ask for the account: ended session, server that cannot check it, too many requests · AC: 002-AC32, 002-AC33, 002-AC69, 002-AC73 · files: web/src/shared/api/base-api.ts, web/src/shared/api/account-api.ts, web/src/shared/api/health-api.ts, web/src/shared/ui/section-screen.tsx, web/src/shared/ui/load-error.tsx, web/playwright.config.ts, web/e2e/silent-server.mjs, web/e2e/session.spec.ts, web/e2e/section.spec.ts, web/e2e/offline.spec.ts, web/e2e/sweep.spec.ts
- [ ] T15 — Menu «Ещё» at three widths with name, language, theme and «Выйти»; logout, its errors and the button «Назад» · AC: 002-AC28, 002-AC31, 002-AC34, 002-AC35, 002-AC36, 002-AC37, 002-AC38, 002-AC42, 002-AC66 · files: web/src/shared/layout/more-menu.tsx, web/src/shared/layout/app-shell.tsx, web/src/shared/ui/language-options.tsx, web/src/shared/ui/theme-options.tsx, web/src/shared/ui/language-switcher.tsx, web/src/shared/ui/theme-switcher.tsx, web/src/shared/api/account-api.ts, web/e2e/more-menu.spec.ts, web/e2e/layout.spec.ts, web/e2e/language.spec.ts, web/e2e/theme.spec.ts
- [ ] T16 — Language and theme are saved in the account; a failed save returns the previous choice · AC: 002-AC39, 002-AC43 · files: web/src/shared/layout/more-menu.tsx, web/src/shared/api/account-api.ts, web/e2e/preferences.spec.ts
- [ ] T17 — Sweep over the new screens: width, contrast in both themes, protection from another site in a real browser; README · AC: 002-AC10, 002-AC53, 002-AC62 · files: web/e2e/sweep.spec.ts, web/e2e/protection.spec.ts, web/src/app/globals.css, README.md

## Coverage matrix
| AC | Task | Proven by |
|---|---|---|
| 002-AC1 | T13 | e2e test `[002-AC1]`: a guest opens each of the seven sections |
| 002-AC2 | T13 | e2e test `[002-AC2]`: the raw answer has no menu and no section text; without a cookie, with an ended session and with a made-up one |
| 002-AC3 | T11 | e2e test `[002-AC3]`: after login and after registration the wanted section opens; without one, Home |
| 002-AC4 | T11 | unit test `[002-AC4]`: `https://`, `//`, `/\`, a tab inside, `/.//`, `javascript:`; e2e test `[002-AC4]` for two of them |
| 002-AC5 | T13 | e2e test `[002-AC5]`: both screens open Home |
| 002-AC6 | T5 | integration test `[002-AC6]`: account, logout and an unknown address answer 401; health, login and registration do not |
| 002-AC7 | T9 | e2e test `[002-AC7]`: both links, `next` is kept |
| 002-AC8 | T9 | e2e test `[002-AC8]`: tab title, name on the screen, no visible «Instagram» or accessible name with it |
| 002-AC9 | T9 | e2e test `[002-AC9]`: language and theme change, the three fields keep their text |
| 002-AC10 | T17 | e2e test `[002-AC10]`: 8 widths from 360 to 1920 px, both screens with errors shown, both languages |
| 002-AC11 | T3, T4, T10 | integration test `[002-AC11]`: 201 and a working session; e2e test `[002-AC11]`: from the form to Home |
| 002-AC12 | T10 | unit test `[002-AC12]`: list of good and bad values; e2e test `[002-AC12]`: each text under its field, no request |
| 002-AC13 | T10 | e2e test `[002-AC13]`: own and server errors go away on typing, also while the value is still bad |
| 002-AC14 | T3 | integration test `[002-AC14]`: the same list of values straight to the server, 400 and no row |
| 002-AC15 | T3, T10 | integration test `[002-AC15]` with other letter size; e2e test `[002-AC15]`: text under the email |
| 002-AC16 | T3, T10 | integration test `[002-AC16]`: other letter size and every reserved name; e2e test `[002-AC16]`: text under the name |
| 002-AC17 | T3, T10 | integration and e2e test `[002-AC17]`: both errors at once |
| 002-AC18 | T1, T3 | integration test `[002-AC18]`: two requests at the same time, one 201 and one 409, for email and for name |
| 002-AC19 | T3 | integration test `[002-AC19]`: the row in the database |
| 002-AC20 | T3, T10 | integration test `[002-AC20]`; e2e test `[002-AC20]`: Russian and dark move to the account, no choice gives «Как на устройстве» |
| 002-AC21 | T5, T11 | integration and e2e test `[002-AC21]`: by email and by username |
| 002-AC22 | T5 | integration test `[002-AC22]`: other letter size and spaces; the password keeps its letter size |
| 002-AC23 | T5, T11 | integration test `[002-AC23]`: the two answers are equal; e2e test `[002-AC23]`: the text |
| 002-AC24 | T11 | e2e test `[002-AC24]`: each empty field, no request |
| 002-AC25 | T9 | e2e test `[002-AC25]`: shown, then hidden, name of the button changes |
| 002-AC26 | T4 | integration test `[002-AC26]`: a visit on day 29, another 29 days later; the cookie is renewed each time |
| 002-AC27 | T4 | integration test `[002-AC27]`: 401 after 30 days |
| 002-AC28 | T5, T15 | integration test `[002-AC28]`: the row is gone; e2e test `[002-AC28]`: the login screen |
| 002-AC29 | T5 | integration test `[002-AC29]`: the old cookie after logout and after the end date |
| 002-AC30 | T5 | integration test `[002-AC30]`: two sessions, one is ended |
| 002-AC31 | T15 | e2e test `[002-AC31]`: «Назад» after logout; and a page restored from the browser's memory reloads |
| 002-AC32 | T14 | e2e test `[002-AC32]`: the session is deleted while the site is open; a move and a change of theme lead to login, then back to the section |
| 002-AC33 | T14 | e2e test `[002-AC33]`: the site with a backend that never answers; no connection, 500 and silence; the menu works, the address stays |
| 002-AC34 | T15 | e2e test `[002-AC34]`: no internet, 500, 429 and silence; the text, then the section still opens |
| 002-AC35 | T15 | e2e test `[002-AC35]` at 360 and 767 px; screenshot |
| 002-AC36 | T15 | e2e test `[002-AC36]` at 768 and 1279 px; screenshot |
| 002-AC37 | T15 | e2e test `[002-AC37]` at 1280 and 1920 px; screenshot |
| 002-AC38 | T15 | e2e test `[002-AC38]`: everything in the menu, both languages; screenshot |
| 002-AC39 | T7, T16 | integration test `[002-AC39]`: the row changes; e2e test `[002-AC39]`: changed at once, no reload, saved |
| 002-AC40 | T13 | e2e test `[002-AC40]`: a second device with other cookies and JavaScript off gets the account's language and theme |
| 002-AC41 | T13 | e2e test `[002-AC41]`: a Russian light guest logs in to an English dark account |
| 002-AC42 | T15 | e2e test `[002-AC42]`: language and theme of the login screen after logout |
| 002-AC43 | T16 | e2e test `[002-AC43]`: 500 and no connection, for language and theme; the choice returns, the text is shown |
| 002-AC44 | T12 | e2e test `[002-AC44]`: no internet, 500, 503 and silence for 10 seconds, both forms |
| 002-AC45 | T12 | e2e test `[002-AC45]`: every kind of failure, all fields keep their text |
| 002-AC46 | T12 | e2e test `[002-AC46]`: a field is changed, «Повторить» sends the new text |
| 002-AC47 | T12 | e2e test `[002-AC47]`: clicks and Enter while the answer is held back give one request |
| 002-AC48 | T13 | e2e test `[002-AC48]`: `document.cookie` has no session, the browser marks it HttpOnly |
| 002-AC49 | T4 | integration test `[002-AC49]`: `Secure` and `SameSite=Lax` in the answer |
| 002-AC50 | T13 | e2e test `[002-AC50]`: every address of a whole visit, also when the form is sent before the scripts load |
| 002-AC51 | T4 | integration test `[002-AC51]`: 32 bytes, new every time, a number sent by the browser is not taken |
| 002-AC52 | T4 | integration test `[002-AC52]`: neither the password nor the number is in the database |
| 002-AC53 | T2, T17 | integration test `[002-AC53]`: table of headers; e2e test `[002-AC53]`: a page on another address tries to log out, log in and register |
| 002-AC54 | T7 | integration test `[002-AC54]`: another account's id and name in the body, that account stays |
| 002-AC55 | T7 | integration test `[002-AC55]`: the exact answer of all four requests |
| 002-AC56 | T6 | integration test `[002-AC56]`: the fifth wrong password closes the login |
| 002-AC57 | T6, T11 | integration test `[002-AC57]`: the right password is refused, minutes are rounded up; e2e test `[002-AC57]`: the text |
| 002-AC58 | T6 | integration test `[002-AC58]`: the owner logs in from another address |
| 002-AC59 | T6 | integration test `[002-AC59]`: 20 wrong tries for different logins close every login |
| 002-AC60 | T6 | integration test `[002-AC60]`: the same row of answers for an unknown and a real login |
| 002-AC61 | T6 | integration test `[002-AC61]`: 30 tries at once, no more than 5 passwords are checked |
| 002-AC62 | T2, T6, T17 | integration test `[002-AC62]`: forged header with `TRUST_PROXY` 0 and 1; e2e test `[002-AC62]`: through the real site |
| 002-AC63 | T6, T12 | integration test `[002-AC63]`: the 21st account in an hour, then again later; e2e test `[002-AC63]`: the text |
| 002-AC64 | T7 | integration test `[002-AC64]`: the 301st request from many addresses |
| 002-AC65 | T2 | integration test `[002-AC65]`: the 601st request |
| 002-AC66 | T15 | e2e test `[002-AC66]`: the session is deleted, «Выйти» opens login without an error |
| 002-AC67 | T6 | integration test `[002-AC67]`: 4 wrong, 1 right, 4 wrong are allowed; the count of the address stays |
| 002-AC68 | T12 | e2e test `[002-AC68]`: the text over the button of both forms |
| 002-AC69 | T14 | e2e test `[002-AC69]`: text and «Повторить» in the section, the menu stays |
| 002-AC70 | T5 | integration test `[002-AC70]`: argon2 is called once with the same settings for an unknown login |
| 002-AC71 | T8, T9 | unit test `[002-AC71]`: the dictionaries equal the table of the spec; e2e test `[002-AC71]`: both screens in both languages |
| 002-AC72 | T9 | e2e test `[002-AC72]`: the message has no button on the two screens |
| 002-AC73 | T14 | e2e test `[002-AC73]`: the site with a silent backend, cookies Russian and dark, no name in «Ещё» |
| 002-AC74 | T6 | integration test `[002-AC74]`: tries while closed do not move the end and do not count for the address |
| 002-AC75 | T3 | integration test `[002-AC75]`: argon2id with our settings, two accounts with one password have different hashes |
| 002-AC76 | T5 | integration test `[002-AC76]`: everything the log receives during registration, login, logout and an error |

## Risks
- **Size against the deadline.** 17 tasks and 76 ACs, three days left, and most features wait for this one. T1–T7 can be reviewed by the teammate while the site is being built; nothing outside the ACs is added.
- **The limits by address are only as good as the hosting settings.** On a developer's computer the header is ignored. On the internet two things are left to feature 003, written in ADR-0007. Until they are done the site must not be opened to people.
- A restart of the backend clears the counters, so the hour of the registration limit can become shorter.
- Every test of 001 that opens a section needs an account now → T8 changes them before anything is closed, so a failure shows which change caused it. The meaning of the 001 tests stays; only 001-AC4, AC5 and AC6 change their expectation about the two icons, as the spec says.
- `requests.test.ts` of 001 expects 404 for an unknown API address without login; now it is 401 (ADR-0006). The status changes, the checks of 001-AC38 and AC39 stay.
- `prisma migrate deploy` should create the missing test database by itself; it has not been tried here. T1 starts with it. If it does not, the test setup creates the database with one SQL request.
- `proxy.ts` must read `BACKEND_URL` when the site starts, not when it is built: the test of AC33 runs the same build against a silent server. If Next.js fixes the value at build time, the test makes a second build.
- Chromium in Playwright does not keep pages in memory for «Назад» as a real browser does → the test of AC31 also sends the event of a restored page by hand.
- Secure cookies are not sent to `http://192.168…`: login from a phone works only after feature 003.
- `check.mjs analyze 002` reports R-087, R-088, R-092 and R-093 as missing in `tz/TZ.md`. They are in the approved `tz/changes/CR-001.md`, which the plugin does not read. The same was accepted in plan 001.

## Log
- 2026-12-23 — created. Checked before writing: Next.js 16.5.3 passes `X-Forwarded-For` through unchanged and passes `Sec-Fetch-Site` and `Set-Cookie`; Chromium keeps a `Secure` cookie on `http://localhost`; argon2id with our settings takes about 50 ms here; Zod's email rule matches the table of the spec.
