---
status: approved
change: "005"
spec: changes/005-posts-and-feed/spec.md
created: 2026-12-24
---

# 005 — Plan

## Approach
Server first: photos, posts, the feed, changes and cleaning, all tested against a small storage that runs on this computer. Then the site: how a post looks, the feed on Home, and after them the window that creates a post, step by step. The browser cuts the photo and sends a small file; the server checks it and creates it anew. Photos go first, the post is created last by one request that can be repeated safely. Who may see a post is decided in one place, so feature 008 changes it once.

## Decisions
- D1 — The browser cuts the photo, the site passes it on, the server creates it anew with `sharp` → [ADR-0012](../../docs/adr/0012-photos-are-cut-in-the-browser.md).
- D2 — Photos first, then the post once; limits are counted in the database; unused photos are cleaned every hour; deleting hides → [ADR-0013](../../docs/adr/0013-photos-first-then-the-post-once.md).
- D3 — Who sees a post is one condition, `available` in `post.service.ts`. The feed, the page, editing and deleting all go through it, because 008 has to narrow it everywhere at once.
- D4 — The feed continues from a place, not from a page number: `next` holds the time and the number of the last post. New and deleted posts then cause neither repeats nor gaps (005-AC39).
- D5 — `POST /api/photos` stands in `app.ts` before the JSON parser, with its own `requireAccount` and account limit. The parser reads every body as JSON up to 100 KB and would refuse a photo, and other requests keep that limit (005-AC28).
- D6 — Waiting for a sleeping server and sending are two separate steps, as in `use-saved-choice.ts`. A change can be cancelled while it waits; while it is being sent the window stays open. So a cancelled change is never done later (005-AC85). One hook, `use-change.ts`, for publishing, editing and deleting.
- D7 — A created post is unknown only when the request was sent and no answer of our server came. An answer with a `code` means that there is no post. A failure of the wait means that nothing was sent. If the database broke at the very moment of saving, the repeat still finds the post by its `requestId`, so there is never a second one.
- D8 — «Back»: opening a window adds a step to the browser's history. «Back» returns to the same page, and the window decides whether to ask, stay or close. Tried on Next.js 16.5.3: the page is not reloaded, and after closing «Back» works as usual.
- D9 — A photo keeps the link it was shown with until the link fails, even when newer data came. A new link would download the same photo again, and downloads are limited to 5 GB a month (ADR-0010).
- D10 — Which photos to load and when to ask for the next part are decided by one number: the furthest post the person has seen. The browser's own `loading="lazy"` starts several screens ahead, more than 005-AC48 allows.
- D11 — The button in the menu is passed to `AppShell` from the layout. `shared` must not import from `features`.
- D12 — The tests get a storage of their own, `backend/test/storage.ts`, in memory. The server and the browser of the e2e tests both use it, so a published photo is really seen. `files.test.ts` still checks the real one.
- D13 — The tests of 001–003 that used the empty Home as an example of a section move to another section, because Home now shows posts. What they check does not change.

## Contracts
**API** (everything needs login)

| Request | Answer | Refusals |
|---|---|---|
| `POST /api/photos?shape=square`, body: the file | `201 { id }` | `photo_rejected`, `too_many_requests` |
| `POST /api/posts` `{ requestId, shape, caption, photos: [id] }` | `201` post; `200` the same post for a repeated `requestId` | `bad_request`, `photos_missing`, `too_many_requests`; `not_found` when that post was deleted since |
| `GET /api/feed?after=…` | `{ posts, next }`, at most 10; `next` is `null` at the end | `bad_request` |
| `GET /api/posts/:id` | post with new links | `not_found`, also for an id that is not a UUID |
| `PATCH /api/posts/:id` `{ caption }` | post | `bad_request`, `forbidden`, `not_found` |
| `DELETE /api/posts/:id` | `204`, also when one's own post is already deleted | `forbidden`, `not_found` |

`shape` is `square` (1:1), `portrait` (4:5) or `landscape` (1.91:1).

**New errors** in `errors.ts`
- `photo_rejected`, 422, with `reason`: `type`, `weight`, `pixels` or `broken`.
- `photos_missing`, 409: some photos are not waiting for a post. They are foreign, already used, cut for another shape or cleaned away; the answer does not say which.

**Post**, the same everywhere
```ts
type Post = {
  id: string;
  author: string;       // username
  own: boolean;
  shape: 'square' | 'portrait' | 'landscape';
  caption: string;
  createdAt: string;
  photos: string[];     // links for 15 minutes, in order
};
```

