---
status: done
change: "014"
---

# 014 — Evidence

## Evidence
Browser tests: `web/e2e/reposts.spec.ts`, `repost-feed.spec.ts`, `repost-tab.spec.ts`, `reposts-look.spec.ts`. Server tests: `backend/test/reposts.test.ts`, `feedReposts.test.ts`, `repostGrid.test.ts`.

| AC | Status | Evidence |
|---|---|---|
| 014-AC1 | ✅ | tests `[014-AC1]`: reposts (server), reposts (site); [laptop](evidence/laptop-publication.png), [phone](evidence/phone-reels.png) |
| 014-AC2 | ✅ | tests `[014-AC2]`: reposts (server) |
| 014-AC3 | ✅ | tests `[014-AC3]`: reposts (server), reposts (site) |
| 014-AC4 | ✅ | tests `[014-AC4]`: reposts (site) |
| 014-AC5 | ✅ | tests `[014-AC5]`: feedReposts, repost-feed |
| 014-AC6 | ✅ | tests `[014-AC6]`: feedReposts, repost-feed |
| 014-AC7 | ✅ | tests `[014-AC7]`: feedReposts |
| 014-AC8 | ✅ | tests `[014-AC8]`: feedReposts |
| 014-AC9 | ✅ | tests `[014-AC9]`: repostGrid, repost-tab; [laptop](evidence/laptop-tab.png) |
| 014-AC10 | ✅ | tests `[014-AC10]`: repostGrid, repost-tab |
| 014-AC11 | ✅ | tests `[014-AC11]`: repost-tab |
| 014-AC12 | ✅ | tests `[014-AC12]`: feedReposts, repostGrid, repost-tab |
| 014-AC13 | ✅ | tests `[014-AC13]`: reposts (server) |
| 014-AC14 | ✅ | tests `[014-AC14]`: reposts (server), feedReposts, repostGrid, repost-tab |
| 014-AC15 | ✅ | tests `[014-AC15]`: reposts (server), reposts (site) |
| 014-AC16 | ✅ | tests `[014-AC16]`: reposts-look, repost-feed |

## Checks (26 December 2026, on top of 012 at `862d77c`)
- [x] typecheck and lint, backend and web
- [x] backend tests: 781 passed. `files.test.ts` (9 tests) did not run: no `AWS_…` keys here
- [x] web unit tests: 160 passed
- [x] `prisma migrate diff`: the migrations and the schema agree
- [x] browser tests, the whole suite once, in Chromium of Playwright on Linux: 820 of 835 passed. Of the 15 that failed:
  - 5 were tests of others that met the new button and tabs; after the changes below their three files passed, 22 of 22;
  - 10 fail in the same way without 014 (`changes/012-reels/evidence.md`): 8 prepare video, and `auth-screens` 002-AC8 and `viewer-once` 010-AC61
- [x] Edge 159 on Windows (Intel), `81260ca`, the 13 files that touch reposts, Reels, profiles and publications: 96 of 96 passed
- [ ] a real phone, Safari and Firefox: not run
- [ ] review: the reviewers of `aw` did not run, the plugin is not installed

The server tests and those of the button and the tab were seen to fail before the code. The site tests of the line in the feed and of the look were written together with the code or after it.

## Changed in tests of others
- `post`, `reels` (server): a publication has `reposts` and `reposted`, in the feed `repostedBy` too.
- `reels-look`: «Repost» stands between the comments and the sound in the order of the keyboard.
- `name`, `sweep`: the link of an empty section is looked for without the tabs of a profile. The checks are the same.

## Joined with 010 at `9d23510` (26 December 2026)
- «Repost» stands before the new «Send in a chat».
- `reel-post` and `reels-look` failed on the joined 010 as well: they did not know the new line of numbers in a profile and the new button. Both are brought up to date here.
- The whole suite was run once on the top of the three branches 014, 015 and 017, see `changes/017-notifications/evidence.md` of that branch.

## Joined with 010 at `a708d73`, which has private accounts (26 December 2026)
- Reposts follow `available(viewerId)` and `findOpenAccount`: tests `[014-AC14]` in `privateReposts`.
- The tabs are not shown in a profile that is closed to the viewer.

## Decided while building
- The tabs of a profile are icons with names for screen readers.
- `changeLike` of `features/reactions/api.ts` is exported and used for reposts too, so «the last wish wins» is written once.
- A repost taken back, or one's own publication deleted, above an open tab: the tab asks for its reposts again.

## The joined code (4bd744f, quoted from the common run of 28 December 2026)
- [x] the server: 1212 of 1212, without `files.test.ts`, which needs the keys of the real storage
- [x] unit tests of the site: 196 of 196
- [x] the browser: 1271 of 1277; the 6 that failed passed when repeated. All 22 tests with an id of 014 are green.

## Changed since by other features
- «Must NOT» says no notifications: the author gets one since 017.

## Open
- Nothing: the author confirmed the approval of the spec and the plan on 28 December («Утверждаю»). Habiba had approved both on 25 December, a merge had lost the status.
