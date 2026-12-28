---
status: approved
change: "010"
spec: changes/010-stories-photo-video/spec.md
created: 2026-12-25
---

# 010 — Plan

## Approach
Photos first, video last. The server learns to keep, show, count and delete Stories with a photo, then the site gets the row, the window and the viewer; after T12 Stories with photos work and can be published on their own. Likes, comments, deleting and mentions follow, and the last three building tasks add video to the same places. A saved view is what hides a Story, so nothing depends on how the viewer was closed. Sending, waiting for a sleeping server and leaving a window work as in 005, with the same hooks.

## Decisions
- D1 — The browser prepares the video with `mediabunny`, the server checks it and puts it together anew → [ADR-0014](../../docs/adr/0014-story-videos-are-prepared-in-the-browser.md).
- D2 — A view, saved when the Story is shown, hides it for the viewer; view and like are one row; links are given one Story at a time → [ADR-0015](../../docs/adr/0015-a-view-is-what-hides-a-story.md).
- D3 — Files get their own table `StoryFile`, not `Photo`: `Photo` has a shape and a place in a post, and its cleaning deletes everything without a post. The order is that of ADR-0013: the row, the file, then one transaction that attaches it. The cover of a video is one more file with a photo, so a video uses two of the 60 files an hour.
- D4 — Deleting a Story sets `deletedAt`, empties `color` and deletes mentions, views and comments in one transaction. Its files are let go and deleted at once; what fails is taken by the hourly cleaning. The rows of files stay until that cleaning, so the limit of files still counts them. `requestId`, a random number without a meaning, stays too: otherwise a repeated sending would publish the deleted Story again.
- D5 — The row continues from a place, as the feed does (005, D4). The place also holds the moment of the first part, and newer Stories are left out of the next ones: an author who publishes meanwhile is then not skipped.
- D6 — The viewer keeps the list it was opened with in its own state, `viewer-state.ts`, a plain function with unit tests. The cache of requests would lose watched Stories at the next refresh, and going back would break.
- D7 — The bar of a photo counts only the time when nothing stops it; the bar of a video follows the video. The reasons to stand still are one list: held, paused, a panel or a question is open, the tab is hidden, the file is loading.
- D8 — The place of a sticker is its centre in percent of the frame, and its letters are measured in parts of the frame's width. One component, `story-frame.tsx`, shows the frame in the window and in the viewer, so both look the same at every width.
- D9 — The colour behind the picture is the average of its pixels, taken in the browser and sent as `#rrggbb`. The author sees it before publishing.
- D10 — Limits of comments and likes are counted in memory for a minute, as in ADR-0007; those of Stories and files in the database, as in ADR-0013.
- D11 — `use-back-guard`, `use-change`, `Dialog`, `Confirm` and `LoadState` are used as they are. The time of a post, reading a photo, the rule of a text and the text of an error move from `features/posts` to `shared`, because a feature does not import another one. The tests of 005 must stay green without changes in what they check.
- D12 — The clips for tests are short and small. Videos of 60 and 61 seconds are made with one frame a second, so that the tests stay fast.

## Contracts
**API** (everything needs login)

| Request | Answer | Refusals |
|---|---|---|
| `POST /api/story-files?kind=photo\|video`, body: the file | `201 { id }` | `photo_rejected`, `video_rejected`, `too_many_requests` |
| `POST /api/stories` `{ requestId, file, cover?, color, mentions: [{ username, x, y }] }` | `201` Story; `200` the same for a repeated `requestId` | `bad_request`, `files_missing`, `too_many_requests`; `not_found` when it was deleted since |
| `GET /api/tray?after=…` | `{ own, authors: [username], next }`, at most 20 | `bad_request` |
| `GET /api/stories?author=…` | `{ author, own, stories }`, from old to new | `not_found` when there is nothing to show |
| `GET /api/stories/:id/links` | `{ file, cover }` for 15 minutes; `cover` is `null` for a photo | `not_found`, also when already watched |
| `PUT /api/stories/:id/view` | `204`, also the second time | `forbidden` for one's own, `not_found` |
| `PUT` and `DELETE /api/stories/:id/like` | `204` | `forbidden` for one's own, `not_found`, `too_many_requests` |
| `GET /api/stories/:id/viewers?after=…` | `{ views, likes, viewers: [{ username, liked }], next }`, at most 20 | `forbidden`, `not_found` |
| `GET /api/stories/:id/comments?after=…` | `{ count, comments, next }`, at most 20 | `not_found` |
| `POST /api/stories/:id/comments` `{ requestId, text }` | `201` comment; `200` the same for a repeated `requestId` | `bad_request`, `not_found`, `too_many_requests` |
| `DELETE /api/stories/:id/comments/:commentId` | `204`, also when it is already gone | `forbidden`, `not_found` |
| `DELETE /api/stories/:id` | `204`, also when one's own is already deleted or has ended | `forbidden`, `not_found` |
| `GET /api/usernames?start=…&without=…` | `{ usernames }`, at most 8 | `bad_request` |

**New errors** in `errors.ts`
- `video_rejected`, 422, with `reason`: `type`, `weight`, `size`, `length` or `broken`.
- `files_missing`, 409: a file is not waiting for a Story. The answer does not say why.

```ts
type Story = {
  id: string;
  kind: 'photo' | 'video';
  color: string;        // '#rrggbb'
  createdAt: string;
  mentions: { username: string; x: number; y: number }[]; // the centre, 0–100
  liked: boolean;       // by whoever asks
  comments: number;
  views?: number;       // only for the author
};
type Comment = { id: string; author: string; text: string; createdAt: string; mayDelete: boolean };
```

