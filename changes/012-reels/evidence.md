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

## Checks (26 December 2026)
- [x] typecheck and lint, backend and web
- [x] backend tests: 714 passed. `files.test.ts` (9 tests) did not run: no `AWS_…` keys here
- [x] web unit tests: 155 passed
- [x] `prisma migrate diff`: the migration and the schema agree
- [x] browser tests, the whole suite once, after the last change of the code: 710 of 720 passed, 10 failed:
  - 3 of publishing a Reel with sound (012-AC4, 012-AC6) and 3 of Stories (010-AC26): this Chromium cannot make AAC, `AudioEncoder.isConfigSupported` says no;
  - `[012-AC9]` and `[010-AC29]` «Cancel» while preparing: the same failure in the test of Stories, whose code 012 did not touch. The cause was not looked for;
  - `auth-screens.spec.ts` 002-AC8 (the splash is sometimes still there) and `viewer-once.spec.ts` 010-AC61: known from 007, they fail without 012 too.
- [x] the 8 tests about preparing a video, in Edge 159 on Windows with Intel Iris Xe, on `fc811d2`: they pass. All of `reel-create`, `reel-publish`, `reels`, `reel-post`, `reels-look` and `story-video` ran there: 62 of 62
- [ ] review (gate 4): the reviewers of `aw` did not run, the plugin is not installed. The other developer has to review it

The whole suite ran in Chromium of Playwright on Linux.

The code of T5 and T6 was written before its tests, not after them as the plan says: they were not seen to fail without the code.

## Changed in tests of others
- `waking-section`, `waking-menu`, `offline`, `files`, `session`, `more-menu`, `preferences`, `section` (001-AC20): a plain section is needed there, and «Reels» has its own request now. They open «Notifications», which is the same screen; the checks are the same. 001-AC22 goes on to «Search».
- `section`, `sweep`, `name`: Reels get an empty answer or one Reel. The button of the empty section is «Create reel», as 012-AC21 says.
- `post-tour.ts`: the caption is written into the field of the window. The page of a post has a field for comments too, and the text sometimes went there.

## Decided while building
- In the feed a video plays when at least a quarter of it is seen: less is not worth the traffic.
- In the feed there is no button for sound; on `/p/…` there is.
- A video stands still while another tab is open, as Stories do.

## Not done
- A real phone, Safari and Firefox, the real storage and database of Neon.
- Sending a Reel to a chat: 011.
