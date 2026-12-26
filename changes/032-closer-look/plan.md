---
status: approved
change: "032"
spec: changes/032-closer-look/spec.md
created: 2026-12-26
---

# 032 — Plan

## Approach

Seven small tasks, each a commit that can be merged alone. First the ones that touch only the look and the feed, then search. What stands on the reposts (014), the button and the tabs, comes after their merge.

## Decisions

- D1 — The menu opens by CSS alone: `:hover`, `:has(:focus-visible)` and an open list inside. The page keeps a place of 72 px, the menu lies above it. `data-labels` and the special case of «Messages» go.
- D2 — A part of the feed is made of two queues. The place in the feed remembers where each queue stopped and how many of the followed were shown since the last stranger. So the order goes on across parts, whatever their size.
- D3 — The queue of the followed is read by one function. The reposts bring their own version of it, and the mixing does not change.
- D4 — Search of posts is a route of its own and answers with parts of a grid, as Explore does. People and posts load apart, so one may fail alone.
- D5 — `SavedPost` has a key of the account and the post, as `PostLike` has. Its list is ordered by the date of saving and goes through `available(viewerId)`; a row stays when its post is closed.
- D6 — The answer with a post gets `saved`. The site changes it as it changes a like: at once, and back after an error.
- D7 — `/explore` leads to `/search`, so old links work.

## Contracts

| Route | What |
|---|---|
| `GET /api/feed?after=` | as now, mixed; the text of `after` changes |
| `GET /api/search/posts?text=&after=` | a part of a grid with the authors |
| `PUT`, `DELETE /api/posts/:id/save` | `{ saved }`; again changes nothing |
| `GET /api/saved?after=` | a part of my own grid with the authors |
| every post in an answer | gets `saved` |

## Tasks

- [x] T1 — The menu of icons that opens above the page · AC: 032-AC1, 032-AC2, 032-AC3, 032-AC4 · files: web/src/shared/layout/, web/e2e/menu.spec.ts
- [x] T2 — The width of the feed, and the recommendations that scroll away · AC: 032-AC7, 032-AC8 · files: web/src/app/(main)/page.tsx, web/src/features/posts/components/feed.tsx, web/src/features/stories/tray/tray.tsx, web/e2e/home-look.spec.ts
- [x] T3 — Posts of strangers between those of the followed · AC: 032-AC5, 032-AC6, 032-AC21 · files: backend/src/services/post.service.ts, backend/src/validation/post.schema.ts, backend/test/mixedFeed.test.ts
- [x] T4 — Search finds posts and Reels; Explore under the empty field · AC: 032-AC9, 032-AC10, 032-AC11, 032-AC12, 032-AC13, 032-AC21 · files: backend/src/services/search.service.ts, backend/src/controllers/search.controller.ts, backend/src/routes/search.routes.ts, backend/test/searchPosts.test.ts, web/src/features/search/, web/src/features/explore/, web/src/app/(main)/explore/page.tsx, web/src/shared/layout/sections.ts, web/e2e/search-posts.spec.ts
- [x] T5 — After the reposts: saving, the button and the tab · AC: 032-AC14, 032-AC15, 032-AC16, 032-AC17, 032-AC18, 032-AC21 · files: backend/prisma/, backend/src/services/save.service.ts, backend/src/routes/, backend/test/saved.test.ts, web/src/features/saved/, web/src/features/reactions/components/post-actions.tsx, web/src/features/reposts/components/profile-tabs.tsx, web/e2e/saved.spec.ts
- [x] T6 — After the reposts: the tabs and the first steps of a profile · AC: 032-AC19, 032-AC20 · files: web/src/features/profile/components/, web/e2e/first-steps.spec.ts
- [x] T7 — A walk on a phone and a computer, the runs, the evidence · AC: 032-AC22 · files: web/e2e/closer-look.spec.ts, changes/032-closer-look/evidence.md, specs/

## Proof

| AC | Task | How |
|---|---|---|
| 032-AC1, 032-AC2, 032-AC3, 032-AC4 | T1 | site: the width of the menu and the place of the page before and after the mouse and Tab |
| 032-AC5, 032-AC6 | T3 | server: the order with many, few and no followed, parts while new posts appear |
| 032-AC7, 032-AC8 | T2 | site: the width, no scroll sideways, the recommendations leave the screen |
| 032-AC9, 032-AC10, 032-AC11, 032-AC12, 032-AC13 | T4 | server: words, signs, parts; site: the grid, the errors, «Back» |
| 032-AC14, 032-AC15, 032-AC16, 032-AC17, 032-AC18 | T5 | server: the owner, a stranger, a guest, a closed and a deleted post; site: the button and the tab |
| 032-AC19, 032-AC20 | T6 | site: the names of the tabs, each step and its button |
| 032-AC21 | T3, T4, T5 | the new addresses join `strangers.test.ts` |
| 032-AC22 | T7 | widths 360 to 1920 px, both themes and languages, the keyboard |

## Risks

- The reposts change `readFeed` too: whoever merges second joins them (D3).
- 004-AC24 says that strangers come after all the followed; its test changes with the new R-068, not before.
- About 25 browser tests open `/explore` as a quiet page. They get another section in T4.
- Notifications (017) change `app-shell.tsx`: T1 goes first and is given to Habiba early.

## Log

- 2026-12-26 — created as a draft together with the spec.
- 2026-12-26 — approved by the user in chat, with the spec and CR-017: «Согласен со всеми рекомендациями, утверждаю 032».
- 2026-12-26 — the reposts are already merged. The order from the lead: T1, T2, T4, T3, then T5 and T6. T1 also touches `create-button.tsx` and `unread-count.tsx`, which know the width of the menu.
- 2026-12-26 — T3: the tests of the order stand in `feed.test.ts` and `feedReposts.test.ts`, where the old order was tested, so there is no `mixedFeed.test.ts`. The mixing is a function of its own, `backend/src/lib/takeInTurn.ts`.
- 2026-12-26 — T4: the grids of the profile, the reposts, Explore and the search repeated one code. It is now `photo-grid.tsx`, and the saved posts use it too.
- 2026-12-26 — T6: under the first steps the profile keeps its old text and «Find people» (001-AC18).
- 2026-12-26 — T7: the runs are in `evidence.md`. The test of the waiting [003-AC14] moved the clock too early and was repaired. The whole browser suite is left to the lead, on the joined branch.
