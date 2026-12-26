---
status: approved
change: "024"
spec: changes/024-comment-likes-answers/spec.md
created: 2026-12-26
---

# 024 — Plan

## Approach
An answer is a comment that knows its comment: `PostComment.parentId`. The list of a post gives only comments without a parent, each with its number of answers and likes; answers are asked for when they are unfolded. A like of a comment is a table like `PostLike`. Likes come first and are finished before the answers begin.

## Decisions
- D1 — One table for comments and answers: text, author, rights, limits and `requestId` are the same, and `_count.comments` of a post counts both by itself.
- D2 — The server keeps one level: for an answer to an answer it stores the parent of that answer. The site cannot make a second level.
- D3 — `onDelete: Cascade` from the comment to its answers and likes: the database removes them together.
- D4 — The heart uses the same way of saving as that of a post (one request after another, the last wish wins). `toggleLike` is made general, not copied.
- D5 — Answers are a separate infinite query per comment, by a button and not by scrolling: a list inside a list has no clear end.

## Files
Create: `backend/prisma/migrations/20261226140000_comment_likes_answers/migration.sql`, `backend/src/services/commentLike.service.ts`, `backend/src/controllers/commentLike.controller.ts`, `backend/test/commentLikes.test.ts`, `backend/test/commentAnswers.test.ts`, `web/src/features/reactions/components/comment-like.tsx`, `web/src/features/reactions/components/answers.tsx`, `web/e2e/comment-likes.spec.ts`, `web/e2e/comment-answers.spec.ts`.
Modify: own block of `backend/prisma/schema.prisma`; `postComment.service.ts`, `postComment.controller.ts`, `reaction.routes.ts`, a schema for the new comment of a post; `web/src/features/reactions/**`; own block of `en.ts` and `ru.ts`.

## Contracts
- `GET /api/posts/:id/comments` — each comment also has `likes`, `liked`, `answers` (how many); only comments without a parent; `count` is of all, with answers.
- `PUT` and `DELETE /api/posts/:id/comments/:commentId/like` → `{ likes, liked }`.
- `GET /api/posts/:id/comments/:commentId/answers?after=…` → `{ comments, next }`, from old to new, 20 in a part.
- `POST /api/posts/:id/comments` — also takes `answerTo`, the id of a comment or an answer. The new comment comes back with `parentId`. If that comment is gone: 404 `comment_not_found`.
- Data: `PostComment.parentId String?`, index `(parentId, createdAt)`; `PostCommentLike (commentId, accountId)`, the key is the pair. Old rows need no change.

## Tasks
- [x] T1 — Server: the likes of comments · AC: 024-AC2, 024-AC12, 024-AC13 · files: backend/prisma/schema.prisma, backend/prisma/migrations/20261226140000_comment_likes_answers/migration.sql, backend/src/services/commentLike.service.ts, backend/src/controllers/commentLike.controller.ts, backend/src/services/postComment.service.ts, backend/src/routes/reaction.routes.ts, backend/test/commentLikes.test.ts
- [x] T2 — Site: the heart and the number · AC: 024-AC1, 024-AC3 · files: web/src/features/reactions/api.ts, web/src/features/reactions/components/comment-like.tsx, web/src/features/reactions/components/comment-item.tsx, web/e2e/comment-likes.spec.ts
- [x] T3 — Server: answers · AC: 024-AC7, 024-AC8, 024-AC9, 024-AC10, 024-AC11, 024-AC12, 024-AC13 · files: backend/src/services/postComment.service.ts, backend/src/controllers/postComment.controller.ts, backend/src/routes/reaction.routes.ts, backend/src/validation/story.schema.ts, backend/test/commentAnswers.test.ts
- [x] T4 — Site: answers · AC: 024-AC4, 024-AC5, 024-AC6, 024-AC7, 024-AC8, 024-AC9, 024-AC10, 024-AC11, 024-AC14 · files: web/src/features/reactions/api.ts, web/src/features/reactions/components/answers.tsx, web/src/features/reactions/components/comments.tsx, web/src/features/reactions/components/comment-item.tsx, web/src/features/reactions/components/comment-form.tsx, web/src/features/reactions/components/delete-comment.tsx, web/src/shared/lib/i18n/en.ts, web/src/shared/lib/i18n/ru.ts, web/e2e/comment-answers.spec.ts
- [ ] T5 — The whole run and a look with one's own eyes · AC: all · files: changes/024-comment-likes-answers/evidence.md

## Coverage matrix
| AC | Task | Proven by |
|---|---|---|
| 024-AC1 | T2 | e2e: like and take back, the number after a reload, no zero |
| 024-AC2 | T1 | server: ten requests at once give one like |
| 024-AC3 | T2 | e2e: an error of the server: the heart and the number are as before, the message |
| 024-AC4 | T4 | e2e: the focus, «@name », the line above the field, the cross |
| 024-AC5 | T4 | e2e: the answer stands under its comment, the number of the post grows |
| 024-AC6 | T4 | e2e: folded, unfolded in the order of time, folded again |
| 024-AC7 | T3, T4 | server: 25 answers in two parts while a new one comes; e2e: the button and its error |
| 024-AC8 | T3, T4 | server: the parent of an answer to an answer; e2e: where it stands |
| 024-AC9 | T3, T4 | server: answers and likes are gone, the number; e2e: the question and the number |
| 024-AC10 | T3, T4 | server: 404 with its code; e2e: the message, the text stays |
| 024-AC11 | T3, T4 | server: the same `requestId` twice; e2e: a lost answer |
| 024-AC12 | T1, T3 | server: a guest, another post, a deleted one |
| 024-AC13 | T1, T3 | server: the 61st like, the 21st comment together with answers |
| 024-AC14 | T4 | e2e: 360 to 1920 px, both languages and themes, only the keyboard |

## Risks
- Habiba's Reels (012) use the same comments: the new fields are additions, nothing that exists changes its meaning except that the list has no answers in it.
- The migration stands after that of Reels (20261226120000). It touches other tables, so the order does not matter to it.
- If the evening is too short, T1 and T2 can be handed in without the answers: `parentId` then stays empty.

## Log
- 2026-12-26 — created.
- 2026-12-26 — approved: автор в чате, «Утверждаю 023 и 024».
- 2026-12-26 — T1–T4 also needed files the lists do not name: `middlewares/errors.ts` (`comment_not_found`), `lib/parts.ts` (`newerThan`), `shared/ui/change-error.tsx` («Комментарий удалён»), and the older tests that check the whole shape of a comment.