**Tables**, all with relations to `Account`; the migration only adds (ADR-0008)
```prisma
enum StoryKind { photo video }

model Story {
  id        String    @id @default(uuid(7))
  authorId  String
  requestId String
  color     String?   // empty when deleted
  createdAt DateTime  @default(now())
  deletedAt DateTime?
  @@unique([authorId, requestId])
  @@index([createdAt])
  @@index([authorId, createdAt])
}

model StoryFile {
  id        String    @id @default(uuid(7))
  ownerId   String
  kind      StoryKind
  fileKey   String
  ready     Boolean   @default(false)
  createdAt DateTime  @default(now())
  storyId   String?
  isCover   Boolean   @default(false)
  @@unique([storyId, isCover])
  @@index([ownerId, createdAt])
  @@index([createdAt])
}

model StoryMention { storyId String  accountId String  x Float  y Float
  @@id([storyId, accountId]) }

model StoryView { storyId String  viewerId String  createdAt DateTime @default(now())  likedAt DateTime?
  @@id([storyId, viewerId])  @@index([storyId, createdAt]) }

model StoryComment { id String @id @default(uuid(7))  storyId String  authorId String  requestId String  text String  createdAt DateTime @default(now())
  @@unique([authorId, requestId])  @@index([storyId, createdAt]) }
```

**Changes outside the feature**: `media-src` also allows `blob:`, the window shows a video from the device; `proxyTimeout` becomes 130 seconds; saving a video may take the storage 30 seconds instead of 8; `/stories` joins the closed paths in `proxy.ts`; the file storage of the tests answers requests for a part of a file, players need it.

**For the next features**: 004 and 008 narrow `available` and `unseen` in `story.service.ts`. A profile opens Stories with `useOpenStories(username)`. 004 turns names and stickers into links in `story-frame.tsx` and in the lists.

## Files
```
backend/
  prisma/schema.prisma, migrations/…_stories/
  src/lib/          recreatePhoto.ts  inTurn.ts  rebuildVideo.ts  h264.ts
  src/middlewares/  errors.ts  limits.ts  fileBody.ts (was photoBody.ts)
  src/routes/       storyFile  story  tray  username
  src/controllers/  storyFile  story  storyComment  username
  src/services/     storyFile  story  storyView  storyComment  (photo, file, account change a little)
  src/validation/   story.schema.ts  text.ts
web/
  next.config.ts, src/proxy.ts, src/shared/lib/content-policy.ts
  src/shared/       lib/time-ago  lib/photo-file  lib/text-rules  ui/change-error
  src/app/(main)/   page.tsx  layout.tsx  stories/[username]/page.tsx
  src/features/stories/
    api.ts  story-frame.tsx
    tray/    tray  circle
    create/  create-story  story-window  draft  read-file  read-video  prepare-video  frame-colour
             use-publish-story  mention-field  sticker  sticker-place
    viewer/  viewer-provider  viewer  viewer-state  bars  story-media  use-progress  use-record-views
             use-sound  like-button  viewers-list  comments  comment-form  delete-comment
             story-options  delete-story  panel
```

## Before the code (the user does this)
1. By approving the plan, say yes to installing `mediabunny` in `backend` and `web`. It is free, licence MPL-2.0.

## Tasks
Server, photos and the row:
- [x] T1 — Tables; `POST /api/story-files?kind=photo`: the whole photo created anew, the row before the file, 60 an hour; files without a Story are cleaned like photos · AC: 010-AC39, 010-AC40, 010-AC41, 010-AC46, 010-AC47, 010-AC99 · files: backend/prisma/schema.prisma, backend/prisma/migrations, backend/src/app.ts, backend/src/server.ts, backend/src/lib/recreatePhoto.ts, backend/src/lib/inTurn.ts, backend/src/middlewares/fileBody.ts, backend/src/routes/storyFile.routes.ts, backend/src/controllers/storyFile.controller.ts, backend/src/services/photo.service.ts, backend/src/services/storyFile.service.ts, backend/src/validation/story.schema.ts, backend/test/storyFiles.test.ts
- [x] T2 — `POST /api/stories`: one transaction, one Story for one `requestId`, the author from the session, mentions checked, 20 an hour · AC: 010-AC24, 010-AC32, 010-AC43, 010-AC44, 010-AC46, 010-AC48, 010-AC99 · files: backend/src/app.ts, backend/src/middlewares/errors.ts, backend/src/routes/story.routes.ts, backend/src/controllers/story.controller.ts, backend/src/services/story.service.ts, backend/src/validation/story.schema.ts, backend/test/stories.ts, backend/test/createStory.test.ts
- [x] T3 — `GET /api/tray`, `GET /api/stories?author=`, `GET /api/stories/:id/links`: who sees what, the order, parts of 20, 24 hours · AC: 010-AC1, 010-AC4, 010-AC49, 010-AC57, 010-AC58, 010-AC59, 010-AC60, 010-AC61, 010-AC67, 010-AC96, 010-AC97, 010-AC99, 010-AC100, 010-AC102 · files: backend/src/app.ts, backend/src/routes/tray.routes.ts, backend/src/routes/story.routes.ts, backend/src/controllers/story.controller.ts, backend/src/services/story.service.ts, backend/src/validation/story.schema.ts, backend/test/tray.test.ts, backend/test/readStories.test.ts
- [x] T4 — Views, likes and the list of viewers: one row for a person, numbers only for the author, limits for an account and an address · AC: 010-AC44, 010-AC65, 010-AC66, 010-AC67, 010-AC69, 010-AC71, 010-AC74, 010-AC76, 010-AC77, 010-AC89, 010-AC96, 010-AC99, 010-AC101, 010-AC102 · files: backend/src/middlewares/limits.ts, backend/src/routes/story.routes.ts, backend/src/controllers/story.controller.ts, backend/src/services/storyView.service.ts, backend/test/storyViews.test.ts
- [x] T5 — Comments: list, one comment for one `requestId`, deleting by its author or the author of the Story, limits; the rule of a text moves out of the posts · AC: 010-AC44, 010-AC78, 010-AC80, 010-AC81, 010-AC82, 010-AC83, 010-AC84, 010-AC85, 010-AC89, 010-AC96, 010-AC99, 010-AC101, 010-AC102 · files: backend/src/middlewares/limits.ts, backend/src/routes/story.routes.ts, backend/src/controllers/storyComment.controller.ts, backend/src/services/storyComment.service.ts, backend/src/validation/text.ts, backend/src/validation/post.schema.ts, backend/src/validation/story.schema.ts, backend/test/storyComments.test.ts
- [x] T6 — Deleting for good, with files deleted later when the storage is down; `GET /api/usernames` · AC: 010-AC17, 010-AC92, 010-AC93, 010-AC94, 010-AC95, 010-AC99, 010-AC101 · files: backend/src/app.ts, backend/src/routes/story.routes.ts, backend/src/routes/username.routes.ts, backend/src/controllers/story.controller.ts, backend/src/controllers/username.controller.ts, backend/src/services/story.service.ts, backend/src/services/storyFile.service.ts, backend/src/services/account.service.ts, backend/test/deleteStory.test.ts, backend/test/usernames.test.ts

