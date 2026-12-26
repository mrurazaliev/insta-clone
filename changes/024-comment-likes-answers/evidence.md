---
status: review
change: "024"
---

# 024 — Evidence

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 024-AC1 | ✅ | tests `[024-AC1]` in backend/test/commentLikes.test.ts, web/e2e/comment-likes.spec.ts |
| 024-AC2 | ✅ | tests `[024-AC2]` in backend/test/commentLikes.test.ts |
| 024-AC3 | ✅ | tests `[024-AC3]` in web/e2e/comment-likes.spec.ts |
| 024-AC4 | ✅ | tests `[024-AC4]` in web/e2e/comment-answers.spec.ts; screenshot [laptop-answers](evidence/laptop-answers.png) |
| 024-AC5 | ✅ | tests `[024-AC5]` in backend/test/commentAnswers.test.ts, web/e2e/comment-answers.spec.ts |
| 024-AC6 | ✅ | tests `[024-AC6]` in backend/test/commentAnswers.test.ts, web/e2e/comment-answers.spec.ts; screenshot [phone-answers](evidence/phone-answers.png) |
| 024-AC7 | ✅ | tests `[024-AC7]` in backend/test/commentAnswers.test.ts, web/e2e/comment-answers.spec.ts |
| 024-AC8 | ✅ | tests `[024-AC8]` in backend/test/commentAnswers.test.ts, web/e2e/comment-answers.spec.ts |
| 024-AC9 | ✅ | tests `[024-AC9]` in backend/test/commentAnswers.test.ts, web/e2e/comment-answers.spec.ts |
| 024-AC10 | ✅ | tests `[024-AC10]` in backend/test/commentAnswers.test.ts, web/e2e/comment-answers.spec.ts |
| 024-AC11 | ✅ | tests `[024-AC11]` in backend/test/commentAnswers.test.ts, web/e2e/comment-answers.spec.ts |
| 024-AC12 | ✅ | tests `[024-AC12]` in backend/test/commentAnswers.test.ts, backend/test/commentLikes.test.ts |
| 024-AC13 | ✅ | tests `[024-AC13]` in backend/test/commentAnswers.test.ts, backend/test/commentLikes.test.ts |
| 024-AC14 | ✅ | tests `[024-AC14]` in web/e2e/comment-answers.spec.ts |

## Runs
- Joined with the chats (353fc21): browser tests of posts, comments, likes, answers and chats, 238 of 238. Types and lint of both packages are clean, unit tests of the site 155.
- Before the join (c83eb2a): the whole browser run 707 of 714; the 7 looked for the only paragraph of a post and now look for its caption, they pass in the run above. The whole server run 669 passed; `files.test.ts` needs keys of AWS and did not run.
- The screenshots were taken before the buttons of the chats came in.

## Not proven
- The browser tests of this change were written before the code but were not seen red: the queue for browser runs was taken until the code was ready.
