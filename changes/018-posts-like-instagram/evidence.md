---
status: review
change: "018"
---

# 018 — Evidence

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 018-AC1 | ✅ | tests `[018-AC1]`: post-menu, edit-post; [phone-menu](evidence/phone-menu.png), [wide-menu](evidence/wide-menu.png) |
| 018-AC2 | ✅ | tests `[018-AC2]`: post-menu |
| 018-AC3 | ✅ | tests `[018-AC3]`: post-menu |
| 018-AC4 | ✅ | tests `[018-AC4]`: post-menu |
| 018-AC5 | ✅ | tests `[018-AC5]`: post-menu |
| 018-AC6 | ✅ | tests `[018-AC6]`: postDetails, post-details |
| 018-AC7 | ✅ | tests `[018-AC7]`: postDetails, post-details |
| 018-AC8 | ✅ | tests `[018-AC8]`: postDetails, post-details |
| 018-AC9 | ✅ | tests `[018-AC9]`: postDetails, draft, post-details; [wide-edit](evidence/wide-edit.png), [phone-edit](evidence/phone-edit.png) |
| 018-AC10 | ✅ | tests `[018-AC10]`: postDetails, post-details |
| 018-AC11 | ✅ | tests `[018-AC11]`: postDetails, post-details |
| 018-AC12 | ✅ | tests `[018-AC12]`: postDetails |
| 018-AC13 | ✅ | tests `[018-AC13]`: caption-window; [phone-caption](evidence/phone-caption.png), [wide-caption](evidence/wide-caption.png) |
| 018-AC14 | ✅ | tests `[018-AC14]`: caption-window |
| 018-AC15 | ✅ | tests `[018-AC15]`: photo-look; the function that changes pixels is proven by `web/test/photo-look.test.ts`; [phone-filters](evidence/phone-filters.png), [wide-filters](evidence/wide-filters.png), [phone-settings](evidence/phone-settings.png), [wide-settings](evidence/wide-settings.png) |
| 018-AC16 | ✅ | tests `[018-AC16]`: photo-look |
| 018-AC17 | ✅ | tests `[018-AC17]`: photo-look |
| 018-AC18 | ✅ | tests `[018-AC18]`: photo-look; the draft is proven by `web/test/draft.test.ts` |
| 018-AC19 | ✅ | tests `[018-AC19]`: photo-look |
| 018-AC20 | ✅ | tests `[018-AC20]`: post-details, photo-look |
| 018-AC21 | ✅ | tests `[018-AC21]`: post-details |
| 018-AC22 | ✅ | tests `[018-AC22]`: post-details-look, photo-look |

## Checks (26 December 2026)
- [x] typecheck and lint of the changed files, backend and web
- [x] server tests of the touched files: 144 of 144, after 029 was joined. The whole server suite was not run by me
- [x] unit tests of the site: 174 of 175 after 029; the one that failed (`i18n`, the old name «Edit caption») was repaired, then 8 of 8. With the filters `draft`, `photo-look` and `i18n` were run, all pass
- [x] browser tests around the change, before 029 and the filters were joined: 77 of 82. The five had one cause: the line with the time was a second paragraph of the post. It is a `div` now
- [x] the whole browser run of the lead on add1597, with 029 and the filters: 1088 of 1090. The two were not of 018: `chat-post` 009-AC64, an old number of buttons, repaired, and `waking-feed` 005-AC74, once; both files then three times, 24 of 24. By the message of the lead
- [x] pictures of a phone (390 px) and a wide screen (1440 px), looked at. «Edited» and the mark under a post are not on them
- [ ] a real phone, Safari and Firefox: not run
- [ ] review by the lenses of `aw`: not run

## Changed in tests of others
- `edit-post`, `delete-post`, `post-keyboard`, `back-guard`, `waking-post`: the menu «…» is a window.
- `create-publish`, `create-errors`, `create-leave`, `post-keyboard`, `post-video-look`, `post-tour`: one step more before the caption.
- `i18n` 005-AC68: «Edit» instead of «Edit caption», and the new texts.
- `post-details-look` 018-AC22 was wrong when it was written: it expected the focus in the caption. Now it expects it inside the window.

## Joined with others
- 029: a video in a post has no alternative text and no filters. `photo-carousel.tsx` was joined by hand.
- The migration is `20261226240000_post_details`.
