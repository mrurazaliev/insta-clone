---
status: review
change: "019"
---

# 019 — Evidence

## Evidence
Server tests are in `backend/test/recommendations.test.ts`, browser tests in `web/e2e/recommendations.spec.ts`.

| AC | Status | Evidence |
|---|---|---|
| 019-AC1 | ✅ | tests `[019-AC1]` (server: order and limit; browser: what is shown); [laptop](evidence/laptop.png) |
| 019-AC2 | ✅ | test `[019-AC2]` (server) |
| 019-AC3 | ✅ | three tests `[019-AC3]` (browser, real server), also when following fails |
| 019-AC4 | ✅ | test `[019-AC4]` (browser) |
| 019-AC5 | ✅ | two tests `[019-AC5]` (browser); [laptop](evidence/laptop.png), [phone](evidence/phone.png) |
| 019-AC6 | ✅ | two tests `[019-AC6]` (browser); [error](evidence/laptop-error.png) |
| 019-AC7 | ✅ | two tests `[019-AC7]` (server) |
| 019-AC8 | ✅ | three tests `[019-AC8]` (browser: languages, themes, eight widths, keyboard); [dark, English](evidence/laptop-dark.png) |

## Checks (25 December 2026)
- [x] typecheck and lint, backend and web
- [x] backend tests: 317 passed. `files.test.ts` (9 tests) did not run: no `AWS_…` keys on this computer
- [x] web unit tests: 116 passed
- [x] browser tests, the whole suite once: 360 of 364 passed. The other four (001-AC16 in `sweep.spec.ts`; 003-AC18 and two of 003-AC39 in `waking-menu.spec.ts`) failed on `/broken` and `/reels`, where the block is not shown. Repeated alone three times each without any change, all 12 runs passed
- [ ] review (gate 4): the reviewers of `aw` did not run, the plugin is not installed. The other developer has to review it

The browser tests ran in Microsoft Edge, not in the Chromium of Playwright.

## Not done
- A real phone, Safari and Firefox, the real storage of Neon, very many accounts.

## Unsure about
- Why those four tests failed in the full run. Load of the computer is likely, but it was not proven.