**Tables**
```prisma
enum Shape { square portrait landscape }

model Post {
  id        String    @id @default(uuid(7))
  authorId  String
  requestId String
  shape     Shape
  caption   String
  createdAt DateTime  @default(now())
  deletedAt DateTime?
  photos    Photo[]
  @@unique([authorId, requestId])
  @@index([createdAt, id])
  @@index([authorId, createdAt])
}

model Photo {
  id        String    @id @default(uuid(7))
  ownerId   String
  shape     Shape
  fileKey   String    // up to 1080 px wide
  smallKey  String    // up to 480 px wide, for the grids of 004 and 007
  ready     Boolean   @default(false) // both files are saved
  createdAt DateTime  @default(now())
  postId    String?
  position  Int?
  @@unique([postId, position])
  @@index([ownerId, createdAt])
  @@index([createdAt])
}
```
Both refer to `Account`. The migration only adds (ADR-0008).

**Storage**: `saveFile(body, contentType, key = randomUUID())`. A caller can choose the key beforehand. Files are saved with `Cache-Control: private, max-age=900`.

**Caption**: `\r\n` becomes `\n`, then `trim()`, then at most 2200 of `[...caption].length`. The character with code 0 is refused, PostgreSQL cannot store it. The same rule stands in `backend/src/validation/post.schema.ts` and `web/src/features/posts/rules.ts`.

**For the next features (site)**
- `Dialog` and `Confirm` in `shared/ui`: focus stays inside and returns to the button that opened the window, or to `<main>` when it is gone.
- `useBackGuard(onBack)` → `{ enter, leave }`: call `enter` in the click that opens a window. `onBack` returns true when the window may close.
- `useChange()` → `{ run, cancel, state, waking }`: `state` is `idle`, `waiting` or `sending`.
- `<LoadState>` in `shared/ui`: placeholder, waking message and load error of a request, taken out of `SectionScreen`.
- `showPost(post)`, `hidePost(id)` in `features/posts/api.ts` change a post in every list of this tab. 004 and 007 add their lists there.
- `<PostCard post>` shows a post. 006 adds likes and comments to it.

**A change of `base-api.ts`**: a change that was being sent when the internet disappeared ends at once with `connection_lost`. Login and registration get this too.

**Texts**: the table of the spec, keys `post.*`, `create.*`, `feed.*`, `time.*`. `empty.home.*` get the new texts.

## Files
```
backend/
  prisma/schema.prisma, migrations/…_posts/            tables
  src/app.ts, src/server.ts                            route of photos, cleaning
  src/lib/recreatePhoto.ts                             new: checks a file and makes two sizes
  src/lib/lockAccount.ts                               new: requests of one account go one by one
  src/middlewares/errors.ts, photoBody.ts (new)
  src/routes/  photo.routes.ts  post.routes.ts  feed.routes.ts          new
  src/controllers/  photo.controller.ts  post.controller.ts             new
  src/services/  photo.service.ts  post.service.ts (new)  file.service.ts
  src/validation/post.schema.ts                        new
  test/storage.ts (new), e2eServer.ts, posts’ tests
web/
  next.config.ts, playwright.config.ts, src/proxy.ts
  src/app/(main)/  layout.tsx  page.tsx  p/[id]/page.tsx (new)
  src/shared/api/  base-api.ts  use-change.ts (new)
  src/shared/lib/  use-back-guard.ts (new)  i18n/en.ts  i18n/ru.ts
  src/shared/ui/  dialog.tsx  confirm.tsx  load-state.tsx (new)  section-screen.tsx
  src/shared/layout/app-shell.tsx
  src/features/posts/                                  new
    api.ts  rules.ts  post-time.ts  use-furthest-seen.ts
    components/  feed  post-screen  post-card  photo-carousel  post-photo  post-caption
                 post-options  edit-caption  delete-post
    create/      create-button  create-window  choose-photos  arrange-photos  crop-frame
                 photo-strip  write-caption  draft.ts  crop.ts  read-photo.ts  cut-photo.ts  use-publish.ts
```

## Before the code (the user does this)
1. By approving the plan, say yes to installing `sharp` in `backend`. It is free and already comes with Next.js on the site.
2. When 003 is in `main`, say "go" to bringing `main` into this branch, in the folder `insta-clone-005`. No code is written before that, otherwise the same files are changed twice.
3. Copy `backend/.env` into `insta-clone-005/backend/` and change the database name in `DATABASE_URL` to `insta_clone_005`. Then the tables of 005 do not get into the database of the other chat.
4. Do not run the browser tests in both folders at the same time: they use the same ports.

