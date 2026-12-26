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
- The whole browser run after the join.
- Safari, Firefox and real phones were not tried.
