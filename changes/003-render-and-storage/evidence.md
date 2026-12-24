---
status: draft
change: "003"
---

# 003 — Evidence

Only the published checks of T11 and T12 so far. The other criteria are added at the verify step.

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 003-AC1 | ✅ | live test `[003-AC1]`; walk: the phone showed the login screen, secure and without a warning (reported by the user) |
| 003-AC2 | ✅ | live test `[003-AC2]` |
| 003-AC3 | ✅ | live test `[003-AC3]` |
| 003-AC4 | ✅ | test `[003-AC4]` in backend/test/files.test.ts (passed again on 2026-12-24); walk: a session opened before the update d7c335d answered 200 with the same account after it |
| 003-AC5 | ✅ | walk: the push of d7c335d was published by itself, both services; Render's log shows `prisma migrate deploy`. From this branch; `main` is checked after the merge |
| 003-AC6 | ✅ | walk of T12: a version that does not build and one that does not start; the site and the server kept answering both times (below). A failed update of the tables was not tried on the published database |
| 003-AC7 | ✅ | test `[003-AC7]` in backend/test/settings.test.ts; walk: Render's log says `The server cannot start without these settings: MISSING_ON_PURPOSE`, the process ended with 1 |
| 003-AC8 | ✅ | live test `[003-AC8]` |
| 003-AC9 | ✅ | three live tests `[003-AC9]` |
| 003-AC10 | ✅ | tests `[003-AC10]` in web/e2e/waking-section.spec.ts and web/e2e/waking-form.spec.ts; walk of T12: the login screen and a section asked the server by themselves, and it woke up |
| 003-AC11 | ✅ | tests `[003-AC11]` in web/e2e/waking-section.spec.ts; walk of T12: the message in «Explore», opened from the menu while the server slept |
| 003-AC12 | ✅ | tests `[003-AC12]` in web/e2e/waking-form.spec.ts; walk of T12: the message above «Log in», both fields filled in |
| 003-AC13 | ✅ | tests `[003-AC13]` in web/e2e/waking-section.spec.ts and web/e2e/waking-form.spec.ts, "without a reload" is proven by them; walk of T12: the message went away, the section appeared, the form was sent once and opened Home |
| 003-AC23 | ✅ | live test `[003-AC23]` |
| 003-AC24 | ✅ | live test `[003-AC24]` |
| 003-AC25 | ✅ | proven in two parts, not by the walk of the plan. Published server: the address it counts by is the visitor's own (probe below). Tests `[002-AC58]`, `[002-AC59]` in backend/test/loginLimits.test.ts: a block holds for one address, another one gets in. The user accepted this instead of the phone on 2026-12-24 |
| 003-AC26 | ✅ | live test `[003-AC26]`, run with `TRUST_PROXY` 6 |
| 003-AC36 | ✅ | live test `[003-AC36]` |
| 003-AC37 | ✅ | live test `[003-AC37]` |
| 003-AC38 | ✅ | two live tests `[003-AC38]`, one of them without `Sec-Fetch-Site` |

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

## Not done
- `/aw:verify 003`. After the merge: 003-AC5 once more, from `main`.

## Unsure about
- People behind one public address share the limits of login (002, ADR-0007). Seen in the walk: login was closed for the phone too, registration was not, it has its own limit.
- 003-AC25: five tries by hand on 2026-12-24 proved nothing. The server's log shows one opening of the login screen from 18:12 to 19:10, by a device that was logged in before. So the refusals at 18:19, 18:30 and 18:58 most likely came from that one device, not from another person. Which address it had is not known.