## Tasks
Server:
- [x] T1 — `sharp`; a file is checked by its first bytes, weight and pixels and created anew in two sizes, exactly in its shape · AC: 005-AC27, 005-AC28, 005-AC29, 005-AC89 · files: backend/package.json, backend/src/lib/recreatePhoto.ts, backend/test/recreatePhoto.test.ts
- [x] T2 — Tables; the storage for tests; `POST /api/photos` with its own body, one photo at a time, the row before the files, 600 an hour · AC: 005-AC24, 005-AC27, 005-AC28, 005-AC29, 005-AC34, 005-AC35, 005-AC66 · files: backend/prisma/schema.prisma, backend/prisma/migrations, backend/src/app.ts, backend/src/lib/lockAccount.ts, backend/src/middlewares/errors.ts, backend/src/middlewares/photoBody.ts, backend/src/routes/photo.routes.ts, backend/src/controllers/photo.controller.ts, backend/src/services/photo.service.ts, backend/src/services/file.service.ts, backend/test/storage.ts, backend/test/photos.test.ts
- [x] T3 — `POST /api/posts`: one transaction, one post for one `requestId`, the author from the session, 20 an hour, wrong requests refused · AC: 005-AC13, 005-AC15, 005-AC16, 005-AC22, 005-AC23, 005-AC30, 005-AC31, 005-AC33, 005-AC35, 005-AC66, 005-AC90 · files: backend/src/app.ts, backend/src/routes/post.routes.ts, backend/src/controllers/post.controller.ts, backend/src/services/post.service.ts, backend/src/validation/post.schema.ts, backend/test/createPost.test.ts
- [x] T4 — `GET /api/feed` and `GET /api/posts/:id`: the order, parts of 10, only the allowed fields, links for 15 minutes · AC: 005-AC36, 005-AC39, 005-AC44, 005-AC54, 005-AC66, 005-AC67 · files: backend/src/app.ts, backend/src/routes/feed.routes.ts, backend/src/routes/post.routes.ts, backend/src/controllers/post.controller.ts, backend/src/services/post.service.ts, backend/src/validation/post.schema.ts, backend/test/feed.test.ts, backend/test/post.test.ts
- [x] T5 — Editing the caption and deleting: only one's own, everything is kept, the place in the feed too · AC: 005-AC62, 005-AC64, 005-AC65, 005-AC66, 005-AC76, 005-AC82, 005-AC83, 005-AC90 · files: backend/src/routes/post.routes.ts, backend/src/controllers/post.controller.ts, backend/src/services/post.service.ts, backend/test/changePost.test.ts
- [x] T6 — Photos without a post are deleted at the start and every hour; the window learns that they are gone · AC: 005-AC24, 005-AC87 · files: backend/src/server.ts, backend/src/services/photo.service.ts, backend/test/unusedPhotos.test.ts

Site, looking:
- [x] T7 — The way to the server: 11 MB and 70 seconds for `/api`, `/p/…` only for those who logged in, `connection_lost` while sending, all texts, the test storage in the browser tests · AC: 005-AC28, 005-AC55, 005-AC68, 005-AC77 · files: web/next.config.ts, web/src/proxy.ts, web/src/shared/api/base-api.ts, web/src/shared/lib/i18n/en.ts, web/src/shared/lib/i18n/ru.ts, web/playwright.config.ts, web/e2e/fixtures.ts, web/e2e/files.spec.ts, web/e2e/photo-upload.spec.ts, web/test/i18n.test.ts, backend/test/e2eServer.ts
- [x] T8 — A post and its page: author, carousel, caption, time, new links instead of expired ones, «Post unavailable» · AC: 005-AC37, 005-AC43, 005-AC45, 005-AC46, 005-AC47, 005-AC49, 005-AC50, 005-AC52, 005-AC53, 005-AC54, 005-AC68, 005-AC75, 005-AC81 · files: web/src/app/(main)/p/[id]/page.tsx, web/src/shared/ui/load-state.tsx, web/src/shared/ui/section-screen.tsx, web/src/features/posts/api.ts, web/src/features/posts/rules.ts, web/src/features/posts/post-time.ts, web/src/features/posts/components/post-screen.tsx, web/src/features/posts/components/post-card.tsx, web/src/features/posts/components/photo-carousel.tsx, web/src/features/posts/components/post-photo.tsx, web/src/features/posts/components/post-caption.tsx, web/test/post-time.test.ts, web/e2e/post.spec.ts, web/e2e/photo-links.spec.ts
- [x] T9 — The feed on Home: parts, errors under the posts, the end, the empty feed, photos loaded only when needed; the older tests move from Home to other sections · AC: 005-AC36, 005-AC38, 005-AC39, 005-AC40, 005-AC41, 005-AC42, 005-AC43, 005-AC48, 005-AC51, 005-AC74 · files: web/src/app/(main)/page.tsx, web/src/features/posts/components/feed.tsx, web/src/features/posts/components/post-caption.tsx, web/src/features/posts/use-furthest-seen.ts, web/e2e/feed.spec.ts, web/e2e/waking-feed.spec.ts, web/e2e/section.spec.ts, web/e2e/waking-section.spec.ts, web/e2e/offline.spec.ts, web/e2e/sweep.spec.ts

