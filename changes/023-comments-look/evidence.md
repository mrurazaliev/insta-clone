---
status: review
change: "023"
---

# 023 — Evidence

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 023-AC1 | ✅ | tests `[023-AC1]` in web/e2e/post-window.spec.ts |
| 023-AC2 | ✅ | tests `[023-AC2]` in web/e2e/post-window.spec.ts |
| 023-AC3 | ✅ | tests `[023-AC3]` in web/e2e/post-view.spec.ts, web/e2e/post-window.spec.ts; screenshot [light-page](evidence/light-page.png) |
| 023-AC4 | ✅ | tests `[023-AC4]` in web/e2e/post-window.spec.ts |
| 023-AC5 | ✅ | tests `[023-AC5]` in web/e2e/post-window.spec.ts |
| 023-AC6 | ✅ | tests `[023-AC6]` in web/e2e/post-window.spec.ts |
| 023-AC7 | ✅ | tests `[023-AC7]` in web/e2e/post-view.spec.ts, web/e2e/post-window.spec.ts; screenshot [wide-window](evidence/wide-window.png) |
| 023-AC8 | ✅ | tests `[023-AC8]` in web/e2e/post-view.spec.ts, web/e2e/post-window.spec.ts; screenshot [phone-page](evidence/phone-page.png) |
| 023-AC9 | ✅ | tests `[023-AC9]` in web/e2e/comment-enter.spec.ts; screenshot [tablet-window](evidence/tablet-window.png) |
| 023-AC10 | ✅ | tests `[023-AC10]` in web/e2e/post-view.spec.ts |
| 023-AC11 | ✅ | tests `[023-AC11]` in web/e2e/post-view.spec.ts |
| 023-AC12 | ✅ | tests `[023-AC12]` in web/e2e/comment-enter.spec.ts |
| 023-AC13 | ✅ | tests `[023-AC13]` in web/e2e/comment-enter.spec.ts |
| 023-AC14 | ✅ | tests `[023-AC14]` in web/e2e/comment-enter.spec.ts |
| 023-AC15 | ✅ | tests `[023-AC15]` in web/e2e/comment-enter.spec.ts |
| 023-AC16 | ✅ | tests `[023-AC16]` in web/e2e/comment-enter.spec.ts |
| 023-AC17 | ✅ | tests `[023-AC17]` in web/e2e/post-view.spec.ts, web/e2e/post-window.spec.ts |
| 023-AC18 | ✅ | tests `[023-AC18]` in web/e2e/post-window.spec.ts |
| 023-AC19 | ✅ | tests `[023-AC19]` in web/e2e/back-guard.spec.ts |

## Runs
- Joined with the chats (353fc21): browser tests of posts, comments, likes, answers and chats, 238 of 238. Types and lint of both packages are clean, unit tests of the site 155.
- Before the join (c83eb2a): the whole browser run 707 of 714; the 7 looked for the only paragraph of a post and now look for its caption, they pass in the run above. The whole server run 669 passed; `files.test.ts` needs keys of AWS and did not run.
- The screenshots were taken before the buttons of the chats came in.

## Not proven
- The browser tests of this change were written before the code but were not seen red: the queue for browser runs was taken until the code was ready.
