---
status: review
change: "028"
---

# 028 — Evidence

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 028-AC1 | ✅ | tests `[028-AC1]`: calls (server), calls (site) |
| 028-AC2 | ✅ | tests `[028-AC2]`: calls (server), calls (site): sound arrives, the picture moves |
| 028-AC3 | ✅ | tests `[028-AC3]`: calls (server), calls (site): «Hang up», a closed tab, the tracks are stopped |
| 028-AC4 | ✅ | tests `[028-AC4]`: calls (server), calls (site) |
| 028-AC5 | ✅ | tests `[028-AC5]`: calls (server), calls (site): 30 seconds and a cancelled call |
| 028-AC6 | ✅ | tests `[028-AC6]`: calls (server), calls (site) |
| 028-AC7 | ✅ | tests `[028-AC7]`: calls-wrong (site) |
| 028-AC8 | ✅ | tests `[028-AC8]`: calls-wrong (site) |
| 028-AC9 | ✅ | tests `[028-AC9]`: calls (site) |
| 028-AC10 | ✅ | tests `[028-AC10]`: calls (site): another page, a hidden tab for 18 seconds |
| 028-AC11 | ✅ | tests `[028-AC11]`: calls (server), calls (site) |
| 028-AC12 | ✅ | tests `[028-AC12]`: calls-look (site) |
| 028-AC13 | ✅ | tests `[028-AC13]`: calls (server), calls (site) |
| 028-AC14 | ✅ | tests `[028-AC14]`: calls (server), calls-wrong (site) |
| 028-AC15 | ✅ | tests `[028-AC15]`: calls (server), calls (site) |

## Checks (26 December 2026, on top of 010 at `98c1662`)
- [x] typecheck and lint, backend and web
- [x] backend tests, the whole suite: 960 passed. `files.test.ts` (9 tests) did not run: no `AWS_…` keys here
- [x] web unit tests: 161 passed
- [x] `prisma migrate diff`: the migrations and the schema agree
- [x] browser tests, the whole suite once, in Chromium on Linux: 968 of 977 passed. Of the 9 that failed 8 are known (`changes/012-reels/evidence.md`): 7 prepare video, and `viewer-once` 010-AC61. One was real: with the new buttons a long name made the page of a chat wider than the screen (`chat-look` 025-AC14). Repaired
- [x] after the repair the chats, calls, notifications and `sweep` again: 184 of 185. The one that failed was the test of a sleeping server itself, which moved the clock too early; repaired, then 24 of 24
- [ ] a call between two real networks, a real microphone and camera, a phone, Safari and Firefox: not run
- [ ] review: the reviewers of `aw` did not run, the plugin is not installed

The tests of the server were written after its code, those of the site after theirs: they were not seen to fail before the code.

## Found on the way
- A try to answer that failed had already reached the caller's browser, and then about 1 of 24 next tries did not connect. Now the callee's browser reaches the caller only after the server has taken its answer: 60 of 60.

## To know
- 028-AC14, a sleeping server: as in the chats, the call is made when the server wakes, if the window is still open. «Hang up» cancels it, and it is not made later.
- When the server's answer to «Call» itself is lost, the other person can see the call for up to 15 seconds: the caller's tab does not know its number and cannot end it.
- 028-AC15 comes from CR-018, whose text in the branch is still a draft.