Site, creating:
- [x] T10 — The button in the menu at every width and in the empty feed; the window; choosing files with a reason for each refused one · AC: 005-AC1, 005-AC2, 005-AC3, 005-AC4, 005-AC5, 005-AC6, 005-AC7, 005-AC8, 005-AC42, 005-AC70 · files: web/src/app/(main)/layout.tsx, web/src/shared/layout/app-shell.tsx, web/src/shared/ui/dialog.tsx, web/src/features/posts/create/create-button.tsx, web/src/features/posts/create/create-window.tsx, web/src/features/posts/create/choose-photos.tsx, web/src/features/posts/create/draft.ts, web/src/features/posts/create/read-photo.ts, web/src/features/posts/components/feed.tsx, web/test/draft.test.ts, web/e2e/create-choose.spec.ts, web/e2e/more-menu.spec.ts, web/e2e/layout.spec.ts
- [x] T11 — Shape, moving, zooming, order by mouse, finger and buttons; the photo is cut as it was seen · AC: 005-AC8, 005-AC9, 005-AC10, 005-AC12, 005-AC14, 005-AC79, 005-AC88, 005-AC89 · files: web/src/features/posts/create/arrange-photos.tsx, web/src/features/posts/create/crop-frame.tsx, web/src/features/posts/create/photo-strip.tsx, web/src/features/posts/create/crop.ts, web/src/features/posts/create/cut-photo.ts, web/src/features/posts/create/draft.ts, web/test/crop.test.ts, web/test/draft.test.ts, web/e2e/create-arrange.spec.ts
- [x] T12 — Caption and «Share»: progress, one post, Home with the new post first · AC: 005-AC11, 005-AC13, 005-AC14, 005-AC15, 005-AC16, 005-AC17, 005-AC18, 005-AC19, 005-AC79, 005-AC80, 005-AC89, 005-AC90 · files: web/src/shared/api/use-change.ts, web/src/features/posts/api.ts, web/src/features/posts/rules.ts, web/src/features/posts/create/write-caption.tsx, web/src/features/posts/create/use-publish.ts, web/src/features/posts/create/create-window.tsx, web/test/caption.test.ts, web/e2e/create-publish.spec.ts
- [x] T13 — When publishing fails: every error keeps the window, «Cancel», a lost answer, photos that are gone, a sleeping server · AC: 005-AC20, 005-AC21, 005-AC22, 005-AC32, 005-AC33, 005-AC34, 005-AC71, 005-AC72, 005-AC73, 005-AC78, 005-AC86, 005-AC87 · files: web/src/features/posts/create/use-publish.ts, web/src/features/posts/create/write-caption.tsx, web/src/features/posts/create/create-window.tsx, web/e2e/create-errors.spec.ts, web/e2e/waking-create.spec.ts
- [x] T14 — Leaving the window: the question, «Back», closing the tab · AC: 005-AC25, 005-AC26, 005-AC70, 005-AC84 · files: web/src/shared/ui/confirm.tsx, web/src/shared/lib/use-back-guard.ts, web/src/features/posts/create/create-window.tsx, web/e2e/create-leave.spec.ts

Site, one's own post:
- [x] T15 — «…», editing the caption, deleting, with every error and a sleeping server · AC: 005-AC56, 005-AC57, 005-AC58, 005-AC59, 005-AC60, 005-AC61, 005-AC63, 005-AC64, 005-AC70, 005-AC72, 005-AC73, 005-AC76, 005-AC77, 005-AC85 · files: web/src/features/posts/api.ts, web/src/features/posts/components/post-options.tsx, web/src/features/posts/components/edit-caption.tsx, web/src/features/posts/components/delete-post.tsx, web/src/features/posts/components/post-card.tsx, web/e2e/edit-post.spec.ts, web/e2e/delete-post.spec.ts, web/e2e/waking-post.spec.ts
- [x] T16 — The whole feature together: every width, both themes and languages, the keyboard; README; a walk by hand · AC: 005-AC68, 005-AC69, 005-AC70 · files: web/e2e/sweep.spec.ts, web/e2e/post-keyboard.spec.ts, README.md, changes/005-posts-and-feed/evidence.md

