---
status: review
change: "017"
---

# 017 — Evidence

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 017-AC1 | ✅ | tests `[017-AC1]`: notifications (server), notifications (site); [phone](evidence/phone-list.png), [laptop](evidence/laptop-list.png) |
| 017-AC2 | ✅ | tests `[017-AC2]`: notifications (server) |
| 017-AC3 | ✅ | tests `[017-AC3]`: notifications (server) |
| 017-AC4 | ✅ | tests `[017-AC4]`: notifications (server), notifications (site) |
| 017-AC5 | ✅ | tests `[017-AC5]`: notifications (site) |
| 017-AC6 | ✅ | tests `[017-AC6]`: notifications-new (site), notificationsSeen (server); [phone](evidence/phone-number.png) |
| 017-AC7 | ✅ | tests `[017-AC7]`: notifications-new (site), notificationsSeen (server) |
| 017-AC8 | ✅ | tests `[017-AC8]`: notifications-new (site) |
| 017-AC9 | ✅ | tests `[017-AC9]`: notifications-new (site) |
| 017-AC10 | ✅ | tests `[017-AC10]`: notifications (site) |
| 017-AC11 | ⚠️ | tests `[017-AC11]`: notifications (server), notifications (site); a deleted publication and a Story that has ended stay as rows, proven. A deleted Story leaves no row, though the criterion asks for one: deleting erases its likes and comments (010-AC92), and the list is read from them |
| 017-AC12 | ✅ | tests `[017-AC12]`: notifications (server) |
| 017-AC14 | ✅ | tests `[017-AC14]`: notifications-panel (site); screenshots `evidence/laptop-panel.png`, `evidence/phone-panel.png` |
| 017-AC13 | ✅ | tests `[017-AC13]`: notifications-look (site) |

## Checks (26 December 2026, on top of 015 at `c638aa2`)
- [x] typecheck and lint, backend and web
- [x] backend tests, the whole suite: 818 passed. `files.test.ts` (9 tests) did not run: no `AWS_…` keys here
- [x] web unit tests: 160 passed
- [x] `prisma migrate diff`: the migrations and the schema agree
- [x] browser tests, the whole suite once, in Chromium of Playwright on Linux: 859 of 869 passed. The 10 that failed fail in the same way without 017 (`changes/012-reels/evidence.md`): 8 prepare video, and `auth-screens` 002-AC8 and `viewer-once` 010-AC61
- [ ] a real phone, Safari and Firefox: not run
- [ ] how fast the number is counted with many likes and comments: not measured
- [ ] review: the reviewers of `aw` did not run, the plugin is not installed

The tests were written before the code they check (server) or together with it (site), and were first run after it: they were not seen to fail before the code.

## Joined with 010 at `9d23510`, together with 014 and 015 (26 December 2026)
- [x] typecheck and lint; backend 857 passed, web unit 163 passed; the migrations and the schema agree
- [x] browser, the whole suite once in Chromium: 899 of 910 passed. Of the 11 that failed:
  - 3 were real: `reel-post` and `reels-look` did not know the new profile and «Send in a chat», `profile-look` 026-AC3 saw a second wide button. Repaired in 014 and 015, then these files and those of close friends, Instants, `name` and `sweep` were run again: 60 of 60;
  - 8 are known (`changes/012-reels/evidence.md`): 7 prepare video, and `viewer-once` 010-AC61

## Joined with 010 at `a708d73`, which has private accounts (26 December 2026)
- `FollowRequests` stands above the list, in the panel and on the page. It showed its `children` only when nobody waits; now it always shows them below the requests.
- What a private account has closed to the person has neither a photo, nor an id, nor the text of the comment: test `[017-AC11]` in `notifications` (server).
- [x] typecheck and lint; backend 912 passed, `files.test.ts` (9) has no `AWS_…` keys here
- [x] browser, the whole suite once in Chromium on Linux: 930 of 938 passed. The 8 that failed are known (`changes/012-reels/evidence.md`): 7 prepare video, and `viewer-once` 010-AC61
- [x] Edge 159 on Windows (Intel), 23 files at `3a394c0`: 203 of 203, among them the tests that prepare video

## Changed in tests of others
- `follow-requests`: an approved person stands in the notifications then, so the test looks at the heading of the requests and at their own rows.
- `chatNews` (server): the answer with the news has `notifications` too.

## Open
- 017-AC11: a deleted Story leaves no rows. Deleting it erases its likes and comments (010), and notifications are read from them.
- Whether follow requests count in the number of the menu is not decided: now they do not.

## Decided while building
- A row about a Story opens the viewer above the list, not its page: «Back» on the page of a Story leads to Home (010-AC56).
- The badge of the menu is one component, `shared/layout/nav-count.tsx`, for messages and notifications.

## The joined code (4bd744f, quoted from the common run of 28 December 2026)
- [x] the server: 1212 of 1212, without `files.test.ts`, which needs the keys of the real storage
- [x] unit tests of the site: 196 of 196
- [x] the browser: 1271 of 1277; the 6 that failed passed when repeated. All 26 tests with an id of 017 are green.

Looked at again on 28 December: `eraseStory` still erases views, likes and comments, so 017-AC11 stays as it is for a deleted Story. «Known limits» of the approved spec say the same as the code, the criterion says otherwise. The user decides which one stands.

## Changed since by other features
- A red dot stands in the menu, the number is heard by screen readers only (033).
- Missed calls, message requests and mentions in Stories are in the list too, and there are groups and filters (028, 031, 034).
