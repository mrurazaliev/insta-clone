---
status: review
change: "012"
---

# 012 — Evidence

## Evidence
Browser tests: `web/e2e/reel-create.spec.ts`, `reel-publish.spec.ts`, `reels.spec.ts`, `reel-post.spec.ts`, `reels-look.spec.ts`. «server» means `backend/test`.

| AC | Status | Evidence |
|---|---|---|
| 012-AC1 | ✅ | tests `[012-AC1]`: reel-create, reels |
| 012-AC2 | ✅ | tests `[012-AC2]`: reel-create, reel-publish |
| 012-AC3 | ✅ | tests `[012-AC3]`: reel-create |
| 012-AC4 | ✅ | tests `[012-AC4]`: reel-create, reel-publish (with sound only in Edge or Chrome) |
| 012-AC5 | ✅ | tests `[012-AC5]`: reel-create |
| 012-AC6 | ✅ | tests `[012-AC6]`: server, reel-publish (with sound only in Edge or Chrome) |
| 012-AC7 | ✅ | tests `[012-AC7]`: reel-publish |
| 012-AC8 | ✅ | tests `[012-AC8]`: server, reel-publish |
| 012-AC9 | ✅ | tests `[012-AC9]`: reel-publish («Cancel» while preparing only in Edge or Chrome) |
| 012-AC10 | ✅ | tests `[012-AC10]`: reel-create |
| 012-AC11 | ✅ | tests `[012-AC11]`: server |
| 012-AC12 | ✅ | tests `[012-AC12]`: server |
| 012-AC13 | ✅ | tests `[012-AC13]`: server |
| 012-AC14 | ✅ | tests `[012-AC14]`: server |
| 012-AC15 | ✅ | tests `[012-AC15]`: reels; [phone](evidence/phone-reels.png), [laptop](evidence/laptop-reels.png) |
| 012-AC16 | ✅ | tests `[012-AC16]`: reels |
| 012-AC17 | ✅ | tests `[012-AC17]`: reels |
| 012-AC18 | ✅ | tests `[012-AC18]`: reels |
| 012-AC19 | ✅ | tests `[012-AC19]`: server, reels |
| 012-AC20 | ✅ | tests `[012-AC20]`: reels |
| 012-AC21 | ✅ | tests `[012-AC21]`: reels |
| 012-AC22 | ✅ | tests `[012-AC22]`: server, reel-post; [laptop](evidence/laptop-feed.png) |
| 012-AC23 | ✅ | tests `[012-AC23]`: server, reel-post; [laptop](evidence/laptop-grid.png) |
| 012-AC24 | ✅ | tests `[012-AC24]`: reel-post |
| 012-AC25 | ✅ | tests `[012-AC25]`: server, reel-post |
| 012-AC26 | ✅ | tests `[012-AC26]`: reels, reel-post |
| 012-AC27 | ✅ | tests `[012-AC27]`: server |
| 012-AC28 | ✅ | tests `[012-AC28]`: reels-look |
| 012-AC29 | ✅ | tests `[012-AC29]`: reel-publish (published and seen whole everywhere), reels-frame (on a phone) |

## Checks (26 December 2026, joined with 010 at `910010a`)
- [x] typecheck and lint, backend and web
- [x] backend tests: 758 passed. `files.test.ts` (9 tests) did not run: no `AWS_…` keys here
- [x] web unit tests: 160 passed
- [x] `prisma migrate diff`: the migrations and the schema agree
- [x] browser tests, the whole suite once, in Chromium of Playwright on Linux: 803 of 813 passed, 10 failed:
  - 3 of publishing a Reel with sound (012-AC4, 012-AC6) and 3 of Stories (010-AC26): this Chromium cannot make AAC, `AudioEncoder.isConfigSupported` says no;
  - `[012-AC9]` and `[010-AC29]` «Cancel» while preparing: Chromium on Linux only;
  - `auth-screens.spec.ts` 002-AC8 (the splash is sometimes still there) and `viewer-once.spec.ts` 010-AC61: known from 007, they fail without 012 too.
- [x] in Edge 159 on Windows with Intel Iris Xe, on `bfe2791` (joined with 010 at `ef3d5f9`): `reel-create`, `reel-publish`, `reels`, `reel-post`, `reels-look`, `story-video`, `post-window` and `post-view`, 85 of 85. The 8 tests above about preparing a video are among them
- [x] review: the other developer read the code before the joining, without remarks about it. The reviewers of `aw` did not run, the plugin is not installed

The code of T5 and T6 was written before its tests, not after them as the plan says: they were not seen to fail without the code.

## Changed in tests of others
- `waking-section`, `waking-menu`, `offline`, `files`, `session`, `more-menu`, `preferences`, `section` (001-AC20): a plain section is needed there, and «Reels» has its own request now. They open «Notifications», which is the same screen; the checks are the same. 001-AC22 goes on to «Search».
- `section`, `sweep`, `name`: Reels get an empty answer or one Reel. The button of the empty section is «Create reel», as 012-AC21 says.

## Decided while building
- In the feed a video plays when at least a quarter of it is seen: less is not worth the traffic.
- In the feed there is no button for sound; on `/p/…` there is.
- An unfinished comment under a Reel is not lost: the cross, Escape and «Back» ask first, as in the window of a post.
- In the window of a post a Reel plays, and the one in the feed below it stops.
- A video stands still while another tab is open, as Stories do.

## Not done
- A real phone, Safari and Firefox, the real storage and database of Neon.

## The joined code (4bd744f, quoted from the common run of 28 December 2026)
- [x] the server: 1212 of 1212, without `files.test.ts`, which needs the keys of the real storage
- [x] unit tests of the site: 196 of 196
- [x] the browser: 1271 of 1277; the 6 that failed passed when repeated. All 49 tests with an id of 012 are green. One `[012-AC4]` and one `[012-AC6] [012-AC4]` failed first, the Wi-Fi had gone, and passed when repeated.

## Changed since by other features
- AC2, AC29: a horizontal video is taken too (CR-022).
- AC6: a circle stands where the percents were, a screen reader still hears them (036).
- AC15, AC20: the buttons and the comments stand beside the video from 768 and 1024 px (038).

## Open
- Nothing: the author confirmed the approval of the spec and the plan on 28 December («Утверждаю»). Habiba had approved both on 25 December, a merge had lost the status.