**After the merge** (not a task, it needs the published site): publish a post with three photos from a phone and from a computer, look at Render's memory, delete the post.

## Coverage matrix
"Unit" and "integration" are vitest (`npm --prefix web test`, `npm --prefix backend test`). "E2e" is Playwright on the production build with the real server, database and the storage of the tests. "Walk" is done by hand and written into the evidence.

| AC | Task | Proven by |
|---|---|---|
| 005-AC1 | T10 | e2e test `[005-AC1]`: at 1280 and 1920 px the heading and the item with its label stand above «More» |
| 005-AC2 | T10 | e2e test `[005-AC2]`: at 768 and 1279 px an icon with the name and the hint, no visible label |
| 005-AC3 | T10 | e2e test `[005-AC3]`: at 360 and 767 px the icon is in the top bar with «Notifications» and «More» |
| 005-AC4 | T10 | e2e test `[005-AC4]`: opens from every section, the address stays; under 768 px it covers the whole screen |
| 005-AC5 | T10 | e2e test `[005-AC5]`: files chosen and files dropped are added to the end, in order |
| 005-AC6 | T10 | e2e test `[005-AC6]`: a GIF named .jpg, a heavy file, one of 51 megapixels and a broken one: name and reason of each, the good one is added |
| 005-AC7 | T10 | unit test `[005-AC7]`: 28 + 5 gives the first 30; e2e test: the message |
| 005-AC8 | T10, T11 | unit test `[005-AC8]`: the rest keep their order; e2e test: after the last one the choice of files is back |
| 005-AC9 | T11 | unit test `[005-AC9]`: a new shape centres every photo without zoom; e2e test: the frame changes for all photos |
| 005-AC10 | T11 | unit test `[005-AC10]`: zoom from 1 to 3 and moves to every side never leave an empty place; e2e test: only this photo changes |
| 005-AC11 | T12 | e2e test `[005-AC11]`: a photo of four colours is moved and zoomed; the pixels of the published photo are those of the frame |
| 005-AC12 | T11 | unit test `[005-AC12]`: a move keeps the crops; e2e tests: mouse, touch, both buttons |
| 005-AC13 | T3, T12 | integration test `[005-AC13]`: the order of the request; e2e test: the order after sorting |
| 005-AC14 | T11, T12 | e2e test `[005-AC14]`: to the caption, back to the first step and forward again, everything is as it was |
| 005-AC15 | T3, T12 | integration test `[005-AC15]`: author, photos and caption in the database; e2e test: three photos |
| 005-AC16 | T3, T12 | integration test `[005-AC16]`: an empty caption and one of spaces; e2e test: no empty line in the post |
| 005-AC17 | T12 | unit test `[005-AC17]`: letters, emoji and line breaks are counted by Unicode characters; e2e test: the counter |
| 005-AC18 | T12 | e2e test `[005-AC18]`: 2201 characters: the message, no request, the text is whole |
| 005-AC19 | T12 | e2e test `[005-AC19]`: held requests: «Sharing… 1 of 3», a second click and Escape change nothing, one post |
| 005-AC20 | T13 | e2e test `[005-AC20]`: 500, 503 and silence for 60 seconds on a photo and 10 on the post: the message, «Try again», everything kept |
| 005-AC21 | T13 | e2e test `[005-AC21]`: internet lost before and during sending; nothing is sent when it returns |
| 005-AC22 | T3, T13 | integration test `[005-AC22]`: the same request twice and twice at once, one post; e2e test: the answer is thrown away, «Try again» shows the created post |
| 005-AC23 | T3 | integration test `[005-AC23]`: one of three photos is not saved: refused, no post in the feed |
| 005-AC24 | T2, T6 | integration test `[005-AC24]`: the answer has no link; after 6 hours files and row are gone, also at the start of the server and when a saving broke off; attached and fresh ones stay |
| 005-AC25 | T14 | e2e test `[005-AC25]`: the cross, Escape and «Back» ask; «Cancel» keeps everything, «Discard» closes; an empty window closes at once |
| 005-AC26 | T14 | e2e test `[005-AC26]`: closing the tab calls the browser's warning, with an empty window it does not |
| 005-AC27 | T1, T2 | integration test `[005-AC27]`: GIF, SVG, HTML and text named as photos, a cut-off JPEG: `photo_rejected`, the storage is empty |
| 005-AC28 | T1, T2, T7 | integration test `[005-AC28]`: 10 MB is accepted, one byte more and 51 megapixels are not, another request is answered meanwhile, JSON over 100 KB is still refused; e2e test: the same weight through the site |
| 005-AC29 | T1, T2 | integration test `[005-AC29]`: 1080 and 480 px, a small photo is not enlarged, no EXIF with a place and a camera |
| 005-AC30 | T3 | integration test `[005-AC30]`: each case of the list is refused and there is no post |
| 005-AC31 | T3 | integration test `[005-AC31]`: a foreign `author` and `authorId` in the body change nothing |
| 005-AC32 | T13 | e2e test `[005-AC32]`: the server refuses the second photo: its name and the reason, no post, everything kept |
| 005-AC33 | T3, T13 | integration test `[005-AC33]`: the 21st is refused, deleted ones count, a repeat of the 20th is answered; e2e test: the message, everything kept |
| 005-AC34 | T2, T13 | integration test `[005-AC34]`: the 601st photo is refused, used or not; e2e test: the same message |
| 005-AC35 | T2, T3 | integration tests `[005-AC35]`: 25 posts at once give 20; 5 photos at once after 598 give 2 |
| 005-AC36 | T4, T9 | integration test `[005-AC36]`: posts of three accounts by date; e2e test: the same on Home |
| 005-AC37 | T8 | unit test `[005-AC37]`: the time at each border; e2e test: name, photo, caption, the time leads to `/p/…` |
| 005-AC38 | T9 | e2e test `[005-AC38]`: no request at the seventh post, one at the eighth |
| 005-AC39 | T4, T9 | integration test `[005-AC39]`: posts added and deleted between parts, also with equal dates: no repeats, no gaps; e2e test: the same on the screen |
| 005-AC40 | T9 | e2e test `[005-AC40]`: the posts stay, the error under them, «Try again» loads the part |
| 005-AC41 | T9 | e2e test `[005-AC41]`: the text under the last post, and not before |
| 005-AC42 | T9, T10 | e2e test `[005-AC42]`: the text and the button, which opens the window |
| 005-AC43 | T8, T9 | e2e tests `[005-AC43]`: placeholder, error, no internet, waking up, for Home and for the page of a post |
| 005-AC44 | T4 | integration test `[005-AC44]`: `limit=100` in the request still gives 10 |
| 005-AC45 | T8 | e2e test `[005-AC45]`: one photo is seen, the dot moves with it |
| 005-AC46 | T8 | e2e test `[005-AC46]`: the buttons on the first, a middle and the last photo |
| 005-AC47 | T8 | e2e test `[005-AC47]`: a held photo: the height of the post is the same before and after, for each shape |
| 005-AC48 | T9 | e2e test `[005-AC48]`: the list of asked files: only the seen post and the first photo of the next one, only the next photo of the carousel |
| 005-AC49 | T8 | e2e test `[005-AC49]`: the storage refuses the first link: a new one is asked for and the photo is seen |
| 005-AC50 | T8 | e2e test `[005-AC50]`: the new link fails too: the text and «Try again», which works |
| 005-AC51 | T9 | e2e test `[005-AC51]`: a long caption and one of three lines are folded, «more» opens them; whole on the page of the post |
| 005-AC52 | T8 | e2e test `[005-AC52]`: a script, an image with `onerror` and a `javascript:` link are text, nothing runs |
| 005-AC53 | T8 | e2e test `[005-AC53]`: another person opens the link |
| 005-AC54 | T4, T8 | integration test `[005-AC54]`: the same answer for none, deleted and a wrong id; e2e test: the same screen and «Go home» |
| 005-AC55 | T7 | e2e test `[005-AC55]`: a guest gets the same login for a real and an invented post, and the post after login |
| 005-AC56 | T15 | e2e test `[005-AC56]`: the button on one's own post, none on a foreign one |
| 005-AC57 | T15 | e2e test `[005-AC57]`: new caption in the feed and on the page of the post without a reload |
| 005-AC58 | T15 | e2e test `[005-AC58]`: 500, 503 and silence: the message, the text stays, the old caption in the post |
| 005-AC59 | T15 | e2e test `[005-AC59]`: the cross, Escape and «Back» with a changed and an unchanged caption |
| 005-AC60 | T15 | e2e test `[005-AC60]`: the question, «Cancel», no request |
| 005-AC61 | T15 | e2e test `[005-AC61]`: gone from the feed without a reload; from its page to Home |
| 005-AC62 | T5 | integration test `[005-AC62]`: a deleted post is in no answer, for its author too |
| 005-AC63 | T15 | e2e test `[005-AC63]`: 500, 503 and silence: the post stays, the message |
| 005-AC64 | T5, T15 | integration test `[005-AC64]`: `not_found` for a change, 204 for a second delete; e2e test: two tabs |
| 005-AC65 | T5 | integration test `[005-AC65]`: 403 for a foreign post, 404 for a deleted foreign one, the row is unchanged |
| 005-AC66 | T2, T3, T4, T5 | integration test `[005-AC66]`: each of the six requests without a session: 401, nothing saved |
| 005-AC67 | T4 | integration test `[005-AC67]`: the exact list of fields, the links end after 900 seconds |
| 005-AC68 | T7, T8, T16 | unit test `[005-AC68]`: every text of the spec word for word, the time in both languages; e2e test: the feed in Russian, the caption unchanged |
| 005-AC69 | T16 | e2e test `[005-AC69]`: 360 to 1920 px, both languages: the feed, the page of a post, every step and every question |
| 005-AC70 | T10, T14, T15, T16 | e2e test `[005-AC70]`: a post is created, edited and deleted by keyboard only; Tab stays inside; the focus afterwards |
| 005-AC71 | T13 | e2e test `[005-AC71]`: after a lost answer photos and caption are locked, «Try again» and closing work |
| 005-AC72 | T13, T15 | e2e tests `[005-AC72]`: share, save, delete: the message after 5 seconds, one request after waking up |
| 005-AC73 | T13, T15 | e2e tests `[005-AC73]`: the error at the 90th second, no request when the server wakes later |
| 005-AC74 | T9 | e2e test `[005-AC74]`: the posts stay, the message under them, the error after 90 seconds |
| 005-AC75 | T8 | e2e test `[005-AC75]`: a placeholder while waiting, the text about the photo only after 90 seconds |
| 005-AC76 | T5, T15 | integration test `[005-AC76]`: 2201 characters are refused, 2200 are saved; e2e test: the message, no request |
| 005-AC77 | T7, T15 | e2e tests `[005-AC77]`: internet lost before and during saving and deleting; nothing is sent by itself, the second click works |
| 005-AC78 | T13 | e2e test `[005-AC78]`: «Cancel» while waiting and between photos: no post, everything kept; no button while the post is created |
| 005-AC79 | T11, T12 | e2e test `[005-AC79]`: a photo with a turned mark is upright in the frame and in the post |
| 005-AC80 | T12 | e2e test `[005-AC80]`: from another section: Home, the new post first, no reload |
| 005-AC81 | T8 | e2e test `[005-AC81]`: button, arrow keys, a swipe |
| 005-AC82 | T5 | integration test `[005-AC82]`: the date and the place in the feed are the same after a change |
| 005-AC83 | T5 | integration test `[005-AC83]`: the row, caption, order and files are there, `deletedAt` is set; cleaning leaves them |
| 005-AC84 | T14 | e2e test `[005-AC84]`: «Back» while sending: the window stays, the post is created |
| 005-AC85 | T15 | e2e test `[005-AC85]`: «Discard» and «Cancel» while waiting: no request after waking up |
| 005-AC86 | T13 | e2e test `[005-AC86]`: «Cancel» during the repeat: the window is locked as before, the created post is not lost |
| 005-AC87 | T6, T13 | integration test `[005-AC87]`: `photos_missing` after cleaning; e2e test: the photos are sent again and there is one post |
| 005-AC88 | T11 | e2e test `[005-AC88]`: 1:1 is chosen after the first photos |
| 005-AC89 | T1, T11, T12 | integration test `[005-AC89]`: the first frame of an animated PNG and WebP; e2e test: the published photo is the first frame |
| 005-AC90 | T3, T5, T12 | integration tests `[005-AC90]`: create and edit: edges are trimmed, line breaks inside stay; e2e test: lines on the screen |

