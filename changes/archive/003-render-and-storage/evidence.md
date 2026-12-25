---
status: done
change: "003"
---

# 003 — Evidence

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 003-AC1 | ✅ | live test `[003-AC1]`; walk: the phone showed the login screen, secure and without a warning (reported by the user) |
| 003-AC2 | ✅ | live test `[003-AC2]` |
| 003-AC3 | ✅ | live test `[003-AC3]` |
| 003-AC4 | ✅ | test `[003-AC4]` in backend/test/files.test.ts (passed again on 2026-12-24); walk: a session opened before the update d7c335d answered 200 with the same account after it |
| 003-AC5 | ✅ | walk: the push of d7c335d was published by itself, both services; Render's log shows `prisma migrate deploy`. From this branch. Again from `main` on 2026-12-25: the merge of PR #6 (4d5ada8) published both services by itself, Render's log shows the migration `20261224193000_posts` applied |
| 003-AC6 | ✅ | walk of T12: a version that does not build and one that does not start; the site and the server kept answering both times (below). A failed update of the tables was not tried on the published database |
| 003-AC7 | ✅ | test `[003-AC7]` in backend/test/settings.test.ts; walk: Render's log says `The server cannot start without these settings: MISSING_ON_PURPOSE`, the process ended with 1 |
| 003-AC8 | ✅ | live test `[003-AC8]` |
| 003-AC9 | ✅ | three live tests `[003-AC9]` |
| 003-AC10 | ✅ | tests `[003-AC10]` in web/e2e/waking-section.spec.ts and web/e2e/waking-form.spec.ts; walk of T12: the login screen and a section asked the server by themselves, and it woke up |
| 003-AC11 | ✅ | tests `[003-AC11]` in web/e2e/waking-section.spec.ts; walk of T12: the message in «Explore», opened from the menu while the server slept; screenshot [003-AC11](evidence/003-AC11.png) |
| 003-AC12 | ✅ | tests `[003-AC12]` in web/e2e/waking-form.spec.ts; walk of T12: the message above «Log in», both fields filled in; screenshot [003-AC12](evidence/003-AC12.png) |
| 003-AC13 | ✅ | tests `[003-AC13]` in web/e2e/waking-section.spec.ts and web/e2e/waking-form.spec.ts, "without a reload" is proven by them; walk of T12: the message went away, the section appeared, the form was sent once and opened Home; screenshot [003-AC13](evidence/003-AC13.png) |
| 003-AC14 | ✅ | tests `[003-AC14]` in web/e2e/waking-section.spec.ts and web/e2e/waking-form.spec.ts, the 90th second on a fake clock; screenshot [003-AC14](evidence/003-AC14.png) |
| 003-AC15 | ✅ | test `[003-AC15]` in web/e2e/waking-section.spec.ts; screenshot [003-AC15](evidence/003-AC15.png), the section after «Try again» |
| 003-AC16 | ✅ | tests `[003-AC16]` in web/e2e/waking-form.spec.ts: one request, with the text of the moment of the click; screenshot [003-AC16](evidence/003-AC16.png), Home right after it |
| 003-AC17 | ✅ | tests `[003-AC17]` in web/e2e/waking-form.spec.ts; screenshot [003-AC17](evidence/003-AC17.png) |
| 003-AC18 | ✅ | tests `[003-AC18]` in web/e2e/waking-menu.spec.ts; one of them was added by the review: a choice made before logout is saved first (below); screenshot [003-AC18](evidence/003-AC18.png) |
| 003-AC19 | ✅ | tests `[003-AC19]` in web/e2e/waking-menu.spec.ts; screenshot [003-AC19](evidence/003-AC19.png) |
| 003-AC20 | ✅ | test `[003-AC20]` in web/e2e/waking-section.spec.ts; screenshot [003-AC20](evidence/003-AC20.png) |
| 003-AC21 | ✅ | tests `[003-AC21]` in web/e2e/waking-section.spec.ts, 503 and 500; screenshot [003-AC21](evidence/003-AC21.png) |
| 003-AC22 | ✅ | test `[003-AC22]` in web/e2e/waking-section.spec.ts; screenshot [003-AC22](evidence/003-AC22.png) |
| 003-AC23 | ✅ | live test `[003-AC23]`; tests `[003-AC23]` in backend/test/onlySite.test.ts and web/e2e/only-site.spec.ts |
| 003-AC24 | ✅ | live test `[003-AC24]`; tests `[003-AC24]` in backend/test/health.test.ts and backend/test/onlySite.test.ts |
| 003-AC25 | ✅ | proven in two parts, not by the walk of the plan. Published server: the address it counts by is the visitor's own (probe below). Tests `[002-AC58]`, `[002-AC59]` in backend/test/loginLimits.test.ts: a block holds for one address, another one gets in. The user accepted this instead of the phone on 2026-12-24 |
| 003-AC26 | ✅ | live test `[003-AC26]`, run with `TRUST_PROXY` 6; test `[003-AC26]` in backend/test/limits.test.ts, added by the review (below) |
| 003-AC27 | ✅ | test `[003-AC27]` in backend/test/files.test.ts, on the real storage `insta-clone-dev` |
| 003-AC28 | ✅ | test `[003-AC28]` in backend/test/files.test.ts |
| 003-AC29 | ✅ | test `[003-AC29]` in backend/test/files.test.ts: 14 minutes and 16 minutes |
| 003-AC30 | ✅ | test `[003-AC30]` in backend/test/files.test.ts |
| 003-AC31 | ✅ | test `[003-AC31]` in web/e2e/files.spec.ts, with a made-up address of the storage. No picture: no screen shows files yet |
| 003-AC32 | ✅ | tests `[003-AC32]` in web/e2e/files.spec.ts: a foreign address and a foreign bucket get no request |
| 003-AC33 | ✅ | tests `[003-AC33]` in backend/test/filesDown.test.ts: the storage refuses and is silent |
| 003-AC34 | ✅ | test `[003-AC34]` in web/e2e/name.spec.ts: 360, 768 and 1280 px; screenshot [003-AC34](evidence/003-AC34.png), 768 px; the word is on every other picture |
| 003-AC35 | ✅ | test `[003-AC35]` in web/test/i18n.test.ts; tests `[003-AC35]` in web/e2e/name.spec.ts, both languages; screenshot [003-AC35](evidence/003-AC35.png) |
| 003-AC36 | ✅ | live test `[003-AC36]` |
| 003-AC37 | ✅ | live test `[003-AC37]` |
| 003-AC38 | ✅ | two live tests `[003-AC38]`, one of them without `Sec-Fetch-Site` |
| 003-AC39 | ✅ | tests `[003-AC39]` in web/e2e/waking-menu.spec.ts; screenshot [003-AC39](evidence/003-AC39.png) |
| 003-AC40 | ✅ | tests `[003-AC40]` in web/e2e/waking-form.spec.ts and web/e2e/waking-menu.spec.ts; screenshot [003-AC40](evidence/003-AC40.png) |
| 003-AC41 | ✅ | test `[003-AC41]` in web/e2e/waking-section.spec.ts; screenshot [003-AC41](evidence/003-AC41.png) |
| 003-AC42 | ✅ | tests `[003-AC42]` in web/e2e/waking-form.spec.ts and web/e2e/waking-menu.spec.ts |

