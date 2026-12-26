---
status: review
change: "015"
---

# 015 — Evidence

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 015-AC1 | ✅ | tests `[015-AC1]`: close-friends (site), closeFriends (server); [phone](evidence/phone-close-friends.png) |
| 015-AC2 | ✅ | tests `[015-AC2]`: closeFriends (server) |
| 015-AC3 | ✅ | tests `[015-AC3]`: close-friends (site), closeFriends (server) |
| 015-AC4 | ✅ | tests `[015-AC4]`: close-friends (site) |
| 015-AC5 | ✅ | tests `[015-AC5]`: instant-send (site); [phone](evidence/phone-new-instant.png) |
| 015-AC6 | ✅ | tests `[015-AC6]`: instant-send (site), sendInstant (server) |
| 015-AC7 | ✅ | tests `[015-AC7]`: instant-send (site), sendInstant (server) |
| 015-AC8 | ✅ | tests `[015-AC8]`: instant-send (site), sendInstant (server) |
| 015-AC9 | ✅ | tests `[015-AC9]`: instant-open (site), openInstant (server); [phone](evidence/phone-messages.png) |
| 015-AC10 | ✅ | tests `[015-AC10]`: instant-open (site); [phone](evidence/phone-opened.png) |
| 015-AC11 | ✅ | tests `[015-AC11]`: instant-open (site), openInstant (server) |
| 015-AC12 | ✅ | tests `[015-AC12]`: openInstant (server) |
| 015-AC13 | ✅ | tests `[015-AC13]`: openInstant (server) |
| 015-AC14 | ✅ | tests `[015-AC14]`: closeFriends (server), instant-send (site), openInstant (server), sendInstant (server) |
| 015-AC15 | ✅ | tests `[015-AC15]`: instant-send (site), sendInstant (server) |
| 015-AC16 | ✅ | tests `[015-AC16]`: instants-look (site) |

## Checks (26 December 2026, on top of 014 at `81260ca`)
- [x] typecheck and lint, backend and web
- [x] backend tests, the whole suite: 808 passed. `files.test.ts` (9 tests) did not run: no `AWS_…` keys here
- [x] web unit tests: passed
- [x] `prisma migrate diff`: the migrations and the schema agree
- [x] browser tests, the whole suite once, in Chromium of Playwright on Linux: 845 of 855 passed. The 10 that failed fail in the same way without 015 (`changes/012-reels/evidence.md`): 8 prepare video, and `auth-screens` 002-AC8 and `viewer-once` 010-AC61
- [ ] a real camera of a phone: the tests see only that the field asks for it
- [ ] Edge, Safari and Firefox: not run
- [ ] review: the reviewers of `aw` did not run, the plugin is not installed

The server tests were seen to fail before the code. The site tests of T4–T6 were written before the code, but were first run after it; those of the look were written after it.

## Changed in tests of others
- `name`, `sweep`: the link of an empty section is looked for without «Close friends» of a profile. The checks are the same.

## Joined with 010 at `9d23510` (26 December 2026)
- «New Instant» and the row of waiting Instants stand in the new column of the chats.
- «Close friends» is a link under the header of my profile, not a second wide button: 026-AC3 wants one there.
- The whole suite was run once on the top of 014, 015 and 017, see `changes/017-notifications/evidence.md` of that branch.

## Decided while building
- Another group is another sending: choosing it after a lost answer gives a new `requestId`. If the first one did arrive, the server answers that the photo is missing, and the next try sends the photo anew to the new group.
- «Take a photo» stands only where the pointer is a finger: on a computer it would be the same choice of files.
- If the waiting Instants could not be loaded, the section says nothing (`specs/instants.md`).
