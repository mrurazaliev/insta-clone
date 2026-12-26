---
status: review
change: "006"
---

# 006 — Evidence

## Evidence
Server tests: `backend/test/postLikes.test.ts`, `backend/test/postComments.test.ts`. Browser tests: `web/e2e/post-likes.spec.ts`, `web/e2e/post-comments.spec.ts`, `web/e2e/reactions-look.spec.ts`.

| AC | Status | Evidence |
|---|---|---|
| 006-AC1 | ✅ | tests `[006-AC1]` (server, browser); [phone](evidence/phone-feed.png) |
| 006-AC2 | ✅ | two tests `[006-AC2]` (server), ten requests at once |
| 006-AC3 | ✅ | test `[006-AC3]` (server) |
| 006-AC4 | ✅ | two tests `[006-AC4]` (browser) |
| 006-AC5 | ✅ | test `[006-AC5]` (browser): the feed is not answered again, so only the tab can know |
| 006-AC6 | ✅ | tests `[006-AC6]` (server, browser); [phone](evidence/phone-comments.png), [laptop](evidence/laptop-comments.png) |
| 006-AC7 | ✅ | tests `[006-AC7]` (server, browser) |
| 006-AC8 | ✅ | tests `[006-AC8]` (server, browser) |
| 006-AC9 | ✅ | tests `[006-AC9]` (server, browser) |
| 006-AC10 | ✅ | test `[006-AC10]` (browser) |
| 006-AC11 | ✅ | tests `[006-AC11]` (server, browser) |
| 006-AC12 | ✅ | tests `[006-AC12]` (server, browser) |
| 006-AC13 | ✅ | two tests `[006-AC13]` (browser) |
| 006-AC14 | ✅ | test `[006-AC14]` (browser) |
| 006-AC15 | ✅ | tests `[006-AC15]` (server, browser); [question](evidence/laptop-delete.png) |
| 006-AC16 | ✅ | two tests `[006-AC16]` (server) |
| 006-AC17 | ✅ | tests `[006-AC17]` (server, browser) |
| 006-AC18 | ✅ | tests `[006-AC18]` (server, browser) |
| 006-AC19 | ✅ | tests `[006-AC19]` (server) |
| 006-AC20 | ✅ | tests `[006-AC20]` (server, browser) |
| 006-AC21 | ✅ | three tests `[006-AC21]` (browser: languages, themes, seven widths, keyboard); [dark, English](evidence/laptop-dark.png) |

## Checks (25 December 2026)
- [x] typecheck and lint, backend and web
- [x] backend tests: 575 passed. `files.test.ts` (9 tests) did not run: no `AWS_…` keys on this computer
- [x] web unit tests: 148 passed
- [x] browser tests, the whole suite once: 568 of 581 passed. The other 13 are about Stories: 11 in `story-video.spec.ts`, one in `viewer-video.spec.ts`, one in `viewer-once.spec.ts`. The same 13 fail on the base branch (6b758c4) without this feature
- [x] the author's own look through the diff
- [ ] review (gate 4): the reviewers of `aw` did not run, the plugin is not installed. The other developer has to review it

The browser tests ran in Microsoft Edge, not in the Chromium of Playwright.

The server tests were written before the code and failed first. The browser tests were written after the code; with the lines in `post-card.tsx` and `post-screen.tsx` taken out, all 25 that ran against it failed.

## Changed in tests of others
`post.spec.ts`: 005-AC37 looks for the two buttons of the carousel instead of «no button at all», 005-AC16 looks for an empty line inside the post only, because the page now has a heart and a field. `post.test.ts` and `posts.ts`: the three new fields of a post.

## Not done
- A real phone, Safari and Firefox, the real storage and database of Neon, posts with very many likes.
- The new migration was applied only to the test database.

## Unsure about
- Why the 13 tests of Stories fail here. For the video ones the window says that the file could not be opened, so Edge is a likely reason; it was not proven.

## Fixed after the review (25 December 2026)
The number of comments could be wrong by one when a comment was sent or deleted while the next part of the list was on its way. That part is now asked for again. Two more browser tests, `[006-AC7]` and `[006-AC15]` «counted once», failed before the fix (47 instead of 46, 43 instead of 44).