Live tests: `npm --prefix web run e2e:live`, web/e2e-live/live.spec.ts, on 2026-12-24 against https://insta-clone-site.onrender.com. 12 of 13 ran on 13f2992 with `TRUST_PROXY` 1; `[003-AC26]` ran on d7c335d with 6. All passed.

## TRUST_PROXY
Measured on 2026-12-24 by the number of addresses in the server's log:

| Request | No made-up address | 1 made-up | 3 made-up |
|---|---|---|---|
| straight to the server | 3 | 4 | — |
| through `/api` of the site | 6 | 7 | 9 |
| the site's own session check | 6 | 7 | 9 |

Render keeps what the visitor wrote and adds 3 addresses to the right of it on each of the two ways. So the visitor is the 6th from the right: `TRUST_PROXY` is 6.

Probe on 2026-12-24, 14:13–14:14 UTC, with a temporary log line (a170d79, removed in 33456fd): this computer sent a hash of its own address, the server wrote on which place from the right it stands. Through the site, 3 of 3: the 6th, and `req.ip` was this address. Straight to the server, 2 of 2: the 3rd. So 6 is right.

## First publishing
- The first build failed: `DATABASE_URL` was typed in wrong (Prisma P1013). The user typed it in again.
- The name `insta-clone-server` was taken, the server is at `insta-clone-server-4hsr` (D8). `BACKEND_URL`, the README and the live tests were corrected. README.md and web/e2e-live/live.spec.ts are not in the file list of T11.

## A failed update on purpose (T12)
On 2026-12-24, both services each time. A script opened `/login` and `/api/health` through the site about every 6 seconds.

| Pushed | What was wrong | Render | The site |
|---|---|---|---|
| c9a44bb, 15:07 UTC | a type error in both packages | `build_failed`, both | the earlier version kept answering |
| aa81696, 15:09 UTC | the server needs a setting that Render does not have; the site ends at once | built, then `update_failed`, both | the earlier version kept answering |
| 1d32b30, 15:11 UTC | nothing, the code of df6bc0d again | `live`, both | the new version answers |

47 checks in a row were answered, from 15:07:51 to 15:12:30. The two checks before them were not: the server was asleep and woke up at 15:07:46, by its log.

The tables: `migrate` is the last step of the build, so when it fails the build fails, and that case is the first row. It was seen once: the first publishing stopped there (P1013), but there was no earlier version yet. A broken migration was not sent on purpose, it could leave a mark in the real tables.

