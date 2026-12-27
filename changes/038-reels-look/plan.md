---
status: approved
change: "038"
spec: changes/038-reels-look/spec.md
created: 2026-12-27
---

# 038 — Plan

## Approach

First the frame of a Reel and the column of buttons, then the comments, then the menu, and last the two new rows of the menu, which need the server. The new look (T1–T3, T6) can be joined without T4 and T5: until then the menu has no «Report» and no «About this account».

## Decisions

- D1 — No new package. The panel from the bottom is the Radix Dialog with `tw-animate-css`, as `features/stories/viewer/panel.tsx` has it already; the menu is `DropdownMenu` of `shared/ui`.
- D2 — `PostActions` stays as it is for posts. What it does (like, error, numbers) moves into a hook that the row of a post and the new column of a Reel share. `RepostButton` and `SaveButton` get a `className`, nothing else.
- D3 — `Comments` gets one prop for the round field with my avatar and the emoji; the picker is the ready `emoji-picker.tsx`. Without the prop nothing changes for posts.
- D4 — One `Comments` is mounted at a time: a card beside the video from 1024 px, a panel below that. Both are one Radix Dialog and CSS decides where it stands. Whether it is modal is decided once, when it opens: Radix renders another component for that, and a change of the width would lose the typed text.
- D5 — The step in the history (`use-comments-step.ts`) and the question about the unsent text are not changed.
- D6 — While the comments are open, the list does not scroll and the arrows are off.
- D7 — «Edit», «Delete» and «Go to post» of the menu use the windows of `post-windows.tsx`; it gets a way to open them without its own menu.
- D8 — A report is a table `Report` with a unique pair of account and post. The reasons are an enum, so an unknown one is refused.
- D9 — «About this account» is an answer of its own with the username, the avatar and the month, not a field of the profile: the date does not travel where it is not shown.

## Contracts

- `PUT /api/posts/:id/report` `{ reason }` → 204, also when repeated (the first reason stays); 404 for a post that is not available, 403 for one's own; a limit per hour like that of comments.
- `GET /api/profiles/:username/about` → `{ username, avatar, joined: "2026-12" }`; 404 for an unknown one.

## Tasks

- [x] T1 — The frame of a Reel: the video, the column of buttons, the author with «Follow», the caption, the sound, the pause, the arrows · AC: 038-AC1, 038-AC2, 038-AC3, 038-AC4 · files: web/src/features/reels/components/{reel-item,reel-actions,reel-author,reel-player,reel-sound,reels-screen}.tsx, web/src/features/reactions/components/{post-actions.tsx,use-like.ts}, web/src/features/reposts/components/repost-button.tsx, web/src/features/saved/components/save-button.tsx, web/e2e/reels-frame.spec.ts · after: nothing
- [x] T2 — The comments beside the video and from the bottom · AC: 038-AC5, 038-AC6, 038-AC7, 038-AC12 · files: web/src/features/reels/components/{reel-comments,reels-screen}.tsx, web/src/features/reactions/components/{comments,comment-form}.tsx, web/e2e/reels-comments.spec.ts · after: T1
- [x] T3 — The menu at its button · AC: 038-AC8, 038-AC12 · files: web/src/features/reels/components/reel-menu.tsx, web/src/features/posts/components/post-windows.tsx, web/e2e/reels-menu.spec.ts · after: T1
- [x] T4 — «Report»: the server and the window · AC: 038-AC9, 038-AC10 · files: backend/prisma/schema.prisma, a new migration, backend/src/{routes,services,validation}/report.*, backend/test/report.test.ts, web/src/features/reports/, one row in reel-menu.tsx, web/e2e/reel-report.spec.ts · the server part after: nothing; the row after: T3
- [x] T5 — «About this account»: the server and the window · AC: 038-AC11 · files: backend/src/{routes,services}/about.*, backend/test/about.test.ts, web/src/features/profile/components/about-account.tsx, one row in reel-menu.tsx, web/e2e/reel-about.spec.ts · the server part after: nothing; the row after: T3
- [x] T6 — A walk on a phone and a computer, the evidence, the descriptions · AC: 038-AC13 · files: web/e2e/reels-look.spec.ts, changes/038-reels-look/evidence.md, specs/reels.md · after: T1–T3

T4 and T5 can go to another developer from the start: their files are their own, apart from one row in the menu and their own block of texts in `en.ts` and `ru.ts`.

## Proof

- Server: `[038-ACn]` in `report.test.ts` and `about.test.ts`.
- Browser: the files above and every ready `reel*.spec.ts`, `post-comments`, `comment-*`, `post-menu`. The whole run is the lead's.
- 012-AC20 changes with CR-025: its test follows the new look, what it checks stays.

## Risks

- 039 (sharing) and 037 (the phone) touch the same screen: 038 goes first or they wait for T1.
- The migration takes a number after the last one of the common branch at the moment of T4.
- The height of the video follows the window, so the card of the comments has the least room at 1024 px: the video gets narrower there, not cut.

## Log

- 2026-12-27 — written together with the spec, both wait for the user.
- 2026-12-27 — approved: the user in the chat, «Утверждаю 038», on CR-025, the spec with its assumptions and this plan.
- 2026-12-27 — the table is `PostReport`, for 040 has a `ProblemReport`; the migration is `20261227050000_post_reports`.
- 2026-12-27 — T1 to T6 done. The code and the tests were written together, so no test was seen red before its code. `[038-AC7]` failed in the browser and found a real mistake: the keys scrolled the Reels under the open comments; repaired in bc01bdd.
- 2026-12-27 — beyond the plan: `small` in `shared/ui/dialog.tsx`, `posts/use-copy-link.ts`; a report shares the limit of the comments, 20 in a minute, not in an hour as the contract above says.
