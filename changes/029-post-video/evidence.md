---
status: draft
change: "029"
---

# 029 — Evidence

"Browser" files are in web/e2e/, server files in backend/test/.

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 029-AC1 | ✅ | test `[029-AC1]` in post-video-create.spec.ts |
| 029-AC2 | ✅ | test `[029-AC2]` in post-video-create.spec.ts: the colours of the frame, the order, no zoom |
| 029-AC3 | ✅ | two tests `[029-AC3]` in post-video-create.spec.ts |
| 029-AC4 | ✅ | test `[029-AC4]` in post-video-create.spec.ts |
| 029-AC5 | ✅ | test `[029-AC5]` in post-video-create.spec.ts |
| 029-AC6 | ✅ | test `[029-AC6]` in post-video-publish.spec.ts: the order of the requests, the saved video and the cover |
| 029-AC7 | ✅ | four tests `[029-AC7]` in post-video-publish.spec.ts |
| 029-AC8 | ✅ | two tests `[029-AC8]` in post-video-publish.spec.ts |
| 029-AC9 | ✅ | test `[029-AC9]` in post-video-view.spec.ts |
| 029-AC10 | ✅ | two tests `[029-AC10]` in post-video-view.spec.ts: a press, the space, the arrows, a swipe |
| 029-AC11 | ✅ | test `[029-AC11]` in post-video-view.spec.ts |
| 029-AC12 | ✅ | test `[029-AC12]` in post-video-view.spec.ts: which files were asked for |
| 029-AC13 | ✅ | two tests `[029-AC13]` in post-video-view.spec.ts |
| 029-AC14 | ✅ | test `[029-AC14]` in post-video-view.spec.ts: a profile, Explore, «Saved»; the grid and the chat in postVideos.test.ts |
| 029-AC15 | ✅ | tests `[029-AC15]` in postVideos.test.ts |
| 029-AC16 | ✅ | tests `[029-AC16]` in postVideos.test.ts |
| 029-AC17 | ✅ | tests `[029-AC17]` in postVideos.test.ts |
| 029-AC18 | ✅ | tests `[029-AC18]` in postVideos.test.ts; the key of the video among the secrets of strangers.test.ts |
| 029-AC19 | ✅ | tests `[029-AC19]` in post-video-look.spec.ts: 360 to 1920 px, both themes and languages, the keyboard |

## Runs
- Red first: 21 of 22 tests of the server and all 20 of the browser failed on the old code.
- Server before the merge: 960 passed, one failed because the database was nearly empty (the Log of the plan). After the merge of 23740ea (bcaddf0): videos, posts, the feed, Reels, strangers, 120 of 120.
- Browser on bcaddf0, the files of this change, of the window of a post, Reels and «Saved»: 170 passed, 4 failed. All four were faults of tests: new words for a file that does not suit, «Pause» sought on closed slides too, and two old tests that did not know «Save» and the name of the button of 032. Repaired in 4c1d69d.
- Browser again on 4c1d69d (the look test already saved its pictures as files): the repaired files, the view and the look of a video, Stories: 99 of 99.
- The pictures of 360 and 1280 px were looked at in the light theme in Russian and the dark one in English: the order, the preparing, the feed, the page of a post. Nothing is cut or lies over another thing.

## Not proven
- The whole browser run and the whole server run after the merge: they are the lead's, on the joined branch.
- The joined branch has gone on since (020, the demo people); it is not merged here.
- Edge, Firefox, Safari and a real phone. The swipe was made with false touches in Chromium.
- The storage of the published site: the tests use a false one.
- `files.test.ts` was skipped: there are no keys of the storage here.
