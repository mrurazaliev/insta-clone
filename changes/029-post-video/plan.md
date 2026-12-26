---
status: approved
change: "029"
spec: changes/029-post-video/spec.md
created: 2026-12-26
---

# 029 — Plan

## Approach

A video in a post is a photo, its cover, with a video attached to it. The cover goes the way of every photo: the order, the limit of 30, the grids and the chats already work with it. Only the player, the preparing and the file of the video are new, and all three are taken from Stories and Reels.

## Decisions

- D1 — A table `PostVideo`, one to one with `Photo`: `photoId`, `fileKey`, `hasSound`, `ready`, `createdAt`. A Reel keeps its own table.
- D2 — The site draws the first frame into the shape of the post with black sides and sends it as a photo. Then it sends the video for this photo.
- D3 — A photo whose video is not ready cannot join a post. The video goes with its photo when nobody used them.
- D4 — An answer with a post keeps `photos` as it is and gets `videos`, as long as `photos`: `{ link, hasSound }` or `null`. Whoever knows nothing about videos shows the covers.
- D5 — The preparing is `prepareVideo` of Stories, one video at a time. What is ready and what was sent is remembered by the file, as in `use-publish-reel.ts`.
- D6 — The player of Reels takes a link, a cover and a way to get a new link, not a whole post. Reels and slides share it.
- D7 — Links go through `available(viewerId)` of 008, as those of photos do. `postFields` and `toPost` get the videos in one place, so the feed, the reposts in it and the page of a post have them without a change of their own.
- D8 — Such a post keeps `kind: 'photo'`: `video` in Prisma means a Reel. So Explore shows it (`postsOfOthers`) and the page of Reels does not.
- D9 — `gridFields` and `toGridPost` also say whether the first slide has a video. Profiles, Explore, reposts and search take it from there. Chats (`readPostInChat`) and notifications take the small photo, which is the cover, so nothing changes in them.
- D10 — In a grid the icon of a video and the icon of several photos have the same corner (`grid-photo.tsx`): with a video first only the icon of a video is shown.
- D11 — `deleteUnused` learns of one more file of a row, the video. The row of `PostVideo` goes with its photo.
- D12 — When the shape of the post changes, the covers are drawn and the videos sent again, but not prepared again.

## Contracts

| Route | What |
|---|---|
| `POST /api/photos/:id/video` | the video for my waiting photo; `{ id }`; again replaces nothing and answers the same; 60 an hour |
| `POST /api/posts` | as now; more than 5 videos: `bad_request`; a video that is not ready: `photos_missing` |
| every post in an answer | gets `videos` |
| a grid | `isVideo` is also true when the first slide is a video |

## Tasks

- [x] T1 — Server: the table, sending a video, the checks, the cleaning, the answers · AC: 029-AC14, 029-AC15, 029-AC16, 029-AC17, 029-AC18 · files: backend/prisma/, backend/src/services/postVideo.service.ts, backend/src/services/photo.service.ts, backend/src/services/post.service.ts, backend/src/lib/deleteUnused.ts, backend/src/controllers/, backend/src/routes/photo.routes.ts, backend/test/postVideos.test.ts
- [x] T2 — Site: a video in the window of a new post: choosing, order, reasons, limits · AC: 029-AC1, 029-AC2, 029-AC3, 029-AC4, 029-AC5 · files: web/src/features/posts/create/, web/src/shared/lib/i18n/, web/e2e/post-video-create.spec.ts
- [x] T3 — Site: preparing and sending, the repeat, the cancel · AC: 029-AC6, 029-AC7, 029-AC8 · files: web/src/features/posts/create/, web/src/features/posts/api.ts, web/e2e/post-video-publish.spec.ts
- [x] T4 — Site: the slide with a video in the carousel, the icon in the grids · AC: 029-AC9, 029-AC10, 029-AC11, 029-AC12, 029-AC13, 029-AC14 · files: web/src/features/posts/components/, web/src/features/reels/components/, web/src/features/profile/components/grid-photo.tsx, web/e2e/post-video-view.spec.ts
- [x] T5 — A walk on a phone and a computer, the runs, the evidence · AC: 029-AC19 · files: web/e2e/post-video-look.spec.ts, changes/029-post-video/evidence.md, specs/

