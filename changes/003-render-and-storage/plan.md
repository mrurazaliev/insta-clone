---
status: approved
change: "003"
spec: changes/003-render-and-storage/spec.md
created: 2026-12-24
---

# 003 — Plan

## Approach
First everything that can be built and tested on this computer: the server closed to everyone but the site, the file storage, the name, and the waiting for a sleeping server. Then `render.yaml` and a small set of browser tests that run against the published address. The services are first published from this branch, so every AC is checked on the real hosting before the merge; after it they are switched to `main`. The waiting lives in one place, `base-api.ts`, so the next features get it for free. The 90 seconds are tested with a fake clock, not by waiting.

## Decisions
- D1 — Site and server on Render, database and files in Neon, tables updated at the end of the build, and a migration never breaks the running version → [ADR-0008](../../docs/adr/0008-render-for-programs-neon-for-data.md).
- D2 — The server answers only requests with the site's key; `TRUST_PROXY` is measured on the real hosting → [ADR-0009](../../docs/adr/0009-the-server-answers-only-the-site.md).
- D3 — One private bucket, links for 15 minutes, one service that knows about it → [ADR-0010](../../docs/adr/0010-private-files-by-signed-links.md).
- D4 — `base-api.ts` waits for the server: reading repeats itself, a change is sent once after the server has answered → [ADR-0011](../../docs/adr/0011-waiting-for-a-sleeping-server.md).
- D5 — The login and registration screens ask `GET /api/account` when they open. One request does two things: it wakes the server, and it opens Home for a person who is logged in after all (003-AC13). For a guest the answer 401 is normal, and here it does not lead to login.
- D6 — A choice of language or theme waits with a separate request, `wake`. A newer choice cancels that wait and starts its own 90 seconds, so only the last one is sent. The code stays in `use-saved-choice.ts`.
- D7 — Leaving the login or registration screen cancels its request (`abort`), so a form that was waiting is not sent later.
- D8 — The addresses are `insta-clone-site.onrender.com` and `insta-clone-server.onrender.com`; both looked free on 24 December. If one is taken, Render adds letters, and `BACKEND_URL` in `render.yaml` is corrected.
- D9 — Node is fixed at `24.15.0`, the version on this computer: with our `engines` Render would take 26.
- D10 — Published checks are a separate Playwright setup, `npm --prefix web run e2e:live`, which starts no servers. It makes accounts named `test_…` and prints their names, so exactly those are deleted later.

## Contracts
**Open without the key**: `GET /api/health` → `{ "ok": true }`, no database. Everything else on the published server needs the header `X-Site-Key`, otherwise `403 forbidden`.

**Order in `app.ts`**: log → `no-store` → `onlySite` (lets only health through without the key) → limits → `sameSite` → body → routes as before. Health still counts towards 600 requests a minute (002-AC65).

**Settings of the server**

| Name | Published | On this computer |
|---|---|---|
| `DATABASE_URL` | Neon `insta-clone`, typed in by the author | as now |
| `SITE_KEY` | made by Render | not needed |
| `TRUST_PROXY` | in `render.yaml`, measured in T11 | not needed |
| `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | Neon `insta-clone`, typed in by the author | Neon `insta-clone-dev`, in `backend/.env` |

With `NODE_ENV=production` the server does not start without all of them.

**Settings of the site**: `BACKEND_URL` (build and start), `SITE_KEY` (taken from the server's service), `FILES_ENDPOINT` (the same value as `AWS_ENDPOINT_URL_S3`).

**For the next features (backend)**, `services/file.service.ts`
```ts
saveFile(body: Buffer, contentType: string): Promise<string>  // the key to keep in the database
deleteFile(key: string): Promise<void>
fileLink(key: string): Promise<string>                        // works for 15 minutes; check the access first
```
`saveFile` and `deleteFile` answer `service_unavailable` by themselves when the storage is down.

**For the next features (site)**
- Queries and mutations wait for the server without extra code.
- `useWaking(active)` — true after 5 seconds of `active` while the server has not answered and there is internet. `<WakingMessage />` replaces the placeholder of a section.
- `errorData(error).code === 'connection_lost'` — the internet was lost while a change was waiting. It is our own code: the server never sends it.
- Images and videos of the bucket load in `<img>` and `<video>`; other addresses do not.

**Store**, `server-slice.ts`: `{ answeredAt: number; openedAt: number }`. `answeredAt` is `0` when the last request got no answer of the server.

**Texts**

| Key | RU | EN |
|---|---|---|
| `server.waking` | Сервер просыпается. Обычно это занимает около минуты. | The server is waking up. This usually takes about a minute. |
| `error.connectionLost` | Соединение пропало. Попробуйте ещё раз, когда интернет вернётся. | Connection lost. Try again when you're back online. |

## Files
```
render.yaml                      new
backend/src/
  app.ts  server.ts
  settings.ts                    new: which settings are missing
  middlewares/onlySite.ts        new
  middlewares/logger.ts
  controllers/health.controller.ts
  services/health.service.ts     removed
  services/file.service.ts       new