Site, photos and watching:
- [x] T7 — What posts and Stories share moves to `shared` without a change in behaviour; all texts; the requests; `/stories/…` only for those who logged in · AC: 010-AC98, 010-AC103 · files: web/src/proxy.ts, web/src/shared/lib/time-ago.ts, web/src/shared/lib/photo-file.ts, web/src/shared/lib/text-rules.ts, web/src/shared/ui/change-error.tsx, web/src/shared/api/api-error.ts, web/src/shared/lib/i18n/en.ts, web/src/shared/lib/i18n/ru.ts, web/src/features/posts, web/src/features/stories/api.ts, web/test/i18n.test.ts, web/e2e/stories-guest.spec.ts
- [x] T8 — The row on Home: circles, rings, the next part, a placeholder of the same height, an error that leaves the feed alone · AC: 010-AC1, 010-AC2, 010-AC4, 010-AC5, 010-AC6, 010-AC7, 010-AC8, 010-AC9 · files: web/src/app/(main)/page.tsx, web/src/features/stories/tray/tray.tsx, web/src/features/stories/tray/circle.tsx, web/src/features/stories/api.ts, web/e2e/stories.ts, web/e2e/tray.spec.ts
- [x] T9 — The window with one photo: choosing, dropping, the frame with its colour, another file, publishing, leaving · AC: 010-AC6, 010-AC7, 010-AC10, 010-AC11, 010-AC12, 010-AC15, 010-AC16, 010-AC24, 010-AC25, 010-AC35, 010-AC36 · files: web/src/app/(main)/layout.tsx, web/src/features/stories/story-frame.tsx, web/src/features/stories/create/create-story.tsx, web/src/features/stories/create/story-window.tsx, web/src/features/stories/create/draft.ts, web/src/features/stories/create/read-file.ts, web/src/features/stories/create/frame-colour.ts, web/src/features/stories/create/use-publish-story.ts, web/test/story-draft.test.ts, web/e2e/story-create.spec.ts
- [x] T10 — When publishing fails: every error keeps the window, «Cancel», a lost answer, a file that is gone, a sleeping server · AC: 010-AC28, 010-AC29, 010-AC30, 010-AC31, 010-AC32, 010-AC33, 010-AC34, 010-AC37, 010-AC38, 010-AC45, 010-AC46, 010-AC48 · files: web/src/features/stories/create/use-publish-story.ts, web/src/features/stories/create/story-window.tsx, web/e2e/story-create-errors.spec.ts, web/e2e/waking-story.spec.ts
- [x] T11 — The viewer: order, bars, 5 seconds, going back and on, pause, closing, the page `/stories/{name}` · AC: 010-AC7, 010-AC49, 010-AC50, 010-AC51, 010-AC52, 010-AC53, 010-AC54, 010-AC56, 010-AC57, 010-AC58, 010-AC62, 010-AC63 · files: web/src/app/(main)/layout.tsx, web/src/app/(main)/stories/[username]/page.tsx, web/src/features/stories/viewer/viewer.tsx, web/src/features/stories/viewer/viewer-provider.tsx, web/src/features/stories/viewer/viewer-state.ts, web/src/features/stories/viewer/use-progress.ts, web/src/features/stories/viewer/bars.tsx, web/src/features/stories/viewer/story-media.tsx, web/test/viewer-state.test.ts, web/e2e/viewer.spec.ts
- [x] T12 — Watched once: the view is saved and repeated if it failed, the row loses those who are watched, Stories that ended or links that expired · AC: 010-AC3, 010-AC59, 010-AC60, 010-AC61, 010-AC64, 010-AC65, 010-AC67, 010-AC72 · files: web/src/features/stories/viewer/use-record-views.ts, web/src/features/stories/viewer/viewer-state.ts, web/src/features/stories/viewer/viewer.tsx, web/src/features/stories/viewer/story-media.tsx, web/src/features/stories/api.ts, web/test/viewer-state.test.ts, web/e2e/viewer-once.spec.ts

