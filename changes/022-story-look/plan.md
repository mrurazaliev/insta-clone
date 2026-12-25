---
status: approved
change: "022"
spec: changes/022-story-look/spec.md
created: 2026-12-26
---

# 022 — Plan

## Approach

The server adds a temporary link to an avatar wherever Stories name a person. The site shows it with the shared `Avatar`. The viewer keeps its logic; only its layout changes: the frame takes the height, the header and the footer lie on it. On Home the row moves into the column of the feed.

## Decisions

- D1 — `StoryFrame` stays 9:16 and never crops, so stickers and the window of a new Story are not touched (010, D8). The strips around it on a tall phone have the colour of the Story.
- D2 — White text and icons on dark gradients at the upper and lower edge, the same in both themes. The gradient is dark enough for 4.5 : 1 on a white photo.
- D3 — The header and the footer let presses through to the frame, only their buttons catch them. So a press beside a button still turns over.
- D4 — `Avatar` gets an optional `letter`. Without it everything looks as before.
- D5 — The footer is one block at the lower edge of the frame: the reply field of 009 becomes one more row in it.
- D6 — One helper makes the link, `avatarLink`, moved from `profile.service.ts` to `file.service.ts`. Services that make it themselves are not rewritten.

## Contracts

- `GET /api/tray`: `authors` becomes `{ username, avatar }[]`; `ownAvatar` is added.
- `GET /api/stories`: `authorAvatar` is added.
- `GET /api/stories/:id/comments` and a new comment: `authorAvatar` is added, as in comments of posts.
- `GET /api/stories/:id/viewers`: each viewer gets `avatar`.
- Every avatar is a link for 15 minutes or `null`. No change of tables, no new packages.

## Files

Backend: `services/{file,profile,story,storyComment,storyView}.service.ts`, tests `tray`, `readStories`, `storyComments`, `storyViews`.
Site: `shared/ui/avatar.tsx`, `app/(main)/page.tsx`, `features/stories/api.ts`, `tray/{tray,circle}.tsx`, `viewer/{viewer,bars,story-media,story-options,like-button,comments,viewers-list,viewer-state}.tsx/ts`; helpers of the browser tests that answer for the server (`e2e/stories.ts`, `panels.ts`, `videos.ts`, `story-tour.ts`), new `e2e/story-look.spec.ts`.

## Tasks

- [x] T1 — The server gives links to avatars in the row, the Stories, the comments and the viewers · AC: 022-AC7 · files: backend services and tests above
- [x] T2 — Avatars or letters in the row, the viewer, the comments and the list of viewers · AC: 022-AC5, 022-AC6 · files: shared/ui/avatar.tsx, features/stories/api.ts, tray/, viewer/, e2e helpers, e2e/story-look.spec.ts
- [x] T3 — The row stands above the feed · AC: 022-AC8 · files: app/(main)/page.tsx, tray/tray.tsx, e2e/story-look.spec.ts
- [x] T4 — The frame in full height, everything over it, readable on any photo · AC: 022-AC1, 022-AC2, 022-AC3, 022-AC4, 022-AC9 · files: viewer/, e2e/story-look.spec.ts

## Coverage matrix

| AC | Task | Proven by |
|---|---|---|
| 022-AC7 | T1 | tests `[022-AC7]` of the server: a link with a signature, `null`, no key field |
| 022-AC5, 022-AC6 | T2 | `e2e/story-look.spec.ts` |
| 022-AC8 | T3 | positions of the row and the feed at 360–1920 px |
| 022-AC1, 022-AC2, 022-AC4 | T4 | positions and presses at phone, tablet and wide sizes |
| 022-AC3 | T4 | contrast measured on a white and a black photo |
| 022-AC9 | T4 | the existing sweep of 010 in both themes and languages, screenshots by eye |

After T4: the whole browser run, screenshots for the user.

## Risks

- Tests of 010 measure the frame and answer for the server in the old shape. The shape of the answers in their helpers changes, what they check does not.
- 009 T14 will change the same `viewer.tsx`; it should start from this branch.

## Log

- 2026-12-26 — created.
- 2026-12-26 — T1: tests of 010 on the server (tray, readStories, storyComments, storyViews) know the new shape of the answers; what they check is the same. Three files broke off with the Windows crash 0xC0000409 and passed when run alone (60 tests). `files.test.ts` needs the keys of the storage and was not run here.
- 2026-12-26 — T2: two tests of 010 in `e2e/story-likes.spec.ts` expect the first letter before a name in the list of viewers. The letter is hidden from screen readers.
- 2026-12-26 — whole browser run before the join with 33866a4: 622 passed, 10 failed. Two were the letter above and pass now. Eight are not in the files of 022: seven are corrected in 33866a4 by the word of the lead, `[002-AC8] /register` met the loading screen, which has the same name. They are run again after the join.