web/
  playwright.live.config.ts, e2e-live/live.spec.ts     new
  src/proxy.ts
  src/shared/lib/  check-session.ts  content-policy.ts  use-waking.ts (new)  i18n/en.ts  i18n/ru.ts
  src/shared/api/  base-api.ts  account-api.ts  until-answered.ts (new)
  src/shared/store/  store.ts  server-slice.ts (new)
  src/shared/ui/  logo.tsx  section-screen.tsx  waking-message.tsx (new)
  src/shared/layout/  app-shell.tsx  use-more-menu.ts  use-saved-choice.ts  more-menu.tsx
  src/features/auth/  use-send-once.ts  use-wake-server.ts (new)  components/*-form.tsx  form-error.tsx
```

## Before the code (the user does this)
1. By approving the plan, say yes to: installing `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner`; creating two free Neon projects in Frankfurt, `insta-clone` and `insta-clone-dev`, each with one private bucket `files` (I do it through the Neon connector).
2. Before T4: copy the four `AWS_…` lines of `insta-clone-dev` from the Neon Console (Connect → Storage → Parameters only) into `backend/.env`. Not into the chat.
3. Before T11: say "go" to pushing this branch. In Render connect the repository `insta-clone` and create a Blueprint from this branch; type in `DATABASE_URL` and the four `AWS_…` values of `insta-clone`. If Render asks for a card, stop: we make the two services by hand on the free plan.
4. For T11 and T12: a phone with mobile internet, and about ten minutes in the Render dashboard.

## Tasks
Server:
- [x] T1 — `GET /api/health` says only that the server has started; the tests of a lost database move from it to `GET /api/account` · AC: 003-AC24 · files: backend/src/app.ts, backend/src/controllers/health.controller.ts, backend/src/services/health.service.ts, backend/test/health.test.ts, backend/test/databaseHost.test.ts, backend/test/serverError.test.ts
- [x] T2 — Requests without the site's key are refused; the published server does not start without its settings; the log says how many addresses came in the header · AC: 003-AC7, 003-AC23 · files: backend/src/app.ts, backend/src/server.ts, backend/src/settings.ts, backend/src/middlewares/onlySite.ts, backend/src/middlewares/logger.ts, backend/test/onlySite.test.ts, backend/test/settings.test.ts, backend/test/log.test.ts
- [x] T3 — The site adds the key to every `/api` request and to its session check; the browser tests run with a key · AC: 003-AC23, 003-AC26 · files: web/src/proxy.ts, web/src/shared/lib/check-session.ts, web/playwright.config.ts, web/e2e/only-site.spec.ts
- [x] T4 — Files: save, delete, link for 15 minutes, the answer when the storage is down · AC: 003-AC4, 003-AC27, 003-AC28, 003-AC29, 003-AC30, 003-AC33 · files: backend/package.json, backend/src/services/file.service.ts, backend/test/files.test.ts, backend/test/filesDown.test.ts, README.md

Site:
- [x] T5 — The browser shows images and videos from our bucket and from nowhere else · AC: 003-AC31, 003-AC32 · files: web/src/shared/lib/content-policy.ts, web/playwright.config.ts, web/e2e/file-server.mjs, web/e2e/files.spec.ts
- [x] T6 — «Insta Clone» inside the site too; the tests of 001 and 002 expect the new name · AC: 003-AC34, 003-AC35 · files: web/src/shared/ui/logo.tsx, web/src/app/(auth)/layout.tsx, web/e2e/name.spec.ts, web/e2e/layout.spec.ts, web/e2e/more-menu.spec.ts, web/test/i18n.test.ts
- [x] T7 — `base-api.ts` waits for the server; a section shows the message, continues by itself, gives up after 90 seconds, stops without internet · AC: 003-AC10, 003-AC11, 003-AC13, 003-AC14, 003-AC15, 003-AC20, 003-AC21, 003-AC22, 003-AC41 · files: web/src/shared/api/base-api.ts, web/src/shared/api/until-answered.ts, web/src/shared/store/server-slice.ts, web/src/shared/store/store.ts, web/src/shared/lib/use-waking.ts, web/src/shared/lib/i18n/en.ts, web/src/shared/lib/i18n/ru.ts, web/src/shared/layout/app-shell.tsx, web/src/shared/ui/section-screen.tsx, web/src/shared/ui/waking-message.tsx, web/test/until-answered.test.ts, web/test/i18n.test.ts, web/e2e/waking-section.spec.ts, web/e2e/section.spec.ts, web/e2e/offline.spec.ts, web/e2e/session.spec.ts
- [x] T8 — Login and registration: the server is woken when the screen opens, the form waits and is sent once, Home for a person who is logged in, «Соединение пропало» · AC: 003-AC10, 003-AC12, 003-AC13, 003-AC14, 003-AC16, 003-AC17, 003-AC40, 003-AC42 · files: web/src/shared/api/account-api.ts, web/src/shared/api/base-api.ts, web/src/features/auth/use-wake-server.ts, web/src/features/auth/use-send-once.ts, web/src/features/auth/components/login-form.tsx, web/src/features/auth/components/register-form.tsx, web/src/features/auth/components/form-error.tsx, web/e2e/waking-form.spec.ts, web/e2e/form-errors.spec.ts
- [x] T9 — Language, theme and «Выйти» wait for the server; the last choice wins; a failed wait returns what the account holds · AC: 003-AC18, 003-AC19, 003-AC39, 003-AC40, 003-AC42 · files: web/src/shared/api/account-api.ts, web/src/shared/layout/use-more-menu.ts, web/src/shared/layout/use-saved-choice.ts, web/src/shared/layout/more-menu.tsx, web/e2e/waking-menu.spec.ts

Publishing (together with the user):
- [x] T10 — `render.yaml`, the checks of the published site, README: how it is published, the settings, how to add a migration safely · AC: 003-AC5, 003-AC8 · files: render.yaml, web/package.json, web/playwright.live.config.ts, web/e2e-live/live.spec.ts, README.md
- [x] T11 — First publishing from this branch; `TRUST_PROXY` is measured and written down; the published checks and the walk with a phone · AC: 003-AC1, 003-AC2, 003-AC3, 003-AC4, 003-AC5, 003-AC8, 003-AC9, 003-AC23, 003-AC24, 003-AC25, 003-AC26, 003-AC36, 003-AC37, 003-AC38 · files: render.yaml, changes/003-render-and-storage/evidence.md
- [x] T12 — A failed update on purpose, a real sleep and waking up; then the `test_…` accounts are deleted with the user's permission · AC: 003-AC6, 003-AC7, 003-AC10, 003-AC11, 003-AC12, 003-AC13 · files: changes/003-render-and-storage/evidence.md

**After the merge** (not a task, it needs `main`): the user links the Blueprint to `main`, or changes the branch in the settings of both services. A small change in `main` proves 003-AC5 once more.

## Coverage matrix
"Live" is `npm --prefix web run e2e:live` against the published address. "Walk" is done by hand and written into the evidence.

| AC | Task | Proven by |
|---|---|---|
| 003-AC1 | T11 | live test `[003-AC1]`: the login screen over `https://`; walk: the same on a phone |
| 003-AC2 | T11 | live test `[003-AC2]`: `http://` answers with a move to `https://` |
| 003-AC3 | T11 | live test `[003-AC3]`: registration, a new browser window with the saved cookies, Home |
| 003-AC4 | T4, T11 | integration test `[003-AC4]`: a file saved by one server process is served by another; walk: «Restart service», the account, the session stay |
| 003-AC5 | T10, T11 | walk: a pushed commit is published by itself, the log shows `migrate deploy` |
| 003-AC6 | T12 | walk: a build that fails and a server that does not start; the site keeps answering both times |
| 003-AC7 | T2, T12 | integration test `[003-AC7]`: the process ends with code 1 and names each missing setting, no values; walk: the same in Render's log |
| 003-AC8 | T10, T11 | live test `[003-AC8]`: `/broken` shows «Page not found» |
| 003-AC9 | T11 | three live tests `[003-AC9]`: an inserted script, a script from another site, a `javascript:` link |
| 003-AC10 | T7, T8, T12 | e2e test `[003-AC10]`: each section and both forms ask the server without a click; walk: a sleeping server wakes up |
| 003-AC11 | T7, T12 | e2e test `[003-AC11]`: placeholder, the message after 5 seconds for silence, for a refusal and for a page of the hosting, the menu works |
| 003-AC12 | T8, T12 | e2e test `[003-AC12]`: the message above the button of both forms, the fields take text |
| 003-AC13 | T7, T8, T12 | e2e tests `[003-AC13]`: section, error, ended session, Home from the login screen; no reload |
| 003-AC14 | T7, T8 | e2e test `[003-AC14]`: the 90th second on a fake clock, section and both forms; another section opened at 60 seconds has its own 90 |
| 003-AC15 | T7 | e2e test `[003-AC15]`: placeholder, message and section again after «Try again» |
| 003-AC16 | T8 | e2e test `[003-AC16]`: one request with the text of the moment of the click; also in a tab left open for 20 minutes; none after leaving the screen |
| 003-AC17 | T8 | e2e test `[003-AC17]`: text and «Try again», the fields are kept, nothing is sent when the server wakes later |
| 003-AC18 | T9 | three e2e tests `[003-AC18]`: language, theme, logout; one request each, the message inside the menu |
| 003-AC19 | T9 | three e2e tests `[003-AC19]`: language, theme, logout; the old error, the choice of the account, nothing is sent later |
| 003-AC20 | T7 | e2e test `[003-AC20]`: «No internet connection» and no message about waking up |
| 003-AC21 | T7 | e2e test `[003-AC21]`: 503 and 500 with a `code` show the error at once |
| 003-AC22 | T7 | e2e test `[003-AC22]`: the site with a silent server keeps the address and the menu |
| 003-AC23 | T2, T3, T11 | integration test `[003-AC23]`: no key, a wrong key, a good session, nothing changes; e2e test: direct call refused, the key is in no answer; live test |
| 003-AC24 | T1, T11 | integration test `[003-AC24]`: `{ ok: true }` with the database stopped, without the key; live test |
| 003-AC25 | T11 | walk: login is closed for this computer, a phone on mobile internet logs in |
| 003-AC26 | T3, T11 | e2e and live test `[003-AC26]`: 5 wrong passwords, each with a new made-up address, the sixth is refused |
| 003-AC27 | T4 | integration test `[003-AC27]`: the same bytes and type come back |
| 003-AC28 | T4 | integration test `[003-AC28]`: no signature, a changed signature, another key in the link |
| 003-AC29 | T4 | integration test `[003-AC29]`: a link signed 14 minutes ago works, 16 minutes ago does not |
| 003-AC30 | T4 | integration test `[003-AC30]`: a fresh link of a deleted file |
| 003-AC31 | T5 | e2e test `[003-AC31]`: an image and a video from the address of the bucket are requested and shown |
| 003-AC32 | T5 | e2e test `[003-AC32]`: another address and another bucket on the same address get no request |
| 003-AC33 | T4 | integration test `[003-AC33]`: a test-only route saves and deletes with the storage down, 503; account and links answer as usual |
| 003-AC34 | T6 | e2e test `[003-AC34]`: 360, 768 and 1280 px, the hint of the logo |
| 003-AC35 | T6 | unit test `[003-AC35]`: both dictionaries; e2e test `[003-AC35]`: text, hints and accessible names of every screen |
| 003-AC36 | T11 | live test `[003-AC36]`: a page of another site cannot show ours |
| 003-AC37 | T11 | live test `[003-AC37]`: `HttpOnly` and `Secure`, not visible to scripts |
| 003-AC38 | T11 | live test `[003-AC38]`: a change from another site's page is refused, the account stays the same |
| 003-AC39 | T9 | e2e test `[003-AC39]`: three choices during the wait, the account holds the last; its 90 seconds start from the last choice |
| 003-AC40 | T8, T9 | four e2e tests `[003-AC40]`: form, language, theme, logout; the text, nothing is sent when the internet returns |
| 003-AC41 | T7 | e2e test `[003-AC41]`: the section loads by itself |
| 003-AC42 | T8, T9 | e2e tests `[003-AC42]`: the fields and «Try again»; the language and theme of the account |

## Risks
- **Render does not document how many addresses it writes into `X-Forwarded-For`.** T11 measures it. Too small a number makes all visitors share one limit (003-AC25 fails), too large believes a made-up address (003-AC26 fails), so the two checks together prove the value.
- **What a sleeping server answers is not documented either.** The rule "only our own JSON counts" covers silence, a refusal and any page. T12 shows the real case.
- **Render may put a check for robots between the site and the server.** Then `/api` answers with a page instead of JSON. T11 shows it; the way out is to run both programs in one service, which needs a new ADR.
- **The Blueprint starts on this branch.** Render's documentation does not say how to move it to `main`. If it cannot be moved, it is deleted without its services and linked again, or the branch is changed in the settings of each service.
- **The site and its login look like Instagram.** The author chose the name only, so a browser can still mark the address as dangerous. T11 opens it in Chrome and says what it shows.
- **Tests of 001 and 002 change on purpose**: health without the database, the error after 90 seconds instead of 10, the new name. Each is listed in the evidence as a changed test.
- **Tests of files need the internet.** The teammate needs her own keys of `insta-clone-dev`; the author gives them to her outside the repository.
- **Free limits**: 5 GB of downloads and 100 hours of the database a month. Every browser test of files uses one tiny file.
- **An older browser without `Sec-Fetch-Site`** is checked by `X-Forwarded-Host`, which Render may rewrite between the two services. T11 tries one request without that header.
- `check.mjs analyze 003` reports R-087, R-092 and R-098 as missing in `tz/TZ.md`. They are in the approved CR-001 and CR-003, which the plugin does not read. The same was accepted in plans 001 and 002.

## Log
- 2026-12-24 — created. Checked before writing: a header from `proxy.ts` reaches the server through the rewrite and replaces a forged one, cookies and the body pass (Next.js 16.5.3, a throwaway site); RTK Query times out with `setTimeout`, so a fake clock works; Neon's documentation on storage and Render's on Blueprints, deploys and health checks. Not documented, so left to T11 and T12: the number of proxies, the answer of a sleeping server, whether Render asks for a card.
- 2026-12-25 — verify: health no longer counts towards 600 requests a minute and is answered before the limits, otherwise anybody could lock a chosen visitor out past the site. `specs/server-basics.md` must say so at the archive.