Site, likes, comments, deleting, mentions:
- [x] T13 — Like and the list of viewers · AC: 010-AC63, 010-AC64, 010-AC68, 010-AC69, 010-AC70, 010-AC73, 010-AC75, 010-AC76, 010-AC89 · files: web/src/features/stories/viewer/like-button.tsx, web/src/features/stories/viewer/viewers-list.tsx, web/src/features/stories/viewer/panel.tsx, web/src/features/stories/viewer/viewer.tsx, web/src/features/stories/api.ts, web/e2e/story-likes.spec.ts
- [x] T14 — Comments: the list, writing, deleting, every error, leaving with unsent text · AC: 010-AC37, 010-AC38, 010-AC53, 010-AC63, 010-AC64, 010-AC68, 010-AC78, 010-AC79, 010-AC80, 010-AC81, 010-AC82, 010-AC83, 010-AC84, 010-AC85, 010-AC86, 010-AC87, 010-AC88, 010-AC89 · files: web/src/features/stories/viewer/comments.tsx, web/src/features/stories/viewer/comment-form.tsx, web/src/features/stories/viewer/delete-comment.tsx, web/src/features/stories/viewer/viewer.tsx, web/src/features/stories/api.ts, web/e2e/story-comments.spec.ts, web/e2e/waking-comment.spec.ts
- [x] T15 — «…» and deleting one's own Story · AC: 010-AC37, 010-AC38, 010-AC53, 010-AC90, 010-AC91, 010-AC93, 010-AC94 · files: web/src/features/stories/viewer/story-options.tsx, web/src/features/stories/viewer/delete-story.tsx, web/src/features/stories/viewer/viewer-state.ts, web/e2e/story-delete.spec.ts
- [x] T16 — Mentions: finding a name, stickers moved by mouse, finger and arrow keys, the same place in the viewer · AC: 010-AC17, 010-AC18, 010-AC19, 010-AC20, 010-AC21, 010-AC22, 010-AC23, 010-AC50, 010-AC63 · files: web/src/features/stories/create/mention-field.tsx, web/src/features/stories/create/sticker.tsx, web/src/features/stories/create/sticker-place.ts, web/src/features/stories/create/draft.ts, web/src/features/stories/create/story-window.tsx, web/src/features/stories/story-frame.tsx, web/test/sticker-place.test.ts, web/e2e/story-mentions.spec.ts

Video, last:
- [x] T17 — `mediabunny` on the server; `POST /api/story-files?kind=video`: checked and put together anew; a video needs a cover · AC: 010-AC39, 010-AC40, 010-AC42, 010-AC43, 010-AC47 · files: backend/package.json, backend/src/lib/rebuildVideo.ts, backend/src/lib/h264.ts, backend/src/middlewares/errors.ts, backend/src/services/storyFile.service.ts, backend/src/services/file.service.ts, backend/src/services/story.service.ts, backend/test/videos, backend/test/rebuildVideo.test.ts, backend/test/storyFiles.test.ts
- [x] T18 — `mediabunny` on the site: choosing a video, reasons, the warning about sound, preparing with percents, «Cancel», sending · AC: 010-AC10, 010-AC11, 010-AC13, 010-AC14, 010-AC16, 010-AC26, 010-AC27, 010-AC28, 010-AC29, 010-AC40, 010-AC45 · files: web/package.json, web/next.config.ts, web/src/shared/lib/content-policy.ts, web/src/features/stories/create/read-file.ts, web/src/features/stories/create/read-video.ts, web/src/features/stories/create/prepare-video.ts, web/src/features/stories/create/use-publish-story.ts, web/src/features/stories/create/story-window.tsx, web/e2e/videos.ts, web/e2e/story-video.spec.ts, web/e2e/protection.spec.ts
- [x] T19 — Watching a video: the cover while it loads, its own length, sound, pause · AC: 010-AC50, 010-AC51, 010-AC53, 010-AC54, 010-AC55, 010-AC60, 010-AC61 · files: web/src/features/stories/viewer/story-media.tsx, web/src/features/stories/viewer/use-progress.ts, web/src/features/stories/viewer/use-sound.ts, backend/test/storage.ts, web/e2e/viewer-video.spec.ts
- [x] T20 — The whole feature together: every width, both themes and languages, the keyboard; README; a walk by hand · AC: 010-AC103, 010-AC104, 010-AC105 · files: web/e2e/sweep.spec.ts, web/e2e/story-keyboard.spec.ts, README.md, changes/010-stories-photo-video/evidence.md

**After the merge** (not a task, it needs the published site): publish a photo and a video of a minute from a phone and from a computer, watch them from another account, look at Render's memory, delete them.

## Coverage matrix
"Unit" and "integration" are vitest. "E2e" is Playwright on the production build with the real server, database and the storage of the tests.

