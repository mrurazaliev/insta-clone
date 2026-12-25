---
status: approved
change: "019"
spec: changes/019-recommendations/spec.md
created: 2026-12-25
---

# 019 — Plan

## Decisions
- D1 — `GET /api/recommendations` answers `{ people: [{ username, name, avatar }] }`. The database sorts by the number of followers, then by the date of the account. Nothing is stored, no migration.
- D2 — Whether I follow anybody is asked from my own profile (`GET /api/profiles`, it has `following`), so the new answer stays as AC7 wants it.
- D3 — The list is asked for once per opening of Home: it is not repeated when the internet returns and not kept after leaving, so nobody disappears after «Follow». The answer of `follow` marks the person in the list.
- D4 — One block, placed by CSS as the rest of the layout. In the document it stands before the feed: the feed has no end, so with the keyboard the block after it could not be reached.
- D5 — While the server wakes up only the feed says so; the block shows `Skeleton`.

## Tasks
- [x] T1 — Server: the request and its test · AC: 019-AC1, 019-AC2, 019-AC7 · files: backend/src/routes/recommendation.routes.ts, backend/src/controllers/recommendation.controller.ts, backend/src/services/recommendation.service.ts, backend/src/app.ts, backend/test/recommendations.test.ts
- [x] T2 — Site: the block on Home · AC: 019-AC1, 019-AC3, 019-AC4, 019-AC5, 019-AC6, 019-AC8 · files: web/src/features/profile/api.ts, web/src/features/profile/components/recommendations.tsx, web/src/features/profile/components/follow-button.tsx, web/src/features/profile/components/avatar.tsx, web/src/app/(main)/page.tsx, web/src/shared/lib/i18n/en.ts, web/src/shared/lib/i18n/ru.ts, web/e2e/recommendations.spec.ts

## Coverage matrix
| AC | Task | Proven by |
|---|---|---|
| 019-AC1 | T1, T2 | tests `[019-AC1] …` (server and site) |
| 019-AC2 | T1 | test `[019-AC2] …` (server) |
| 019-AC3 | T2 | test `[019-AC3] …` (site) |
| 019-AC4 | T2 | test `[019-AC4] …` (site) |
| 019-AC5 | T2 | test `[019-AC5] …` (site) |
| 019-AC6 | T2 | tests `[019-AC6] …` (site) |
| 019-AC7 | T1 | tests `[019-AC7] …` (server) |
| 019-AC8 | T2 | tests `[019-AC8] …` (site), screenshots |

## Risks
- Followers of every account are counted for each opening of Home. Enough for this site; with very many accounts a stored number is needed.
- Closed accounts (008) have to decide whether they are recommended.

## Log
- 2026-12-25 — created. Habiba's message of 17:25 UTC gives the files, the limits and the order «tests, then code»; the plan itself was not approved separately, so it stays a draft.
