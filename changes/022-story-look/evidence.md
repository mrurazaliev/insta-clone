---
status: review
change: "022"
---

# 022 — Evidence

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 022-AC1 | ✅ | tests `[022-AC1]` in web/e2e/story-look.spec.ts |
| 022-AC2 | ✅ | tests `[022-AC2]` in web/e2e/story-look.spec.ts |
| 022-AC3 | ✅ | tests `[022-AC3]` in web/e2e/story-look.spec.ts |
| 022-AC4 | ✅ | tests `[022-AC4]` in web/e2e/story-look.spec.ts |
| 022-AC5 | ✅ | tests `[022-AC5]` in web/e2e/story-look.spec.ts |
| 022-AC6 | ✅ | tests `[022-AC6]` in web/e2e/story-look.spec.ts |
| 022-AC7 | ✅ | tests `[022-AC7]` in backend/test/storyAvatars.test.ts |
| 022-AC8 | ✅ | tests `[022-AC8]` in web/e2e/story-look.spec.ts |
| 022-AC9 | ✅ | tests `[022-AC9]` in web/e2e/story-look.spec.ts |

## Runs
- Joined with 023 and 024 (9a7c8e9): browser tests 228 of 228, types and lint clean.
- With the repairs of 010 (c035159): browser tests of Stories 282 passed, 2 failed. One was a test of the row that did not follow its authors, corrected in db952c6; the other is `waking-menu.spec.ts`, not about Stories. Tests of the server 699 passed; `files.test.ts` needs keys of AWS and did not run.

## Not proven
- Safari, Firefox and real phones were not tried.

## The joined code (4bd744f, quoted from the common run of 28 December 2026)
- [x] the server: 1212 of 1212, without `files.test.ts`, which needs the keys of the real storage
- [x] unit tests of the site: 196 of 196
- [x] the browser: 1271 of 1277; the 6 that failed passed when repeated. All 12 tests with an id of 022 are green.

`[022-AC3]` failed now and then: the picture caught the opening screen, which still covered the Story, 6 times of 120. The test waits for it now (7718f8c), 120 of 120. The site was not wrong.