## Risks
- **Time.** 16 tasks and two days, one of them shared with 003. After T9 the feed can be shown, after T12 posts can be published. T13–T15 are needed for a finished feature but can be tested apart. If time runs out, the user decides what waits.
- **003 is not in `main` yet.** This branch was made from `27241ef`; 003 has moved on since. Bring `main` in before T1.
- **004 is made at the same time.** Both may change `schema.prisma`, `proxy.ts`, the dictionaries, `app.ts` and the numbers of ADRs. Whoever merges second takes `main` first and creates the migration again.
- **Memory of the free server.** A 50-megapixel photo sent past the window takes up to 236 MB for a moment. One at a time fits into 512 MB; the published server is watched after the merge.
- **Phones.** Very large photos can be too much for an old phone. Then the window says that the photo could not be opened. The walk on a real phone also checks a finger on the order of photos and the «Back» button.
- **A photo cut off halfway** opens in browsers with an empty lower part. The window shows it like that and does not refuse it.
- **«Back» in Chrome.** The browser may skip steps that a page added without a click. The tests cannot press the real button, so it is in the walk.
- **Captions in the log** (Must NOT). Prisma can write values into the text of its errors. All values are checked before they reach it, and a test looks into the log after a failed creation.

## Log
- 2026-12-24 — created. Tried in a throwaway folder, outside the project: Next.js 16.5.3 passes a body of exactly 10 MB and answers 413 for larger ones with `proxyClientMaxBodySize` and waits 35 seconds with `proxyTimeout` (30 by default); `sharp` 0.35.6: time and memory for JPEG, progressive and turned JPEG, PNG, interlaced PNG, WebP, a cut-off file; Chromium: a turned photo, animated PNG and WebP, a 50-megapixel photo on a canvas, «Back» with a window open. 300 links are signed in about 100 ms. RTK Query 2.17 has `infiniteQuery`, and `base-api.ts` sees it as an ordinary query.
- `check.mjs analyze 005` reports only six lines, "R-093 / R-098 is not in tz/TZ.md". Both requirements are approved in `tz/changes/CR-001.md` and `CR-003.md`, which the script does not read; the approved 003 has the same lines. The spec and the TZ are not changed for the sake of the script.
- Not tried: Safari and Firefox, a real phone, the memory on Render.
- 2026-12-25 — T2–T5, files that the tasks did not name: `src/middlewares/logger.ts` no longer writes the row that PostgreSQL quotes in an error (a caption or an email was in it, a test shows it), `file.service.ts` logs only the name and the text of a storage error, `PhotoRejected` is now an `ApiError`, `test/posts.ts` has the helpers shared by the tests of posts.
- 2026-12-25 — a test process sometimes dies on this computer with the code 3221226505 (2 of the 6 full runs of this day), each time in another file. It is not the project: a script of 10 lines that only starts and closes an HTTP server dies with the same code on Node 24.15.0. A run that lost a file this way is repeated.
- 2026-12-25 — T7–T11, files that the tasks did not name: `i18n/index.ts` and `use-t.ts` put values into texts, `use-draft.ts`, `file-problems.tsx`, `cropped-photo.tsx` and `use-drag-order.ts` keep the parts of the window small, `photo-strip.tsx` came with T10. The tests of 001–003 in `name`, `session`, `layout` and `e2e-live` also changed because Home shows posts now; what they check is the same. `e2e-live` was not run.
- 2026-12-25 — texts that the window needs and the spec does not have: Close / Закрыть, Shape / Форма, and the shapes 1:1, 4:5, 1.91:1 / 1,91:1.
- 2026-12-25 — a click beside the window does not close it, the spec names only the cross, Escape and «Back». A finger has to hold a photo for 0.3 seconds to drag it, a quicker move scrolls the window.
- 2026-12-25 — `cut-photo.ts` has no caller before T12. It was run once by hand in Chromium: the colours of the cut file are those of the frame, also with zoom, for a turned photo and for animated ones. The lasting test is `[005-AC11]` in T12. Until T12 `[005-AC14]` checks only the steps that exist.
- 2026-12-25 — T12–T16, files that the tasks did not name: `caption-field.tsx` and `change-error.tsx` are shared by creating and editing, `window-footer.tsx`, `use-return-focus.ts` holds the return of the focus for both kinds of windows, `api-error.ts` knows the reason of a refused photo, `base-api.ts` does not start waiting for the server without internet, `store.ts` shows new data at once instead of a frame later (otherwise the focus went to a button that was about to disappear). The tests share `colours.ts`, `own-post.ts` and `post-tour.ts`.
- 2026-12-25 — choices that the spec leaves open: while a post is being sent the cross does not work, «Cancel» stands on the left so that a double click on «Share» does not cancel at once; saving an unchanged caption only closes the window; after a refusal because of too many posts there is no «Try again».
- 2026-12-25 — a change of the feed is repeated when a part of the feed was on its way: RTK Query puts the old list back with it, and a deleted post would return.
- 2026-12-25 — more than 6 browsers at once overload this computer: answers take 6 seconds and tests of 002 fail. With the usual number all 317 pass.
- 2026-12-24 — the author decided to start the code before 003 is in `main`. This replaces step 2 of "Before the code". All code of 003 up to `f838330` is already in this branch: the 11 newer commits change only its `plan.md` and `evidence.md`. When 003 is in `main`, `main` is brought into this branch, with the author's "go".
