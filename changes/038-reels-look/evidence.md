---
status: review
change: "038"
---

# 038 — Evidence

## Evidence

| AC | Tests |
|---|---|
| 038-AC1 | `[038-AC1]`: reels-frame, 3 tests; pictures `wide-reel`, `tablet-reel`, `laptop-reel` |
| 038-AC2 | `[038-AC2]`: reels-frame, a horizontal video at 375 px too; picture `phone-reel` |
| 038-AC3 | `[038-AC3]`: reels-frame, 2 tests |
| 038-AC4 | `[038-AC4]`: reels-frame |
| 038-AC5 | `[038-AC5]`: reels-comments, 3 tests; pictures `wide-comments`, `laptop-comments` |
| 038-AC6 | `[038-AC6]`: reels-comments at 375 and 900 px; picture `phone-comments` |
| 038-AC7 | `[038-AC7]`: reels-comments, 2 tests; `[012-AC20]`: reels, 2 tests |
| 038-AC8 | `[038-AC8]`: reels-menu, 4 tests; pictures `*-menu` |
| 038-AC9 | `[038-AC9]`: reel-report; backend report |
| 038-AC10 | `[038-AC10]`: reel-report; backend report |
| 038-AC11 | `[038-AC11]`: reel-about, both languages; backend about; pictures `*-about` |
| 038-AC12 | `[038-AC12]`: reels-comments: with less motion nothing moves. That it moves smoothly otherwise is seen only by eye |
| 038-AC13 | `[038-AC13]`: reels-menu, 360 to 1920 px, two pairs of language and theme; the keyboard in reels-menu and reels-look |

The pictures are in `evidence/`: 360, 375, 768, 1024, 1440 and 1920 px.

## Runs — 2026-12-27

- Backend: report, about and the neighbours, 85 of 85; types and lint clean.
- Site: unit tests 195 of 195 on d3d1afc; types and lint clean.
- Browser, 84805dd: 148 of 153. Three failures of `[038-AC8]` were mistakes of the tests. `[038-AC7]` found a real one: with the comments open the keys still scrolled the Reels. `[029-AC14]` is not of 038: it did not find the icon of a video in a grid. It came from 033: 036 repaired the test for the grid of the search, and it is green now.
- Browser, bc01bdd without the fix of the keys: the menu and the comments, 19 of 19; `[038-AC7]` by chance, so the test became stricter.
- Browser, d3d1afc (with 036), 151 of 153: every `reel*` file, the likes, the comments, the menu, editing, deleting and the videos of posts. `[038-AC7]` with the fix is green. The two are mistakes of the tests: a press that did not get through (the splash of 036, a button still on its way) made Playwright scroll the list. The tests wait now.
- Browser, 149bb6e: the five changed test files, 23 of 23. The code of the site is the same as in the run before.

## To know

- The code and the tests of T1 to T5 were written together, so there was no separate red run.
- The section is dark in both themes.
- The row of the menu is «Редактировать», as at the posts; the spec says «Изменить».
- The emoji of the ready list are 32 px, on a phone too. The list is common with the captions and the chats.
