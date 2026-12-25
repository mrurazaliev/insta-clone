---
status: approved
change: "012"
spec: changes/012-reels/spec.md
created: 2026-12-25
---

# 012 — Plan

## Approach
A Reel is a row of `Post` with `kind = video` and two files: the video and its cover. Likes, comments, the caption, deleting, the number in a profile and `available` then work without a second copy. Preparing and checking the video is the way of Stories (ADR-0014). No new packages.

The branch starts from the finished 007, which contains 004, 006 and Stories.

## Decisions
- D1 — `Post` gets `kind PostKind @default(photo)`, so the posts that exist stay as they are. For a Reel `shape` is `portrait`: that is its 4:5 frame in the feed, where the video is cut at the edges; the Reels page shows it whole.
- D2 — Files get their own table `ReelFile`, as Stories have `StoryFile`: `Photo` belongs to the shapes and the order of a post. The order is that of ADR-0013: the row, the file, then one transaction that attaches both.
- D3 — `hasSound` is stored with the video and read from the rebuilt file, not believed from the site. Sound that was switched off is left out in the browser: `prepareVideo` gets one optional argument.
- D4 — The server checks the video with `rebuildVideo` unchanged; whether it is upright is read from the rebuilt file in our own code. The cover goes through `recreateWholePhoto` and gets a small copy for grids.
- D5 — `Post` in answers gets `video: { link, hasSound } | null`; `photos` of a Reel holds its cover. Code that knows nothing about videos still shows a picture.
- D6 — The second group of the feed and Explore take only `kind = photo`, in one condition next to `byMeOrFollowed`. `readGridPart` takes the small cover where there are no photos, so the grid query still exists once.
- D7 — Posts and Reels share the limit of 20 an hour: it is counted in `Post` already.
- D8 — The page snaps with CSS (`scroll-snap`), and an observer says which Reel is on the screen. Only that one and the next one have a `video` with an address, so the 5 GB of the storage last longer.
- D9 — Comments open in the shared `Dialog` with the `Comments` of 006. The rule about sound is `useMuted` of Stories: one choice for the whole tab.
- D10 — Frames for the cover are drawn in the browser from the chosen file with `mediabunny`, which is loaded only when a video was chosen.

No decision here needs a new ADR: ADR-0014 already allows Reels to go the same way.

## Contracts
| Request | Answer |
|---|---|
| `POST /api/reel-files?kind=video\|cover`, body: the file | `201 { id }`; `video_rejected`, `photo_rejected`, `too_many_requests` |
| `POST /api/reels` `{ requestId, video, cover, caption }` | `201` Post, `200` the same for a repeated `requestId`; `bad_request`, `files_missing`, `not_found`, `too_many_requests` |
| `GET /api/reels?after=<time>_<id>` | `{ posts: Post[], next: string \| null }`, at most 5 |
| every answer with a post | also `video: { link, hasSound } \| null` |
| every answer with a grid | also `isVideo: boolean` |

`video_rejected` gets one more reason, `horizontal`. Changing and deleting go through `/api/posts/:id`.

```prisma
enum PostKind { photo video }

model ReelFile {
  id        String   @id @default(uuid(7))
  ownerId   String
  kind      PostKind // photo is the cover
  fileKey   String
  smallKey  String?  // of a cover, for grids
  hasSound  Boolean  @default(false)
  ready     Boolean  @default(false)
  createdAt DateTime @default(now())
  postId    String?
  @@unique([postId, kind])
  @@index([ownerId, createdAt])
  @@index([createdAt])
}
```

## Tasks
- [x] T1 — Server: files of Reels, their check and cleaning · AC: 012-AC11, 012-AC12, 012-AC13, 012-AC14, 012-AC27 · files: backend/prisma/schema.prisma, backend/prisma/migrations, backend/src/services/reelFile.service.ts, backend/src/controllers/reelFile.controller.ts, backend/src/routes/reelFile.routes.ts, backend/src/validation/reel.schema.ts, backend/src/app.ts, backend/src/server.ts, backend/test/reelFiles.test.ts
- [x] T2 — Server: creating and reading Reels, also in the feed, the grid and Explore · AC: 012-AC6, 012-AC8, 012-AC13, 012-AC19, 012-AC22, 012-AC23, 012-AC25, 012-AC27 · files: backend/src/services/reel.service.ts, backend/src/controllers/reel.controller.ts, backend/src/routes/reel.routes.ts, backend/src/services/post.service.ts, backend/src/app.ts, backend/test/reels.test.ts
- [ ] T3 — Site: the window with the video, the cover, the sound and the caption · AC: 012-AC1, 012-AC2, 012-AC3, 012-AC4, 012-AC5, 012-AC10 · files: web/src/features/reels/create, web/src/features/stories/create/video/prepare-video.ts, web/src/features/posts/create/choose-photos.tsx, web/src/app/(main)/layout.tsx, web/src/shared/lib/i18n/en.ts, web/src/shared/lib/i18n/ru.ts, web/e2e/reel-create.spec.ts
- [ ] T4 — Site: preparing, sending, cancelling and repeating · AC: 012-AC4, 012-AC6, 012-AC7, 012-AC8, 012-AC9 · files: web/src/features/reels/api.ts, web/src/features/reels/create/use-publish-reel.ts, web/src/features/posts/api.ts, web/e2e/reel-publish.spec.ts
- [ ] T5 — Site: the Reels page · AC: 012-AC15, 012-AC16, 012-AC17, 012-AC18, 012-AC19, 012-AC20, 012-AC21, 012-AC26 · files: web/src/features/reels/components, web/src/app/(main)/reels/page.tsx, web/e2e/reels.spec.ts
- [ ] T6 — Site: a Reel in the feed, on its page and in grids · AC: 012-AC22, 012-AC23, 012-AC24, 012-AC25, 012-AC26 · files: web/src/features/posts/api.ts, web/src/features/posts/components/post-card.tsx, web/src/features/profile/components/grid-photo.tsx, web/src/features/profile/api.ts, web/e2e/reel-post.spec.ts
- [ ] T7 — Languages, themes, widths, keyboard; tests that use `/reels` as an empty page · AC: 012-AC28 · files: web/e2e/reels-look.spec.ts, web/e2e