| AC | Task | Proven by |
|---|---|---|
| 010-AC1 | T3, T8 | integration test `[010-AC1]`: authors by their newest unseen Story, own first; e2e test: the same on Home |
| 010-AC2 | T8 | e2e test `[010-AC2]`: the ring of an author, own with and without active Stories |
| 010-AC3 | T12 | e2e test `[010-AC3]`: a watched author is gone after closing, a half-watched one stays, the rest keep their order |
| 010-AC4 | T3, T8 | integration test `[010-AC4]`: 25 authors, some watched or publishing between the parts: no repeats, no gaps; e2e test: the end of the row asks once |
| 010-AC5 | T8 | e2e test `[010-AC5]`: the circles stay, «Try again» at the end works |
| 010-AC6 | T8, T9 | e2e test `[010-AC6]`: no ring, a click opens the window |
| 010-AC7 | T8, T9, T11 | e2e test `[010-AC7]`: the circle opens the viewer, the plus opens the window |
| 010-AC8 | T8 | e2e test `[010-AC8]`: the row fails, the feed is there, «Try again» works |
| 010-AC9 | T8 | e2e test `[010-AC9]`: a held answer and a sleeping server: the same height before and after |
| 010-AC10 | T9, T18 | e2e test `[010-AC10]`: tall and wide photos and a video chosen and dropped: seen whole, the colour is that of the picture |
| 010-AC11 | T9, T18 | e2e test `[010-AC11]`: each reason with the name of the file, the earlier file stays |
| 010-AC12 | T9 | e2e test `[010-AC12]`: three files dropped: the first one and the text |
| 010-AC13 | T18 | e2e test `[010-AC13]`: a browser without H.264: the text, a photo is still published |
| 010-AC14 | T18 | e2e test `[010-AC14]`: a browser without AAC: the warning before publishing, published without sound; a silent video gives no warning |
| 010-AC15 | T9 | e2e test `[010-AC15]`: stickers stay where they were |
| 010-AC16 | T9, T18 | e2e test `[010-AC16]`: a turned photo and a turned video are upright in the window and in the Story |
| 010-AC17 | T6, T16 | integration test `[010-AC17]`: at most 8, by the beginning, without oneself and those already named; e2e test: the list under the field |
| 010-AC18 | T16 | e2e test `[010-AC18]`: the text, and not while loading |
| 010-AC19 | T16 | e2e test `[010-AC19]`: the sticker appears on the frame |
| 010-AC20 | T16 | unit test `[010-AC20]`: the place never lets a sticker out; e2e test: mouse, touch and arrow keys |
| 010-AC21 | T16 | e2e test `[010-AC21]`: the others stay |
| 010-AC22 | T16 | unit test `[010-AC22]`: the 11th is not added; e2e test: the text |
| 010-AC23 | T16 | e2e test `[010-AC23]`: the same part of the frame at 360 and 1920 px |
| 010-AC24 | T2, T9 | integration test `[010-AC24]`: author, file and mentions in the database; e2e test: a photo with two mentions is published |
| 010-AC25 | T9 | e2e test `[010-AC25]`: the window closes, the ring appears without a reload |
| 010-AC26 | T18 | e2e test `[010-AC26]`: MP4, MOV and WebM: percents grow, the saved file is H.264 with sound, at most 720 × 1280 px and 10 MB; a too heavy result is made again |
| 010-AC27 | T18 | e2e test `[010-AC27]`: preparing fails: the text, «Try again», nothing sent |
| 010-AC28 | T10, T18 | e2e test `[010-AC28]`: held requests: a second click, Escape and «Back» change nothing, one Story |
| 010-AC29 | T10, T18 | e2e test `[010-AC29]`: «Cancel» while waiting, preparing and sending: no Story, everything kept; no button while it is created |
| 010-AC30 | T10 | e2e test `[010-AC30]`: 500, 503 and silence: the message, «Try again», everything kept |
| 010-AC31 | T10 | e2e test `[010-AC31]`: internet lost before and during sending, nothing is sent when it returns |
| 010-AC32 | T2, T10 | integration test `[010-AC32]`: the same request twice and twice at once: one Story; e2e test: a lost answer, «Try again» shows the ring |
| 010-AC33 | T10 | e2e test `[010-AC33]`: file and mentions are locked, two buttons work |
| 010-AC34 | T10 | e2e test `[010-AC34]`: «Cancel» during the repeat keeps the window locked |
| 010-AC35 | T9 | e2e test `[010-AC35]`: the cross, Escape and «Back» ask; an empty window closes at once |
| 010-AC36 | T9 | e2e test `[010-AC36]`: the warning of the browser, none for an empty window |
| 010-AC37 | T10, T14, T15 | e2e test `[010-AC37]`: publish, comment, delete: the message after 5 seconds, one request after waking up |
| 010-AC38 | T10, T14, T15 | e2e test `[010-AC38]`: the error at the 90th second, no request when the server wakes later |
| 010-AC39 | T1, T17 | integration test `[010-AC39]`: GIF, SVG, HTML, WebM and text named as others, a cut and a damaged file: refused, the storage is empty |
| 010-AC40 | T1, T17, T18 | integration test `[010-AC40]`: each border of a photo and a video, also with a header that lies; another request is answered meanwhile; e2e test: a heavy video gets its answer through the site |
| 010-AC41 | T1 | integration test `[010-AC41]`: whole, at most 1080 × 1920 px, first frame of an animation, no EXIF |
| 010-AC42 | T17 | integration test `[010-AC42]`: no title, place, camera or extra track in the new file; pictures and sound are the same |
| 010-AC43 | T2, T17 | integration test `[010-AC43]`: each case of the list is refused and there is no Story |
| 010-AC44 | T2, T4, T5 | integration test `[010-AC44]`: a foreign author in the body changes nothing, for a Story, view, like and comment |
| 010-AC45 | T10, T18 | e2e test `[010-AC45]`: the name and the reason, mentions stay, for a photo and a video |
| 010-AC46 | T1, T2, T10 | integration test `[010-AC46]`: the 21st Story and the 61st file, deleted ones count, a repeat is answered, 25 at once give 20; e2e test: the message, everything kept |
| 010-AC47 | T1, T17 | integration test `[010-AC47]`: no link; gone after 6 hours, at the start of the server too; used and fresh ones stay |
| 010-AC48 | T2, T10 | integration test `[010-AC48]`: `files_missing` after cleaning; e2e test: the file is sent again, one Story |
| 010-AC49 | T3, T11 | integration test `[010-AC49]`: only unseen, from old to new; e2e test: the first one shown |
| 010-AC50 | T11, T16, T19 | e2e test `[010-AC50]`: name, time, stickers, as many bars as Stories, the open one moves |
| 010-AC51 | T11, T19 | unit test `[010-AC51]`: story, author, end; a link has no next author; e2e test: after 5 seconds; after the end of a video |
| 010-AC52 | T11 | unit test `[010-AC52]`: back to a shown one, the first one starts again; e2e test: both sides of the frame, buttons, arrow keys |
| 010-AC53 | T11, T14, T15, T19 | e2e test `[010-AC53]`: holding, pause, each panel, menu and question, another tab: the bar stands still |
| 010-AC54 | T11, T19 | e2e test `[010-AC54]`: a held file: the placeholder or the cover, the bar starts afterwards |
| 010-AC55 | T19 | e2e test `[010-AC55]`: muted at first; after «Unmute» the next one has sound; muted again after a reload |
| 010-AC56 | T11 | e2e test `[010-AC56]`: the cross, Escape and «Back», from the row and from a link |
| 010-AC57 | T3, T11 | integration test `[010-AC57]`: one author; all active ones for the author; e2e test: the link of another person |
| 010-AC58 | T3, T11 | integration test `[010-AC58]`: the same answer for all four cases; e2e test: the same screen and «Go home» |
| 010-AC59 | T3, T12 | integration test `[010-AC59]`: no link for one that ended or was watched; e2e test: skipped; nothing left: the text, and the circle is gone |
| 010-AC60 | T3, T12, T19 | integration test `[010-AC60]`: a new link for an unseen and for one's own; e2e test: the storage refuses the first link; then the second one too |
| 010-AC61 | T3, T12, T19 | integration test `[010-AC61]`: no new link after a view; e2e test: the text, going on works |
| 010-AC62 | T11 | e2e test `[010-AC62]`: the list of asked files: this one and the next |
| 010-AC63 | T11, T13, T14, T16 | e2e test `[010-AC63]`: viewer, viewers, comments and names: placeholder, error, no internet, waking up; what is shown stays |
| 010-AC64 | T12, T13, T14 | e2e test `[010-AC64]`: like, comment, both lists after the Story was deleted: the text without «Try again» |
| 010-AC65 | T4, T12 | integration test `[010-AC65]`: one view, none for the author; e2e test: the number of the author grows after the photo is seen, not before |
| 010-AC66 | T4 | integration test `[010-AC66]`: three in a row and ten at once: one |
| 010-AC67 | T3, T4, T12 | integration test `[010-AC67]`: gone from the row, the link and new links, there for the others and the author; e2e test: closed, reloaded, another browser |
| 010-AC68 | T13, T14 | e2e test `[010-AC68]`: back to a watched one: like, comment, delete |
| 010-AC69 | T4, T13 | integration test `[010-AC69]`: order, parts of 20, hearts, both numbers; e2e test: the list |
| 010-AC70 | T13 | e2e test `[010-AC70]`: the text |
| 010-AC71 | T4 | integration test `[010-AC71]`: 403 for a viewer, 404 when the Story ended |
| 010-AC72 | T12 | e2e test `[010-AC72]`: the first requests fail: no message, saved later while the viewer is open |
| 010-AC73 | T13 | e2e test `[010-AC73]`: set and taken back before the answer comes |
| 010-AC74 | T4 | integration test `[010-AC74]`: ten at once: one like |
| 010-AC75 | T13 | e2e test `[010-AC75]`: 500 and no internet: the button returns, the message |
| 010-AC76 | T4, T13 | integration test `[010-AC76]`: the like of the author is refused; e2e test: no button |
| 010-AC77 | T4 | integration test `[010-AC77]`: a like without a view adds the view |
| 010-AC78 | T5, T14 | integration test `[010-AC78]`: from new to old, parts of 20, the number; e2e test: name, text, time |
| 010-AC79 | T14 | e2e test `[010-AC79]`: the text, and not while loading |
| 010-AC80 | T5, T14 | integration test `[010-AC80]`: saved with its author and time; e2e test: first in the list, the number grows, the field is empty |
| 010-AC81 | T5, T14 | integration test `[010-AC81]`: empty, spaces and 2201 characters are refused, 2200 saved; e2e test: no request, the text is whole |
| 010-AC82 | T5, T14 | integration test `[010-AC82]`: the same `requestId` twice: one comment; e2e test: 500, silence, no internet and a lost answer: the text stays, one comment |
| 010-AC83 | T5, T14 | integration test `[010-AC83]`: by its author and by the author of the Story; e2e test: the question, the number goes down |
| 010-AC84 | T5, T14 | integration test `[010-AC84]`: 403, and 404 when the Story ended; e2e test: no button at a foreign comment |
| 010-AC85 | T5, T14 | integration test `[010-AC85]`: the second time is 204; e2e test: two tabs |
| 010-AC86 | T14 | e2e test `[010-AC86]`: 500 and no internet: the comment stays, the message |
| 010-AC87 | T14 | e2e test `[010-AC87]`: closing the panel and the viewer ask |
| 010-AC88 | T14 | e2e test `[010-AC88]`: a script, an image with `onerror` and a `javascript:` link are text, nothing runs |
| 010-AC89 | T4, T5, T13, T14 | integration test `[010-AC89]`: the 21st comment and the 61st like of an account, the same for an address; e2e test: the message |
| 010-AC90 | T15 | e2e test `[010-AC90]`: the button at one's own, none at a foreign one |
| 010-AC91 | T15 | e2e test `[010-AC91]`: «Cancel» sends nothing; then the next own Story; after the last one the viewer closes |
| 010-AC92 | T6 | integration test `[010-AC92]`: files and rows are gone, number, author and date stay; with a storage that is down the files go later |
| 010-AC93 | T6, T15 | integration test `[010-AC93]`: the second time is 204; e2e test: 500 and no internet; two tabs |
| 010-AC94 | T6, T15 | integration test `[010-AC94]`: one that ended is erased by its author; e2e test: it ends while the question is open |
| 010-AC95 | T6 | integration test `[010-AC95]`: 403 for a foreign one, 404 for one that ended, nothing changes |
| 010-AC96 | T3, T4, T5 | integration test `[010-AC96]`: at 24 hours every request about it is `not_found`, for the author too |
| 010-AC97 | T3 | integration test `[010-AC97]`: files and all rows are there after 24 hours and after cleaning |
| 010-AC98 | T7 | e2e test `[010-AC98]`: the same login for a real and an invented name, the Stories after it |
| 010-AC99 | T1, T2, T3, T4, T5, T6 | integration test `[010-AC99]`: every request of the table without a session: 401, nothing saved |
| 010-AC100 | T3 | integration test `[010-AC100]`: the exact list of fields, links end after 900 seconds |
| 010-AC101 | T4, T5, T6 | integration test `[010-AC101]`: the exact list of fields of all three |
| 010-AC102 | T3, T4, T5 | integration test `[010-AC102]`: `limit=100` still gives 20 |
| 010-AC103 | T7, T20 | unit test `[010-AC103]`: every text of the spec word for word; e2e test: the row, the window and the viewer in Russian, comments unchanged |
| 010-AC104 | T20 | e2e test `[010-AC104]`: 360 to 1920 px, both languages: the row, the window, the viewer with each panel; the frame is whole |
| 010-AC105 | T20 | e2e test `[010-AC105]`: published, watched, liked, commented and deleted by keyboard; Tab stays inside; the focus afterwards |

