---
status: approved
change: "006"
spec: changes/006-likes-and-comments/spec.md
created: 2026-12-25
---

# 006 — Plan

## Approach
Likes and comments of Stories (010) are already in the base branch: this feature does the same for posts, with the same limits, texts and behaviour. Two new tables and one router on the server, one new folder `web/src/features/reactions` on the site. Files of posts get only what cannot live elsewhere. No new packages.

The branch starts from `work/2026-12-25-010-stories-photo-video` (6b758c4), which contains 004.

## Decisions
- D1 — Tables `PostLike` and `PostComment` next to `StoryView` and `StoryComment`: every row has a real foreign key, and Stories stay as they are. The names are agreed with the other developer. The migration is `20261225180000_reactions`, later than the one of the chats (20261225170000).
- D2 — `PostLike` has the primary key `(postId, accountId)`: the database itself allows one like. `PUT` and `DELETE` set a state, so a repeated request changes nothing. Unlike a Story, one's own post can be liked.
- D3 — Numbers are counted when a post is read, by index. `_count` goes into `postFields`; whether the viewer likes the post is one lookup by primary key in `toPost`. `readFeed` stays untouched.
- D4 — `PostComment` follows `StoryComment`: `requestId` and `@@unique([authorId, requestId])`, saved under `lockAccount`; the same `requestId` for another post is `bad_request`. The rules for the text are the shared `newCommentSchema`, the parts are `olderThan` and `toPart`.
- D5 — A deleted comment is deleted for good. Rows of a hidden post stay, so a restored post (R-086) gets its likes and comments back.
- D6 — The limits `likesPer…` and `commentsPer…` of `limits.ts` are used as they are, so `limits.ts` does not change. One person has one common number for posts and Stories, as R-062 says it.
- D7 — The heart changes at once; requests about one post go one after another and the last wish wins, as in `like-button.tsx` of Stories. The answer brings the real number, and the list of comments brings its `count`: the site sets numbers and never adds to them in the feed, so a part that arrives late cannot count twice.
- D8 — Requests of the site are named `savePostLike`, `getPostComments`, `createPostComment`, `deletePostComment`: Stories already have `saveLike`, `getComments` and others in the same `baseApi`, and a second one with the same name is ignored.
- D9 — The components are written after those in `stories/viewer/`, but not shared with them: those live in a sheet and speak about Stories. They add the avatar and the link to the author. Shared parts are taken: `Avatar`, `Spinner`, `ChangeError`, `Confirm`, `timeAgo`, `useFurthestSeen`, `text-rules`.
- D10 — The texts `comment.*`, `story.like`, `story.unlike`, `story.likes` and `post.unavailable` exist in both languages. `en.ts` and `ru.ts` change only if one more is needed, in one block.

No decision here needs a new ADR.

## Contracts
| Request | Answer |
|---|---|
| every answer with a post | also `likes: number`, `liked: boolean`, `comments: number` |
| `PUT`, `DELETE /api/posts/:id/like` | `{ likes, liked }` |
| `GET /api/posts/:id/comments?after=<time>_<id>` | `{ count, comments: Comment[], next: string \| null }` |
| `POST /api/posts/:id/comments`, `{ requestId, text }` | `Comment`, 201, or 200 when it was there |
| `DELETE /api/posts/:id/comments/:commentId` | 204, also when it is already deleted |

`Comment`: `id`, `author` (username), `authorAvatar` (link for 15 minutes or `null`), `text`, `createdAt`, `mayDelete`.
Refusals: `bad_request`, `login_required`, `forbidden`, `not_found`, `too_many_requests`.