## Proof

| AC | Task | How |
|---|---|---|
| 029-AC1, 029-AC2, 029-AC3, 029-AC4, 029-AC5 | T2 | site tests with real small videos, one broken, one too long |
| 029-AC6, 029-AC7, 029-AC8 | T3 | site: a slow and a failing server, a lost answer, one post in the end |
| 029-AC9, 029-AC10, 029-AC11, 029-AC12, 029-AC13 | T4 | site: which slide plays, which files were asked for, an old link |
| 029-AC14 | T1, T4 | server: the grid and the chat; site: the icon |
| 029-AC15, 029-AC16, 029-AC17, 029-AC18 | T1 | server tests; the address of the video joins `strangers.test.ts` |
| 029-AC19 | T5 | widths 360 to 1920 px, both themes and languages, the keyboard |

## Risks

- 032 moves `photo-grid.tsx` and changes `feed.tsx`, `post-card.tsx` and the search at the same time. 029 changes only `grid-photo.tsx` there, which 032 leaves alone.
- The migration is `20261226210000_post_videos`; 190000 and 200000 belong to 027 and 028.
- The player of Reels changes its shape in T4: the tests of Reels run with it.

## Log

- 2026-12-26 — created as a draft together with the spec.
- 2026-12-26 — compared with the joined branch at 98c1662 (private accounts, reposts, chats, notifications): D7 is wider, D8 to D12 are new, the risks are up to date. Still a draft.
- 2026-12-26 — the user approved in the chat of this session («Утверждаю всё»): the spec with all five recommended answers, this plan, CR-016 and the merge of the joined branch into this one.
- 2026-12-26 — T1 is ready. Beyond its file list: `middlewares/fileBody.ts` (a file over the limit is called a video when it is one), `test/posts.ts` (`videoOf`), `strangers.test.ts` (the key of the video among the secrets), `post.test.ts` and `reels.test.ts` (the answer has `videos` too).
- 2026-12-26 — the whole server run in three parts, each with a new database: 960 tests passed, one failed. `strangers.test.ts` waits that a new follower with an open account is not among the 5 recommended people; in a nearly empty database it is. Alone, in the filled database, the file passes (21 of 21). It has nothing to do with 029.
- 2026-12-26 — paused by the lead on the user's word: calls (028) come first. The code of T2, T3 and T4, the test of T5 (`post-video-look.spec.ts`) and the texts in `specs/` are committed as work in progress. Types and lint were clean without `post-video-look.spec.ts`; no browser test has run on this code.
- To run first when it goes on: `post-video`, `create-`, `reel`, `story-create`, `story-video`. On the old code all 20 tests of `post-video-create`, `post-video-publish` and `post-video-view` failed (AC1 to AC14); since then [029-AC14] sends `tall.mp4`, because the server refuses a video of 1920 px. Old tests of the window have new words only: the drop text, «Add more», the reasons for a file.
- 2026-12-26 — the joined branch at 23740ea is merged on the user's word («Да, влить»), bcaddf0. The merge was committed before its type check had really run; the check was clean right after.
- 2026-12-26 — T2 to T5 are ready. The code of T2, T3 and T4 is one commit (a3514ab), not one for each task, because of the pause. Beyond the file lists: `stories/create/read-file.ts` and `shared/lib/photo-file.ts` (opening a file is shared), the helpers `e2e/create-window.ts`, `videos.ts` and `posts.ts`, new words in older `create-*` tests, and two tests of the joined branch that did not know «Save» and the new name of the button (`reels-look`, `create-arrange`).