## Risks
- The time. The deadline is the evening of 26 December and this is the largest feature so far. The order is the answer: after T12 photos work as a whole, after T16 everything but video. If the time ends there, video needs a decision of the author, because R-031 asks for it.
- Safari, Firefox and phones were not tried with video. The warnings of 010-AC13 and 010-AC14 cover a browser that cannot do it; how fast a phone is, is not known.
- Render's memory: up to 8 files of 10 MB can be in work, and rebuilding needs about 40 MB more. Measured only on this computer.
- 10 MB in 120 seconds needs an upload of about 0.7 Mbit/s. A slower one ends with «Try again».
- Browsers may skip a step of the history that was added without a click. Then «Back» on `/stories/{name}`, opened by a link and never clicked, leaves the site instead of opening Home. To be tried in T11.
- Downloads from the storage are limited to 5 GB a month: about 500 views of the heaviest videos.
- Home now asks for the row too. Tests of 001–005 that count requests or look for the only list on Home may need a more exact question; what they check must not change.
- 004 is being written at the same time and also adds a migration and texts. Whoever merges second brings `main` into the branch and runs all tests again.
- `check.mjs analyze` says that R-093 and R-098 are not in `tz/TZ.md`. They stand in CR-001 and CR-003, which the script does not read, as with 003 and 005.

