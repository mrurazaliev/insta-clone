---
status: approved
change: "011"
spec: changes/011-post-in-story/spec.md
created: 2026-12-26
---

# 011 — Plan

## Approach

A Story gets a link to a post instead of a file. The picture is never copied: whoever opens the Story is asked about the post anew, through `available(viewerId)` of posts, the one place that decides who sees a post. So a deleted or closed post is gone from the Story by itself.

## Decisions

- D1 — `Story.postId`, empty for other Stories; `onDelete: SetNull`. Migration `20261226250000_post_in_story`. Such a Story has no files.
- D2 — In an answer the Story has `kind: 'post'`: it is one without a file. `storyFields` and `toStory` change in this one place.
- D3 — What is inside comes only with the links, not with the list: `GET /api/stories/:id/links` answers `{ post: { id, username, photo, isVideo } | null }`. The rule of one view of ADR-0015 stays as it is, and a renewed link asks about the post again.
- D4 — Sharing asks for more than seeing: the post must be `available` to the person and its author must not be private.
- D5 — The colour behind is one fixed dark colour: a browser does not let a page read the pixels of a picture from the storage.
- D6 — Features do not import each other. `sendPost` stays as it is; `between-features.tsx` gets `addToStory(postId)`, which the window «Send» calls. The window of the Story belongs to `stories/create/`.
- D7 — The window shows the frame before publishing. `GET /api/posts/:id/story-card` gives the same card as D3, or says why the post does not suit.
- D8 — One `requestId` for a window, and a repeat after a lost answer, as in `use-publish-story.ts`.
- D9 — `eraseStory` empties `postId` too. The limit of 20 an hour already counts every Story.
- D10 — The post is a link above the place of presses, as the names are (`onVisit`). A Reel opens where Reels open in a chat.

## Contracts

| Route | What |
|---|---|
| `POST /api/stories` | `{ requestId, post }` or, as now, `{ requestId, file, cover?, color, mentions }`; both or none: `bad_request`; a post that is gone: `attachment_gone`; a private author: `forbidden` |
| `GET /api/posts/:id/story-card` | `{ id, username, photo, isVideo }`, with the same refusals |
| `GET /api/stories/:id/links` | for `kind: 'post'`: `{ post }`, `null` when it is not available |
| the Story of a message | the same `kind` and `links` |

## Tasks

- [x] T1 — Server: the link to a post, sharing, watching, deleting · AC: 011-AC2, 011-AC4, 011-AC5, 011-AC8, 011-AC9, 011-AC10, 011-AC11, 011-AC12, 011-AC13 · files: backend/prisma/, backend/src/services/story.service.ts, backend/src/services/post.service.ts, backend/src/validation/story.schema.ts, backend/src/controllers/, backend/src/routes/, backend/test/postInStory.test.ts
- [x] T2 — Site: «Add to your story», the frame, the sending and its errors · AC: 011-AC1, 011-AC2, 011-AC3, 011-AC4, 011-AC5 · files: web/src/features/stories/create/, web/src/features/stories/api.ts, web/src/features/chats/send/send-post-window.tsx, web/src/shared/lib/between-features.tsx, web/src/shared/lib/i18n/, web/e2e/post-in-story.spec.ts
- [x] T3 — Site: the post in the viewer, the way to its page, «Post unavailable» · AC: 011-AC6, 011-AC7, 011-AC8, 011-AC10 · files: web/src/features/stories/story-frame.tsx, web/src/features/stories/viewer/, web/e2e/post-in-story.spec.ts
- [x] T4 — A walk on a phone and a computer, the runs, the evidence · AC: 011-AC14 · files: web/e2e/post-in-story-look.spec.ts, changes/011-post-in-story/evidence.md, specs/

## Proof

| AC | Task | How |
|---|---|---|
| 011-AC1, 011-AC3 | T2 | site: the frame, a failing server, a lost answer, one Story in the end |
| 011-AC2, 011-AC4, 011-AC5 | T1, T2 | server: one Story, the refusals; site: the ring and the texts |
| 011-AC6, 011-AC7 | T3 | site: the picture, the bar, the press on the post and beside it |
| 011-AC8, 011-AC10 | T1, T3 | server: a stranger, a follower and the author after deleting and closing; site: the text, the next Story |
| 011-AC9, 011-AC11, 011-AC12, 011-AC13 | T1 | server tests; the card joins `strangers.test.ts` |
| 011-AC14 | T4 | widths 360 to 1920 px, both themes and languages, the keyboard |

## Risks

- The branch starts from 029 (c6cfde6), which is not in the joined branch yet. 029 is merged first.
- `send-post-window.tsx`, `between-features.tsx` and the texts are shared with chats and calls: small additions only.
- The code that takes `files[0]!` for granted: `toStory`, `toLinks` and `readStoryForChat` are all in `story.service.ts`.

## Log

- 2026-12-26 — created as a draft together with the spec.
- 2026-12-26 — the user approved in the chat of this session («Утверждаю всё»): the spec with all four recommended answers, and this plan.
- 2026-12-26 — T1 is ready. All 11 new tests failed first. Beyond its file list: `deleteStory.test.ts` (an erased row has one more empty column, `postId`) and `strangers.test.ts` (the card among the addresses). In the nearly empty database `strangers.test.ts` failed once more for the reason in the Log of 029; in the filled one it passes.
- 2026-12-26 — the browser tests of T2 and T3 were written and committed before the code, but were not seen failing: the browser was busy with the run of another session, and the work is due tonight.
- 2026-12-26 — D6 in the code: the window has a provider of its own, `stories/create/share-post.tsx`, above the one of «Send» in `app/(main)/layout.tsx`, because «Send» has to reach it.
- 2026-12-26 — the joined branch at 8c81d85 is merged on the user's word («Да, влить»), 0a246f8.
- 2026-12-26 — T2 to T4 are ready; the code of T2 and T3 is one commit (cdc9e4f). The card of a post is in `stories/post-in-story.tsx`, used by the window and the viewer. The test of the look is in `post-in-story.spec.ts` and not in a file of its own.
