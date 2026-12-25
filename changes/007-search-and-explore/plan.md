---
status: approved
change: "007"
spec: changes/007-search-and-explore/spec.md
created: 2026-12-25
---

# 007 — Plan

## Approach
Two reading routes on the server and two folders on the site, `features/search` and `features/explore`. No tables, no migration, no new packages. Explore is the second half of the feed (004-AC24) shown as a grid, so both use the same rule for whose posts these are.

The branch starts from `work/2026-12-25-006-likes-comments` (a3a7530), which contains 004 and Stories.

## Decisions
- D1 — Search asks the database twice, as `readFeed` does: first usernames that begin with the text, then everybody else who has it in the username or in the name. Each group is in the order of usernames, so the exact name comes first by itself. The second question is asked only when the first gave fewer than 31 rows.
- D2 — `contains` and `startsWith` of Prisma do not escape `%`, `_` and `\`, so the service does. The values are parameters, never parts of SQL.
- D3 — `GET /api/usernames` of Stories was looked at and does not fit: it finds only by the beginning of the username, gives at most 8 usernames without names and avatars, and leaves out the person who asks. Search needs any part, the name as well, and the avatar. Changing it would change mentions, so it stays as it is and search has its own route.
- D4 — At most 30 people and `more: true` when there are others. No further parts: a longer query is quicker than scrolling. The common limit of 300 requests a minute for one account is enough, `limits.ts` does not change.
- D5 — The query of a grid exists once: `readGridPart(where, after)` in `post.service.ts`, used by the grid of a profile and by Explore. `postsInGrid` is not exported. The rule «me and those I follow» moves out of `readFeed` into `byMeOrFollowed`, and Explore is everything that is not in it. Who sees what is decided only by `available`, inside these functions: when 008 adds closed accounts to it, Explore follows. The answer of the profile grid does not change. Whether search shows a closed account is said by R-011: yes, without posts. These are the terms of the other developer.
- D6 — The query lives in the address, `/search?q=…`, written with `history.replaceState`: «Back» from a profile finds it again, and typing does not fill the history. The server does not write the query of an address to its log.
- D7 — Only the answer to the current text is shown (`currentData` of RTK Query), so a late answer cannot replace a newer one. The field waits 0.3 s after the last letter.
- D8 — With an empty field the page keeps `SectionScreen`, so the tests of 001 and 003 about this section stay true.
- D9 — Explore reuses `GridPhoto`, `useFurthestSeen`, `Spinner`, `LoadState`, `LoadError`, `EmptyState`; search reuses `Avatar` and `TextField`. `FollowButton` is not needed: following stays in the profile (question 3 of the spec).

No decision here needs a new ADR.

## Contracts
| Request | Answer |
|---|---|
| `GET /api/search?text=…` | `{ people: { username, name, avatar }[], more: boolean }` |
| `GET /api/explore?after=<time>_<id>` | `{ posts: { id, author, photo, photos }[], next: string \| null }` |

`avatar` and `photo` are links for 15 minutes, `avatar` can be `null`; `author` is a username, `photos` is a number.
Refusals: `bad_request` (empty or longer than 64), `login_required`, `too_many_requests`.

## Tasks
- [x] T1 — Server: search · AC: 007-AC1, 007-AC2, 007-AC3, 007-AC13, 007-AC14 · files: backend/src/services/search.service.ts, backend/src/controllers/search.controller.ts, backend/src/routes/search.routes.ts, backend/src/validation/search.schema.ts, backend/src/app.ts, backend/test/search.test.ts
- [x] T2 — Server: Explore · AC: 007-AC8, 007-AC9, 007-AC10, 007-AC13, 007-AC14 · files: backend/src/controllers/explore.controller.ts, backend/src/routes/explore.routes.ts, backend/src/services/post.service.ts, backend/src/app.ts, backend/test/explore.test.ts
- [x] T3 — Site: the search page · AC: 007-AC1, 007-AC2, 007-AC4, 007-AC5, 007-AC6, 007-AC7 · files: web/src/features/search/api.ts, web/src/features/search/components/search-screen.tsx, web/src/features/search/components/found-people.tsx, web/src/app/(main)/search/page.tsx, web/src/shared/lib/i18n/en.ts, web/src/shared/lib/i18n/ru.ts, web/e2e/discovery.ts, web/e2e/search.spec.ts
- [x] T4 — Site: the Explore page · AC: 007-AC8, 007-AC9, 007-AC10, 007-AC11, 007-AC12 · files: web/src/features/explore/api.ts, web/src/features/explore/components/explore-screen.tsx, web/src/app/(main)/explore/page.tsx, web/e2e/discovery.ts, web/e2e/explore.spec.ts, web/e2e/section.spec.ts, web/e2e/waking-section.spec.ts, web/e2e/name.spec.ts, web/e2e/offline.spec.ts
- [x] T5 — Both languages and themes, widths, keyboard · AC: 007-AC15 · files: web/e2e/search-look.spec.ts

Tests are written first and seen to fail. After T5: all checks, screenshots, `evidence.md`, the delta to `specs/`, the text of the pull request.

## Coverage matrix
| AC | Task | Proven by |
|---|---|---|
| 007-AC1 | T1, T3 | tests `[007-AC1] any part of the username or the name finds a person` (server and site), also in Russian letters |
| 007-AC2 | T1, T3 | tests `[007-AC2] the beginning first, at most 30, then a request to be more exact` (server and site) |
| 007-AC3 | T1 | test `[007-AC3] special characters are only themselves` (server) |
| 007-AC4 | T3 | test `[007-AC4] a late answer does not replace a newer one` (site) |
| 007-AC5 | T3 | test `[007-AC5] a person opens, «Back» returns the list` (site) |
| 007-AC6 | T3 | test `[007-AC6] an empty field and nobody found` (site) |
| 007-AC7 | T3 | test `[007-AC7] an error keeps the text, «Try again» helps` (site) |
| 007-AC8 | T2, T4 | tests `[007-AC8] posts of people I do not follow, the newest first` (server and site) |
| 007-AC9 | T2, T4 | tests `[007-AC9] following and unfollowing change Explore` (server and site) |
| 007-AC10 | T2, T4 | tests `[007-AC10] parts neither repeat nor miss a post` (server and site) |
| 007-AC11 | T4 | test `[007-AC11] a photo opens its post` (site) |
| 007-AC12 | T4 | test `[007-AC12] no posts, and an error under the photos` (site) |
| 007-AC13 | T1, T2 | tests `[007-AC13] a guest is refused` (server) |
| 007-AC14 | T1, T2 | tests `[007-AC14] nothing private in the answers` (server) |
| 007-AC15 | T5 | test `[007-AC15] languages, themes, widths and the keyboard` (site), screenshots |

## Risks
- `/explore` stops being an empty section, so `section.spec.ts` and `waking-section.spec.ts` have to give it an empty answer. What they check must stay the same.
- `sweep.spec.ts` needs the same, but it is being changed in the branch T20 of the other developer. Until that is merged it stays untouched here and is expected to fail at `/explore`.
- Capital and small Russian letters are equal in the local database (checked). In Neon it depends on the locale of the database: to be checked after publishing.
- Search by any part reads the whole table of accounts. Enough for this site; an index `pg_trgm` can be added later.
- 019 and the chats change `app.ts`, `en.ts` and `ru.ts` too. Our lines stay in one block.
- PR 10 (006) is not merged yet: if its review changes something, this branch takes it over.

## Log
- 2026-12-25 — created as a draft before the approval of the spec.
- 2026-12-25 18:34 UTC — approved by Habiba on the decision card, together with the spec. Code starts after the other developer agrees to the changes in shared files.
- 2026-12-25 18:38 UTC — the other developer agreed, with terms: D3 and D5 are rewritten, `sweep.spec.ts` waits for T20. No criterion changed.
