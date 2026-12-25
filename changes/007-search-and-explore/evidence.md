---
status: review
change: "007"
---

# 007 — Evidence

## Evidence
Server tests: `backend/test/search.test.ts`, `backend/test/explore.test.ts`. Browser tests: `web/e2e/search.spec.ts`, `web/e2e/explore.spec.ts`, `web/e2e/search-look.spec.ts`.

| AC | Status | Evidence |
|---|---|---|
| 007-AC1 | ✅ | tests `[007-AC1]` (server, browser); [phone](evidence/phone-search.png) |
| 007-AC2 | ✅ | tests `[007-AC2]` (server, browser) |
| 007-AC3 | ✅ | test `[007-AC3]` (server) |
| 007-AC4 | ✅ | test `[007-AC4]` (browser): the first answer comes after the second |
| 007-AC5 | ✅ | test `[007-AC5]` (browser) |
| 007-AC6 | ✅ | test `[007-AC6]` (browser); [phone](evidence/phone-search-empty.png) |
| 007-AC7 | ✅ | test `[007-AC7]` (browser) |
| 007-AC8 | ✅ | tests `[007-AC8]` (server, browser); [phone](evidence/phone-explore.png), [laptop](evidence/laptop-explore.png) |
| 007-AC9 | ✅ | tests `[007-AC9]` (server, browser) |
| 007-AC10 | ✅ | tests `[007-AC10]` (server, browser) |
| 007-AC11 | ✅ | test `[007-AC8] [007-AC11]` (browser) |
| 007-AC12 | ✅ | three tests `[007-AC12]` (browser) |
| 007-AC13 | ✅ | tests `[007-AC13]` (server) |
| 007-AC14 | ✅ | tests `[007-AC14]` (server) |
| 007-AC15 | ✅ | three tests `[007-AC15]` (browser: languages, themes, seven widths, keyboard); [dark, English](evidence/laptop-search.png) |

## Checks (25 December 2026)
- [x] typecheck and lint, backend and web
- [x] backend tests: 595 passed. `files.test.ts` (9 tests) did not run: no `AWS_…` keys on this computer
- [x] web unit tests: 148 passed
- [x] browser tests, the whole suite once: 579 of 598 passed, 19 failed:
  - 11 in `story-video.spec.ts` and one in `viewer-video.spec.ts`: they failed here before 007 too, and pass for the other developer;
  - one in `viewer-once.spec.ts`: fails in Edge for the other developer too;
  - 2 in `sweep.spec.ts`: `/explore` is not empty any more. **Open**: the file waits for the branch T20;
  - 2 in `name.spec.ts` and one in `offline.spec.ts`: the same reason, both files are adapted, and all their tests passed when run again;
  - one in `auth-screens.spec.ts` (002-AC8): the splash is sometimes still there. On the code before 007 (a3a7530) it fails too, 4 times of 16.
- [x] the author's own look through the diff
- [ ] review (gate 4): the reviewers of `aw` did not run, the plugin is not installed. The other developer has to review it

The browser tests ran in Microsoft Edge 159, not in the Chromium of Playwright. All new tests were written before the code. Before it 16 of the 17 browser tests failed; «my own post is not in Explore» asks only the server, which was ready by then.

## Changed in tests of others
`section.spec.ts`, `waking-section.spec.ts`, `name.spec.ts`: Explore gets an empty answer or one post, the checks are the same. `offline.spec.ts`: 001-AC22 goes to Messages instead of Explore, which has its own request now.

## Not done
- `sweep.spec.ts`, see above. Its checks for Explore (no scrolling sideways, contrast) are in `search-look.spec.ts` meanwhile.
- A real phone, Safari and Firefox, the real storage and database of Neon.

## Unsure about
- Capital and small Russian letters in Neon: it depends on the locale of that database.
