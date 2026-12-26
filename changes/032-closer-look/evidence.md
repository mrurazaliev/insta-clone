---
status: review
change: "032"
---

# 032 — Evidence

## Evidence
Server tests: `backend/test/feed.test.ts`, `feedReposts.test.ts`, `searchPosts.test.ts`, `saved.test.ts`, `strangers.test.ts`. Browser tests: `web/e2e/menu.spec.ts`, `home-look.spec.ts`, `search.spec.ts`, `search-posts.spec.ts`, `saved.spec.ts`, `first-steps.spec.ts`, `closer-look.spec.ts`.

| AC | Status | Evidence |
|---|---|---|
| 032-AC1 | ✅ | tests `[032-AC1]`: menu; [wide](evidence/wide-home.png) |
| 032-AC2 | ✅ | tests `[032-AC2]`: menu; [open](evidence/wide-menu.png), [beside the panel of notifications](evidence/wide-panel.png) |
| 032-AC3 | ✅ | tests `[032-AC3]`: menu |
| 032-AC4 | ✅ | tests `[032-AC4]`: menu |
| 032-AC5 | ✅ | tests `[032-AC5]`: feed |
| 032-AC6 | ✅ | tests `[032-AC6]`: feed, home-look |
| 032-AC7 | ✅ | tests `[032-AC7]`: home-look; [phone](evidence/phone-home.png), [wide](evidence/wide-home.png) |
| 032-AC8 | ✅ | tests `[032-AC8]`: home-look |
| 032-AC9 | ✅ | tests `[032-AC9]`: search, search-posts |
| 032-AC10 | ✅ | tests `[032-AC10]`: searchPosts, search-posts; [phone](evidence/phone-search.png), [wide](evidence/wide-search.png) |
| 032-AC11 | ✅ | tests `[032-AC11]`: searchPosts |
| 032-AC12 | ✅ | tests `[032-AC12]`: search-posts |
| 032-AC13 | ✅ | tests `[032-AC13]`: search-posts |
| 032-AC14 | ✅ | tests `[032-AC14]`: saved, on the server and the site |
| 032-AC15 | ✅ | tests `[032-AC15]`: saved |
| 032-AC16 | ✅ | tests `[032-AC16]`: saved, on the server and the site; [phone](evidence/phone-saved.png), [wide](evidence/wide-saved.png) |
| 032-AC17 | ✅ | tests `[032-AC17]`: saved, on the server and the site |
| 032-AC18 | ✅ | tests `[032-AC18]`: saved |
| 032-AC19 | ✅ | tests `[032-AC19]`: first-steps |
| 032-AC20 | ✅ | tests `[032-AC20]`: first-steps; [phone](evidence/phone-steps.png), [wide](evidence/wide-steps.png) |
| 032-AC21 | ✅ | tests `[032-AC21]`: saved, strangers |
| 032-AC22 | ✅ | tests `[032-AC22]`: closer-look |

## Checks (26 December 2026, on 76a8437, joined with 98c1662)
- [x] typecheck, backend and web
- [x] lint of the changed files, backend and web
- [x] server tests: 964 of 964 in one run. `files.test.ts` did not run: it needs the keys of the storage
- [x] browser tests around the change: 232 of 233 in one run (menu, Home, search, the saved, first steps, notifications, close friends, Instants, private accounts, profiles, the waiting for a sleeping server, the sweep of all screens)
- [x] the one that failed: `waking-section` «a section opened during the wait has its own 90 seconds» [003-AC14]. Repeated, it failed 7 of 10. The test moved the clock when the address had changed, before the section was on the screen, and the 90 seconds of a section start there. Now it waits for the field of the search first: 10 of 10, and the whole file 17 of 17. The code of the site did not change
- [x] the pictures looked at by eye, 390 and 1440 px
- [ ] the whole browser suite: not run here, the lead runs it on the joined branch
- [ ] a real phone, Safari and Firefox: not run
- [ ] review by the lenses of `aw`: not run

«Saved» with a photo and a Reel together, each opened, has a test. A post with a video waits for 029.

## Changed in tests of others
- `feed`, `feedReposts`, `reels` 012-AC22, `demoSite` 020-AC4: the order of the feed is the new one (R-068).
- `/explore` was the quiet page of many browser tests; now it is `/search`, and «Explore» is not in the menu.
- `notifications-panel` 017-AC14: the panel stands at 72 px at every width, beside the menu of icons; before it was 240 px from 1280 px.
- `section`, `session`, `splash`: the list of sections is shorter.
- `waking-section` 003-AC14: waits for the field of the search before the clock moves.

## Joined with others
- Notifications and close friends (015, 017): the panel stands beside the narrow menu, and the menu opens above it.
- `section-screen.tsx` is gone: no section uses it any more.
- The migration is `20261226220000_saved_posts`, after those of the others.
