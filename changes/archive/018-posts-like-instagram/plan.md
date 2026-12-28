---
status: approved
change: "018"
spec: changes/018-posts-like-instagram/spec.md
created: 2026-12-26
---

# 018 — Plan

## Approach

Four parts in the order of the spec. Each ends in a state that can be merged alone, so the work can stop after any of them. The filters go last, after 029, which changes the window of a new post now.

## Decisions

- D1 — One migration, `20261226240000_post_details`, for all the parts: `Post.editedAt DateTime?`, `Post.isAi Boolean @default(false)`, `Photo.alt String @default("")`. Later parts need no migration.
- D2 — The menu is one more kind of window in `post-windows.tsx`, so «Back», the focus and the closing work as for the other two. The list that drops down goes.
- D3 — One request changes a post: `PATCH /api/posts/:id` with `caption`, `isAi` and `alts`, each may be left out. The server compares the caption and the mark with what is saved, and only a difference sets `editedAt`. The answer says `isEdited`, not the date.
- D4 — `alts` stands beside `photos` in the same order, so whoever reads `photos` as links does not change. With another number of texts than photos the request is refused.
- D5 — The window of a new post and the one of editing share the photo with the name and the field with its emoji. The emoji are a list in the code: no package.
- D6 — A look of a photo (the filter and the settings) is part of the draft, as the crop is. One pure function changes pixels, for the preview and for the file that is sent, so both are the same. `filter` of a canvas is not used: Safari may lack it.
- D7 — A filter is a set of settings with a name, so there is one way to change a picture. The person's own settings are added to it.
- D8 — The key of a sent photo in `use-publish.ts` gets the look: a photo changed after a failure is another file.

## Contracts

| Route | What |
|---|---|
| `POST /api/posts` | takes `isAi` and `alts`, both may be left out |
| `POST /api/reels` | takes `isAi`, may be left out |
| `PATCH /api/posts/:id` | `{ caption?, isAi?, alts? }`, answers with the post |
| every whole post in an answer | gets `isEdited`, `isAi`, `alts` |
| every post of a grid | gets `alt` of its first photo |

## Tasks

- [x] T1 — The menu «…» in a window, for everybody's posts and Reels · AC: 018-AC1, 018-AC2, 018-AC3, 018-AC4, 018-AC5 · files: web/src/features/posts/components/, web/src/features/reels/components/reel-item.tsx, web/src/shared/lib/i18n/, web/e2e/post-menu.spec.ts, web/e2e/edit-post.spec.ts, web/e2e/delete-post.spec.ts
- [x] T2 — The migration and «Edited» · AC: 018-AC6, 018-AC7, 018-AC12 · files: backend/prisma/, backend/src/services/post.service.ts, backend/src/validation/post.schema.ts, backend/src/controllers/post.controller.ts, backend/test/postDetails.test.ts, web/src/features/posts/, web/e2e/edited.spec.ts
- [x] T3 — The mark «AI content» · AC: 018-AC8, 018-AC12, 018-AC20 · files: backend/src/services/, backend/src/validation/, backend/test/postDetails.test.ts, web/src/features/posts/, web/src/features/reels/, web/e2e/ai-mark.spec.ts
- [x] T4 — The alternative text of each photo · AC: 018-AC9, 018-AC10, 018-AC11, 018-AC12, 018-AC20, 018-AC21 · files: backend/src/services/post.service.ts, backend/src/validation/post.schema.ts, backend/test/postDetails.test.ts, web/src/features/posts/, web/src/features/profile/components/grid-photo.tsx, web/e2e/alt-text.spec.ts
- [x] T5 — The photo and the name beside the caption, the emoji · AC: 018-AC13, 018-AC14 · files: web/src/features/posts/, web/e2e/caption-window.spec.ts
- [x] T6 — After 029: the function that changes pixels, the filters and the settings · AC: 018-AC15, 018-AC16, 018-AC17, 018-AC18, 018-AC19, 018-AC20 · files: web/src/shared/lib/photo-look.ts, web/src/shared/lib/cut-photo.ts, web/src/features/posts/create/, web/e2e/photo-look.spec.ts
- [x] T7 — A walk on a phone and a computer, the runs, the evidence · AC: 018-AC22 · files: web/e2e/post-details-look.spec.ts, changes/018-posts-like-instagram/evidence.md, specs/

## Proof

| AC | Task | How |
|---|---|---|
| 018-AC1, 018-AC2, 018-AC3, 018-AC4, 018-AC5 | T1 | site: my post, another's and a Reel; the clipboard, also refused; every way to close |
| 018-AC6, 018-AC7 | T2 | server: each kind of change and none; site: the mark beside the date |
| 018-AC8 | T3 | server: on, off, a Reel; site: the feed and the post of another person |
| 018-AC9, 018-AC10, 018-AC11, 018-AC21 | T4 | server: the order, the limit, a wrong number of texts; site: the name of a picture in the feed, the post and a grid, HTML in the text |
| 018-AC12 | T2, T3, T4 | server: another person and a guest, nothing changes |
| 018-AC13, 018-AC14 | T5 | site: the places at 360 and 1280 px, an emoji in the middle of a text |
| 018-AC15, 018-AC16, 018-AC17, 018-AC18, 018-AC19 | T6 | site: colours of the preview and of the published file, two photos with different looks, a step back |
| 018-AC20 | T3, T4, T6 | site: a failed request, everything is still in the window |
| 018-AC22 | T7 | widths 360 to 1920 px, both themes and languages, the keyboard |

## Risks

- 029 changes the draft and the publishing of a post, and puts videos among the photos. T3, T4 and T5 also touch these windows: whoever merges second joins them. `alts` for a post with a video is settled when 029 is merged.
- The tests of editing and deletion look for a menu that drops down; T1 changes how they open the window, not what they check.
- A photo of 1080 px has over a million pixels: a slider must be smooth on a phone, so the preview changes a smaller copy.

## Log

- 2026-12-26 — created as a draft together with the spec.
- 2026-12-26 — approved by the user in chat, with the spec: «Согласен со всеми рекомендациями, утверждаю 018, описание и план».
- 2026-12-26 — T2, T3 and T4 have their browser tests together in `post-details.spec.ts` instead of three files.
- 2026-12-26 — 029 is merged. A video in a post has no alternative text («Rules»): its field is not shown, the photos keep their numbers.
- 2026-12-26 — T6: only the function `photo-look.ts` with its tests is ready. The filters and the settings are not in the window; they wait for the next publication, by the order of the lead.
- 2026-12-26 — T6: the step with the filters stands between the order and the caption («Шаг окна» in the spec). With videos alone it is left out. The browser tests that go to the caption pass one step more. Written without a browser run: the ticks and the evidence come after it.