## A real sleep (T12)
On 2026-12-24 the site was left alone from 15:13:45 to 15:31:15 UTC. Then a real browser opened it twice at once: a guest at `/login`, a person who is logged in at `/`. Seconds from the start:

| Guest | Logged in |
|---|---|
| 4: the waiting page of Render, the site itself was asleep | 4: the same |
| 20: the login screen, the fields are filled in | 23: Home with a placeholder and the menu |
| 26: the message above the button, «Log in» is pressed | 27: «Explore» is opened from the menu, 32: the message in it |
| 44: the server answered, the form is sent, once by the log of the server | 46: the message is replaced by the section |
| 47: Home | |

The log of Render shows new starts of both programs: the site at 15:31:23, the server at 15:31:49. The walk could not see whether the page was reloaded: its mark was lost with the page of Render.

Browser tests of 003-AC10–AC13 were run again on 2026-12-24: 15 passed.

## Accounts
The five `test_…` accounts of the live tests were deleted on 2026-12-24 with the user's permission. One account is left, registered at 12:15 UTC, most likely the one the user made from the phone.

## Checks
Run on 2026-12-24 and 2026-12-25 on the code with the two fixes of the review:
- [x] typecheck and lint, both packages: no errors
- [x] server tests: 179 passed
- [x] unit tests of the site: 71 passed
- [x] browser tests: 179 passed
- [x] review (gate 4): four reviews, then one more of the two fixes. No blocking finding is open

In the first full run of the browser tests 2 of 178 failed: `[002-AC33]` and one `[003-AC13]`. The reason was in the tests: 5 seconds for the first request included the opening of a page whose session check waits for a silent server. Now 15 seconds.

## Review (gate 4)
Four reviews in parallel. Two findings were blocking, both confirmed in the code and by a test that failed before the fix:

| Finding | Fixed |
|---|---|
| `GET /api/health` is open past the site, but it counted for the 600 requests of an address. Past the site Render adds 3 addresses and `TRUST_PROXY` is 6, so the sender writes the counted address and could lock a chosen visitor out | health is answered before the limits; test `[003-AC26]` in backend/test/limits.test.ts |
| A theme or language chosen while the server sleeps, then «Log out»: logout could be sent first, the choice was lost | logout waits for the server, then for the choices already made; test `[003-AC18]` in web/e2e/waking-menu.spec.ts |

Optional, not done, for the user to decide:
- web/src/shared/layout/use-more-menu.ts:73: if the server falls silent again right after it woke up, the error of logout can come after about 190 seconds instead of 90. If the internet is lost in that moment, the text is «Couldn't log out» instead of «Connection lost». Nothing is lost or sent twice.
- web/e2e/more-menu.spec.ts:127, `[002-AC34]`: logout now waits for the choices, so this test no longer checks a choice saved after the message.
- backend/src/services/file.service.ts:38 writes the whole error of the storage to the log. With a wrong key it may hold the id of the key, not the secret. Nothing saves files yet.
- No live test checks that the published site allows photos from the storage. If `FILES_ENDPOINT` is missing, photos are blocked without a word.
- The «page not found» screen does not wake the server.
- backend/test/files.test.ts does not notice if `backend/.env` holds the keys of the published storage.
- Tests that could be stricter: going back to a saved `ru` / dark, the last of several choices that differs from the first, sections opened from the menu of an old page, a `TRUST_PROXY` that is too small.
- ADR-0007 still expects `TRUST_PROXY` 2 and does not point to ADR-0009. ADR-0011 names two moments in the store, there are more.

## Deviations
- ↔ The plan says that health counts towards 600 requests a minute (002-AC65). It no longer does, see the review. It costs nothing and does not touch the database.
- ↔ Older tests changed on purpose. Health without the database: `health`, `databaseHost`, `serverError` ask for the account instead. The error after 90 seconds instead of 10: `offline`, `section`, `session`. An error of the server has a `code`: `sweep`. The new name: `layout`, `more-menu`. `log` got a new test, the old one is the same.
- ↔ `[003-AC22]` was changed after its code (1d16722): the requests of the page get no answer either, so the test is stricter.
- ↔ The live tests of T11 have no red commit: they check the published site, not new code.

## Not done
- Nothing. The two fixes of the review were published with the merge of PR #5, 003-AC5 was seen from `main` on 2026-12-25.

## Unsure about
- People behind one public address share the limits of login (002, ADR-0007). Seen in the walk: login was closed for the phone too, registration was not, it has its own limit.
- 003-AC25: five tries by hand on 2026-12-24 proved nothing. The server's log shows one opening of the login screen from 18:12 to 19:10, by a device that was logged in before. So the refusals at 18:19, 18:30 and 18:58 most likely came from that one device, not from another person. Which address it had is not known.