Tests are written first and seen to fail. If time runs out, T1–T5 already give Reels that can be published and watched; T6 must follow before a merge, because the feed would show a Reel as its cover only.

## Coverage matrix
| AC | Task | Proven by |
|---|---|---|
| 012-AC1 | T3 | test `[012-AC1] both buttons open the window` (site) |
| 012-AC2 | T3 | test `[012-AC2] a file that does not suit is named with the reason` (site) |
| 012-AC3 | T3 | test `[012-AC3] the cover is the chosen frame, at first the first one` (site) |
| 012-AC4 | T3, T4 | test `[012-AC4] a file without sound is sent` (site) |
| 012-AC5 | T3 | test `[012-AC5] a browser that cannot make sound says so` (site) |
| 012-AC6 | T2, T4 | tests `[012-AC6] a Reel is published by the one whose session it is` (server and site) |
| 012-AC7 | T4 | test `[012-AC7] Home opens with the new Reel first` (site) |
| 012-AC8 | T2, T4 | tests `[012-AC8] a repeat makes no second Reel, the window keeps everything` (server and site) |
| 012-AC9 | T4 | test `[012-AC9] no second sending, cancelling keeps the window` (site) |
| 012-AC10 | T3 | test `[012-AC10] closing asks first` (site) |
| 012-AC11 | T1 | test `[012-AC11] a wrong, long, heavy, large, damaged or horizontal file is refused` (server) |
| 012-AC12 | T1 | test `[012-AC12] nothing of the camera and the place is kept` (server) |
| 012-AC13 | T1, T2 | tests `[012-AC13] files of others, used files and the limits` (server) |
| 012-AC14 | T1 | test `[012-AC14] unused files are deleted` (server) |
| 012-AC15 | T5 | test `[012-AC15] the newest Reel fills the screen` (site) |
| 012-AC16 | T5 | test `[012-AC16] scrolling, arrows and keys go to the next one` (site) |
| 012-AC17 | T5 | test `[012-AC17] only the Reel on the screen plays, a press stops it` (site) |
| 012-AC18 | T5 | test `[012-AC18] the sound stays on for the next Reels` (site) |
| 012-AC19 | T2, T5 | tests `[012-AC19] parts neither repeat nor miss a Reel` (server and site) |
| 012-AC20 | T5 | test `[012-AC20] comments open above the video` (site) |
| 012-AC21 | T5 | test `[012-AC21] no Reels, and an error with a repeat` (site) |
| 012-AC22 | T2, T6 | tests `[012-AC22] Reels of those I follow are in the feed, others are not` (server and site) |
| 012-AC23 | T2, T6 | tests `[012-AC23] the cover in the grid, and the number` (server and site) |
| 012-AC24 | T6 | test `[012-AC24] the page of a Reel plays it` (site) |
| 012-AC25 | T2, T6 | tests `[012-AC25] the caption changes, a deleted Reel is kept` (server and site) |
| 012-AC26 | T5, T6 | test `[012-AC26] an expired link is renewed once` (site) |
| 012-AC27 | T1, T2 | tests `[012-AC27] a guest is refused, nothing private in the answers` (server) |
| 012-AC28 | T7 | test `[012-AC28] languages, themes, widths and the keyboard` (site), screenshots |

## Risks
- Many tests of the other developer open `/reels` as an empty section (`waking-section`, `offline`, `create-choose`, `files`, `guest`). They will need an empty answer of the server; what they check must not become weaker.
- `post.service.ts`, `post-card.tsx`, `posts/api.ts` and `choose-photos.tsx` belong to the other developer: his agreement comes before the code.
- Chats will change `post.service.ts`, `photo.service.ts`, `post-card.tsx` and `(main)/layout.tsx` too: our lines there stay few and in one block. Whoever merges second runs all tests.
- Tests of Story videos fail on this computer (Edge 159, Intel Iris Xe) and pass on the other one (AMD Radeon). The cause must be known before the code of Reels.
- Safari, Firefox and real phones were not tried with prepared videos (ADR-0014).
- There is one day left. T1–T6 are the feature, T7 is the last thing to be made shorter.

## Log
- 2026-12-25 — created as a draft before the approval of the spec.
- 2026-12-25 18:46 UTC — approved by Habiba on the decision card («Ҳа, утверждаю spec, plan и CR-011»), with all 7 recommended answers. Code starts after 007 is finished and the other developer agrees to the changes in shared files.
- 2026-12-25 18:47 UTC — the brief of the other developer agrees with the spec. The order of work follows it, nothing is left out: first the window with the caption and the first frame as the cover, sending and the Reels page (T1–T5), then the feed, the profile, likes and comments (T6), then choosing the cover and switching the sound off (012-AC3, 012-AC4 of T3), then T7. `features/posts` may be changed freely; for `schema.prisma`, `app.ts`, `server.ts`, `post.service.ts` and `features/stories` the list was sent and waits for an answer.
- 2026-12-25 18:50 UTC — the other developer agreed to the list of shared files. The migration is `20261226120000_reels`. `photos` of a Reel keeps the cover, so a Reel in a chat is a picture at once. `prepare-video.ts` gets one optional parameter, nothing changes for Stories.
