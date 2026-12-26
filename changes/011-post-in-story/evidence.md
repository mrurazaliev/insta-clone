---
status: draft
change: "011"
---

# 011 — Evidence

"Browser" is web/e2e/post-in-story.spec.ts, "server" is backend/test/postInStory.test.ts.

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 011-AC1 | ✅ | browser: two tests, a photo, a video and a Reel; server: the card |
| 011-AC2 | ✅ | browser: one Story, the ring, the way back; server: two tests |
| 011-AC3 | ✅ | browser: a refusal, a lost answer, a repeat, one Story |
| 011-AC4 | ✅ | browser: the reason; server: a follower and the author |
| 011-AC5 | ✅ | browser: deleted while the window is open; server: deleted, closed, invented |
| 011-AC6 | ✅ | browser: the bar, the like, the comments; server: the list and the links |
| 011-AC7 | ✅ | browser: a press on the post and beside it |
| 011-AC8 | ✅ | browser: the words, the view, the next Story by itself; server: deleted and closed |
| 011-AC9 | ✅ | server: closed and opened again |
| 011-AC10 | ✅ | browser and server: from a chat, before and after deleting |
| 011-AC11 | ✅ | server; the card is also among the addresses of strangers.test.ts |
| 011-AC12 | ✅ | server: the post and its files stay |
| 011-AC13 | ✅ | server: neither, both, a post with mentions |
| 011-AC14 | ✅ | browser: 360 to 1920 px, English in the dark theme and Russian in the light one, the keyboard |

## Runs
- Red first: all 11 tests of the server. The browser tests were written before the code, but not seen failing: the browser was busy.
- After the merge of the joined branch 8c81d85 (0a246f8): unit tests of the site 175 of 175; the server files about Stories, posts, grids, Reels and private accounts 416 of 416; types and eslint clean.
- Browser on 0a246f8: this change, all of Stories, sending in a chat: 170 of 170.
- The pictures of 360 and 1280 px were looked at: the window, the post, «Post unavailable».
- After that run one word was changed: the Russian button is «Поделиться», as the spec says, not «Опубликовать». The test now looks for it, but this version of the test has not run in the browser.

## Not proven
- The whole browser run and the whole server run on this code: they are the lead's, on the joined branch.
- Russian in the dark theme and English in the light one: only the other two pairs were run.
- Edge, Firefox, Safari and a real phone.