## Tasks
- [x] T1 — Server: the tables, likes, the new fields of a post · AC: 006-AC1, 006-AC2, 006-AC3, 006-AC18, 006-AC19 · files: backend/prisma/schema.prisma, backend/prisma/migrations/20261225180000_reactions/migration.sql, backend/src/services/postLike.service.ts, backend/src/controllers/postLike.controller.ts, backend/src/routes/reaction.routes.ts, backend/src/app.ts, backend/src/services/post.service.ts, backend/test/postLikes.test.ts, backend/test/post.test.ts
- [x] T2 — Server: reading, writing and deleting comments · AC: 006-AC6, 006-AC7, 006-AC8, 006-AC9, 006-AC12, 006-AC15, 006-AC16, 006-AC17, 006-AC18, 006-AC19 · files: backend/src/services/postComment.service.ts, backend/src/controllers/postComment.controller.ts, backend/src/routes/reaction.routes.ts, backend/test/postComments.test.ts
- [x] T3 — Server: the limits per minute on the new routes · AC: 006-AC20 · files: backend/src/routes/reaction.routes.ts, backend/test/postLikes.test.ts, backend/test/postComments.test.ts
- [x] T4 — Site: the heart and the numbers under a post, in the feed and on its page · AC: 006-AC1, 006-AC4, 006-AC5, 006-AC14, 006-AC20 · files: web/src/features/reactions/api.ts, web/src/features/reactions/components/post-actions.tsx, web/src/features/posts/api.ts, web/src/features/posts/components/post-card.tsx, web/e2e/posts.ts, web/e2e/post.spec.ts, web/e2e/post-likes.spec.ts
- [x] T5 — Site: the list of comments and the field · AC: 006-AC6, 006-AC7, 006-AC8, 006-AC9, 006-AC10, 006-AC11, 006-AC12, 006-AC13, 006-AC20 · files: web/src/features/reactions/api.ts, web/src/features/reactions/components/comments.tsx, web/src/features/reactions/components/comment-form.tsx, web/src/features/posts/components/post-screen.tsx, web/e2e/post-comments.spec.ts
- [x] T6 — Site: deleting a comment with a question · AC: 006-AC15, 006-AC17 · files: web/src/features/reactions/components/delete-comment.tsx, web/src/features/reactions/components/comments.tsx, web/e2e/post-comments.spec.ts
- [x] T7 — Both languages and themes, phone and laptop, keyboard and names for screen readers · AC: 006-AC21 · files: web/e2e/reactions-look.spec.ts

Before T1 all checks run once on the base branch, so that a failure that was there before is known. After T7: all checks, screenshots, `evidence.md`, the delta to `specs/`, the text of the pull request.

## Coverage matrix
| AC | Task | Proven by |
|---|---|---|
| 006-AC1 | T1, T4 | tests `[006-AC1] a like is put and taken back, also after a reload` (server and site) |
| 006-AC2 | T1 | test `[006-AC2] many requests at once make one like` (server) |
| 006-AC3 | T1 | test `[006-AC3] a post says its numbers and whether I like it, and no names` (server) |
| 006-AC4 | T4 | test `[006-AC4] a like that failed goes back and says so` (site) |
| 006-AC5 | T4 | test `[006-AC5] the feed and the page of a post show the same like` (site) |
| 006-AC6 | T2, T5 | tests `[006-AC6] comments, the newest first, with their authors` (server and site) |
| 006-AC7 | T2, T5 | tests `[006-AC7] a new comment is first and counted, others see it` (server and site) |
| 006-AC8 | T2, T5 | tests `[006-AC8] an empty or too long comment is not accepted` (server and site) |
| 006-AC9 | T2, T5 | tests `[006-AC9] the text stays after an error, a repeat makes no second comment` (server and site) |
| 006-AC10 | T5 | test `[006-AC10] no second sending, waking up is said` (site) |
| 006-AC11 | T5 | test `[006-AC11] HTML in a comment is only text` (site) |
| 006-AC12 | T2, T5 | tests `[006-AC12] parts neither repeat nor miss a comment` (server and site) |
| 006-AC13 | T5 | test `[006-AC13] loading, an error and no comments, the post stays` (site) |
| 006-AC14 | T4 | test `[006-AC14] the number of comments opens them` (site) |
| 006-AC15 | T2, T6 | tests `[006-AC15] its author and the author of the post delete a comment` (server and site) |
| 006-AC16 | T2 | test `[006-AC16] nobody else can delete it` (server) |
| 006-AC17 | T2, T6 | tests `[006-AC17] a deletion that failed says so, one already deleted disappears` (server and site) |
| 006-AC18 | T1, T2 | tests `[006-AC18] a post that is not available is not found` (server) |
| 006-AC19 | T1, T2 | tests `[006-AC19] a guest is refused, the author comes from the session` (server) |
| 006-AC20 | T3, T4, T5 | tests `[006-AC20] too many likes or comments in a minute` (server and site) |
| 006-AC21 | T7 | test `[006-AC21] languages, themes, widths and the keyboard` (site), screenshots |

## Risks
- Another agent is changing `app.ts`, `schema.prisma` and the texts for chats, and the base branch still moves. Our lines stay in one block each, and the base is merged in before the pull request.
- The relations of the two tables add lines inside `Post` and `Account` of `schema.prisma`: Prisma cannot have them elsewhere.
- The new buttons and the link in every post can break tests that count buttons or links, `post.spec.ts` for certain. What they check must not become weaker. The other developer allowed test files to be changed.
- Counting likes for every shown post costs time when a post has very many. Enough for this site.
- The components of comments exist twice, for Stories and for posts. They can be joined later, when nobody is changing Stories.

## Log
- 2026-12-25 — created as a draft before the approval of the spec.
- 2026-12-25 — rewritten after the answers of the other developer and the code of the branch with Stories: names, places of shared files, the limits that exist, the date of the migration.
- 2026-12-25 17:48 UTC — approved by Habiba on the decision card, together with the spec.
