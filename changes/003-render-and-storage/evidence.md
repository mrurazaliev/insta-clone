---
status: draft
change: "003"
---

# 003 — Evidence

Only the published checks of T11 so far. The other criteria are added at the verify step.

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 003-AC1 | ✅ | live test `[003-AC1]`; walk: the phone showed the login screen, secure and without a warning (reported by the user) |
| 003-AC2 | ✅ | live test `[003-AC2]` |
| 003-AC3 | ✅ | live test `[003-AC3]` |
| 003-AC4 | ✅ | test `[003-AC4]` in backend/test/files.test.ts (T4, not run again today); walk: a session opened before the update d7c335d answered 200 with the same account after it |
| 003-AC5 | ✅ | walk: the push of d7c335d was published by itself, both services; Render's log shows `prisma migrate deploy`. From this branch; `main` is checked after the merge |
| 003-AC8 | ✅ | live test `[003-AC8]` |
| 003-AC9 | ✅ | three live tests `[003-AC9]` |
| 003-AC23 | ✅ | live test `[003-AC23]` |
| 003-AC24 | ✅ | live test `[003-AC24]` |
| 003-AC25 | ⚠️ | proven in two parts, not by the walk of the plan. Published server: the address it counts by is the visitor's own (probe below). Tests `[002-AC58]`, `[002-AC59]` in backend/test/loginLimits.test.ts: a block holds for one address, another one gets in. Waits for the user to accept this instead of the phone |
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

## Accounts to delete (T12, with the user's permission)
`test_f809c906c89b`, `test_41d202845fcf`, `test_7a989fcf16a5`, `test_affc11952a98`, `test_96f250291c4e`

The user also registered one account by hand from the phone at 12:15 UTC. Its name is not known here; ask before deleting it.

## Not done
- T11: the user has to accept the proof of 003-AC25, or a device with another address logs in while this one is blocked.
- T12.

## Unsure about
- People behind one public address share the limits of login (002, ADR-0007). Seen in the walk: login was closed for the phone too, registration was not, it has its own limit.
- 003-AC25: five tries by hand on 2026-12-24 proved nothing. The server's log shows one opening of the login screen from 18:12 to 19:10, by a device that was logged in before. So the refusals at 18:19, 18:30 and 18:58 most likely came from that one device, not from another person. Which address it had is not known.