## Log
- 2026-12-25 — created. Video was tried before the plan was written, the numbers are in ADR-0014. The scripts lay in a temporary folder and are not in the repository.
- 2026-12-25 — T1–T5 done. Three small files that the plan did not name: `lib/parts.ts` and `validation/place.ts`, the parts of a list for the feed, viewers and comments (the feed of 005 uses them too), and `storyView.controller.ts`. The hourly cleaning stands in `server.ts` for photos and Stories alike.
- 2026-12-25 — T2 makes only Stories with a photo. `cover` in `POST /api/stories`, `kind=video` and the part of 010-AC43 about a video without its first frame come with T17.
- 2026-12-25 — for T8: watching between two parts of the row neither repeats nor misses an author. If a shown author deletes their newest Story meanwhile and has an older unseen one, the next part names them again, so the site must leave out names it already shows.
- 2026-12-25 — the test of 010-AC78 was corrected after its red commit: it took times that differ by milliseconds for equal ones.
- 2026-12-25 — T7 moved four more things that the window of a Story needs, cut out of the window of a post: `ui/files-button`, `ui/window-footer`, `lib/use-file-drop`, `lib/use-leave-warning`; and `lib/use-furthest-seen` for the row. `api.ts` got the requests of T8–T10, each later task adds its own.
- 2026-12-25 — T9 has one more file, `create/use-story-draft.ts`: reading the chosen file, as `use-draft.ts` does for a post. Until T11 the circles of authors, and one's own with active Stories, open nothing. Until T18 a video is refused as a file that does not suit, and the file dialog offers only photos.
- 2026-12-25 — T10: one check was taken out of its tests after the red commit: they looked for the ring behind the open window, where it cannot be found. The keyboard test of 005-AC70 now keeps the Stories of other tests out of the row, as it did with their posts: they stood between the menu and the post.
- 2026-12-25 — T17 was done on its own branch, `work/2026-12-25-010-video-server`. Files that the plan did not name: `validation/story.schema.ts` (`kind=video`, `cover`), `middlewares/fileBody.ts` (a file over 10 MB is `video_rejected` for a video), a comment in `routes/storyFile.routes.ts`, and `test/createStory.test.ts` for the part of 010-AC43 about the first frame.
- 2026-12-25 — T17: a video without a cover, a photo with one and a cover that is not a waiting photo are all `files_missing`, as with any other file that does not fit.
- 2026-12-25 — for T18: a video may be stored turned, the limit of 720 × 1280 px is for how it is shown. The server refuses as `broken` a file in fragments (its header does not say how long it lasts) and a track with more than 10,000 packets; a minute at 30 frames a second has about 1,800. It also leaves out the remarks inside the pictures (SEI), since anything can be written there.
- 2026-12-25 — T17 measured on this computer: 9 MB with 1,800 pictures took about 115 ms and 20–25 MB more memory; other requests waited at most 14 ms.
- 2026-12-25 — the test of 010-AC39 about a damaged middle was corrected after its red commit: it counted half of an odd number of bytes. Now it damages pictures for certain, not the sound, where damage is not noticed.
- 2026-12-25 — T16 is done in the window and stays open for the viewer, which is on its own branch. After the merge the viewer puts `<StickerLayer>` with a `<Sticker>` for each mention into its `StoryFrame`, and the tests of 010-AC23 and 010-AC50 look at stickers there. `api.ts` and `use-story-draft.ts` were changed too, for the request of names and the changes of the draft.
- 2026-12-25 — T16: a new sticker takes a free row of the frame, so it does not cover another one. The test of 010-AC63 without internet asks the real server since its red commit: a made-up answer comes without internet too.
- 2026-12-25 — T18 has one more file, `create/video-rules.ts`: the size, the sound and the length, for choosing and preparing alike. `api.ts`, `draft.ts` and `use-story-draft.ts` were changed too. The test clips lie in `e2e/videos`. `protection.spec.ts` did not need a change.
- 2026-12-25 — T18: the prepared video ends at 60.9 seconds. Otherwise the last sound of a video of 60.95 seconds could make it 61 for the server. The server's reasons `size`, `weight` and `type` are about the prepared file, so the author reads «couldn't open the file».
- 2026-12-25 — T18: a check of 010-AC10 waits for the video to play since its red commit: it looked at one moment. The test of 005-AC28 about the waiting time says 130 seconds instead of 70, as this plan changes it.
- 2026-12-25 — T11 also changes `tray/tray.tsx` and `tray/circle.tsx`, whose circles now open Stories, `story-frame.tsx`, whose picture says when it has loaded, and `api.ts`. The page of a link is `StoriesScreen` in `viewer-provider.tsx`. One test of 010-AC51 was corrected after the red commit: the row itself asks for its next part when its end is seen, so the error has to begin before the click.
- 2026-12-25 — T11: the viewer follows the theme of the site. «Pause» stays until «Play», also on the next Story. The next Story is loaded in advance only when it is of the same author. «Back» on a link that was never clicked was tried in Chromium with the back button of a mouse: it opens Home. The button of the browser itself was not tried.
- 2026-12-25 — T11: in the whole browser run 399 of 401 tests passed; two tests of the viewer counted photos of other tests' posts. They got an empty feed, and «Your story» now waits for the name of the account. After that only the tests of the row, the window and the viewer were run again, 56, all green: further whole runs were cut off by other sessions on the same ports. The next whole run is that of T12.
- 2026-12-25 — T12: a view that was not saved is sent again every 5 seconds while the viewer is open. `showOwnRing` and the new `hideAuthors` in `api.ts` share one helper, `changeTray`. After the red commit was made, three of its tests were run once more on the old code: before that they had stopped at a wrong locator. The ring of «Your story» stays until the next visit of Home when one's own Stories have ended meanwhile.
- 2026-12-25 — T12: the whole browser run, in three parts with 2 workers: 413 of 414 passed. In the last one, 003-AC18 in `waking-menu.spec.ts`, the process of the browser tests crashed before the test began; its file was run again alone, 13 of 13.
- 2026-12-25 — T13 has one more file for tests, `e2e/panels.ts`: what the tests of both panels share. The panels stand beside the viewer and not in its `Portal`, which gives its own `ref` to its children. The viewer is now one layer lower (`z-40`), so that the shade of a panel lies on it. Requests about one like go one after another, so the last press wins on the server too. By the wish of the user the look follows Instagram: the heart at the right end of the row, the list as a sheet from below, so `panel.tsx` has its own window and not `Dialog`. The whole browser run: 419 passed.
- 2026-12-25 — T13, for T12: 010-AC68 was tested with a view that the test itself saves on the server. That the site saves it, and that the number of the author grows from it (010-AC65), is proven by T12.
- 2026-12-25 — T17, a check of the video code by Grok: hidden text after the settings of the picture and the sound no longer stays in the file; of sound only AAC-LC with 1 or 2 channels is accepted, as the site makes it. The limit of 720 × 1280 px is for the shown size, and a decoder may unpack at most 16 px more. `h264.ts` and `rebuildVideo.ts` moved to `backend/src/lib/video/`. Known and left: text hidden on purpose inside the pieces with the settings of the picture (SPS, PPS) stays.
- 2026-12-25 — T15 also changes `viewer.tsx`, `api.ts` (the request, and the ring of «Your story» goes with the last own Story) and `test/viewer-state.test.ts`. The next own Story is the one after the deleted one; when the newest is deleted, the viewer closes although earlier ones are left. «Back» while the question is open closes the viewer too, as 010-AC56 says; what is already being deleted is still deleted. After the red commit the tests wait for the question to go before they look whether the viewer has closed: under the question it cannot be found anyway. The whole browser run: 473 passed.
- 2026-12-25 — T16 is done in the viewer too: `story-media.tsx` shows the stickers when the file has loaded. The new test looks only at visible stickers since its red commit: the next Story loads behind the open one, with its own.
- 2026-12-25 — T18: `read-video.ts`, `prepare-video.ts` and `video-rules.ts` moved to `create/video/`, at the user's request. Nothing else changed in them.
- 2026-12-25 — T14 also changes `viewer-provider.tsx`, because «Back» has to ask about unsent text too (010-AC87), `panel.tsx` (the type of a panel that can refuse to close) and `e2e/panels.ts`. «Back» closes what stands on top: the question, then the panel, then the viewer. The spec does not say this order.
- 2026-12-25 — T14 leaves out the two things that this spec leaves to the user: a warning when the tab itself is closed with an unsent comment, and «Cancel» for a comment that waits for the server. Known and left: when a comment is sent while the next part of the list is loading, the number can be off by one until the panel is opened again.
- 2026-12-25 — T14: the tests of 010-AC37 and 010-AC38 about deleting were corrected after their red commit: they counted the comments while the question still hid them. Now they wait until it has closed. The whole browser run: 493 passed; unit tests of the site: 147 passed.
- 2026-12-25 — T19 also changes `viewer.tsx` (the button of the sound) and `bars.tsx`. The bar plays and stops the video itself, so both always go together. A video counts as loaded when its size and length are known, with the cover on the screen: phones load the rest only when it plays. An expired link of one's own video is changed for a new one, and the video then starts from the beginning. The storage of the tests answers requests for a part of a file.
- 2026-12-25 — T19: three tests were corrected after the red commit. One refused a link once more after «Try again». The one with a published video got a picture from the made-up storage, and after it the row went on to the authors of other tests. The whole browser run after joining the comments: 516 passed; after joining the profiles of 004: 546 passed. Watching was tried only in Chromium.
- 2026-12-25 — T20 also corrects what was found on the way, in files that the plan did not name: Escape in the first moments after the comments open closed the whole viewer (`viewer.tsx`); the number of comments could be off by one when one was sent while the next part was loading, so the note of T14 about it no longer holds (`api.ts`); inside a Story the round spinner stands instead of the grey placeholder, and `skeleton.tsx` is gone. Tests got `story-tour.ts` and `keyboard.ts`. The walk was made by a script, not by a person. The whole browser run went in two parts, because the site of the tests stopped in the middle: 566 passed.
