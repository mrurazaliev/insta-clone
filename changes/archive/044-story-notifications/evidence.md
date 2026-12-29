---
status: done
change: "044"
---

# 044 — Evidence

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 044-AC1 | ✅ | tests `[044-AC1]`: backend/test/notifications.test.ts (the list and the filter before and after), web/e2e/notifications.spec.ts (the rows on the site) |
| 044-AC2 | ✅ | test `[044-AC2]`: backend/test/notifications.test.ts, one row seen before and two new ones |
| 044-AC3 | ✅ | test `[044-AC3]`: backend/test/deleteStory.test.ts, an active Story and one erased from the archive |
| 044-AC4 | ✅ | test `[044-AC4]`: backend/test/deleteStory.test.ts, ten requests of the author, of the one who commented and of a stranger |

## Checks (29 December 2026), on 8583906
- [x] typecheck of the server and the site; lint of the changed files and of `backend/test`
- [x] tests of the server: 266 of 266, the files of Stories, the archive, Highlights, notifications, private Stories, activity and the demo data
- [x] browser tests: 60 of 60, every file of notifications, the deleting of a Story and follow requests

Red before the code: 6 of 20 in `deleteStory` and `notifications`. `[044-AC4]` was green before it too: a deleted Story was closed already, and the test guards that it stays so while rows are kept.

## Changed in older tests
- `[010-AC92]` and `[010-AC94]` in `deleteStory.test.ts`: a like and a comment without its text are left, as the new wording says. The other checks are the same.

## Not proven
- The rows of Stories deleted before this change do not come back: their data is erased.

## The joined code (f5e34f0, 29 December 2026, run by the lead)
Server 1216 of 1216 without `files.test.ts`, unit 196 of 196, browser 1285 of 1285 in Chromium; types and lint clean.
