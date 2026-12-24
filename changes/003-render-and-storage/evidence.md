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
| 003-AC25 | ⚠️ | not proven and may fail: this computer was blocked, and a person whose address the user compared as different got 429 too, see "Unsure about" |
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

## First publishing
- The first build failed: `DATABASE_URL` was typed in wrong (Prisma P1013). The user typed it in again.
- The name `insta-clone-server` was taken, the server is at `insta-clone-server-4hsr` (D8). `BACKEND_URL`, the README and the live tests were corrected. README.md and web/e2e-live/live.spec.ts are not in the file list of T11.

## Accounts to delete (T12, with the user's permission)
`test_f809c906c89b`, `test_41d202845fcf`, `test_7a989fcf16a5`, `test_affc11952a98`, `test_96f250291c4e`

The user also registered one account by hand from the phone at 12:15 UTC. Its name is not known here; ask before deleting it.

## Not done
- T11: 003-AC25. Put off by the user on 2026-12-24; to be done before the project is handed in on 26 December.
- T12.

## Unsure about
- People behind one public address share the limits of login (002, ADR-0007). Seen in the walk: login was closed for the phone too, registration was not, it has its own limit.
- 003-AC25, tries of 2026-12-24 (local time). 17:14: the phone got 429, it had the address of the computer (the computer was online through its hotspot). 18:12: another device got 401, but the block had ended at 17:37. 18:19 and 18:30: another device got 429, its address was not compared. 18:53: airplane mode gave the phone the same address again.
- 18:58: this computer was blocked at 18:56, a person on another address (compared in `/cdn-cgi/trace` by the user) got 429 at the first try. So `TRUST_PROXY` 6 may be wrong. If it is, all visitors share one limit: 20 wrong passwords of anybody close login for everybody for 15 minutes, and 20 accounts an hour are for all.
- How to find the right number without other people: for a short time the server logs a short code of each address in the header instead of the address; the code of this computer's own address shows its place. Then the log line is removed. It needs the user's "go" for two pushes.
