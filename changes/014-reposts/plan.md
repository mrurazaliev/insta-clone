---
status: approved
change: "014"
spec: changes/014-reposts/spec.md
created: 2026-12-25
---

# 014 — Plan

## Approach
One table and two states, as with a like. The feed mixes two readings by date: publications and reposts. The profile gets a second tab on its own address. No new packages.

The branch starts from the finished 012, because Reels are reposted too.

## Decisions
- D1 — `Repost` has the primary key `(postId, accountId)`: the database itself allows one. `PUT` and `DELETE` set a state, so a repeat changes nothing and the first date stays.
- D2 — In the feed a publication is one entry, so its id stays unique in the list, and `hidePost`, `showCaption` and `showReactions` of `posts/api.ts` work as they are.
- D3 — The first group of the feed is two queries, merged by date and id. Publications: mine and of those I follow, without those that somebody I follow has reposted. Reposts: `groupBy` on `postId` over reposts of those I follow, with the newest date and the number. Both continue from the same place `(date, post id)`, so the form of `after` does not change.
- D4 — The second group leaves out what the first one shows as a repost. Explore keeps its own condition.
- D5 — `available` stands inside every query, also of reposts: a deleted original disappears by itself, and 008 has one place for its rule.
- D6 — The fields of a grid and the making of its answer are taken out of `readGridPart` and used by the tab too: the order by the date of a repost needs another query, but what is read stays written once.
- D7 — The tab is the page `/{username}/reposts`, like the lists of followers, so «Back» and a link work.
- D8 — The routes stand in `reaction.routes.ts` with the counters of likes: `app.ts` and `limits.ts` do not change. The button follows the heart of 006: the last wish wins, the answer brings the number.

No decision here needs a new ADR.

## Contracts
| Request | Answer |
|---|---|
| `PUT`, `DELETE /api/posts/:id/repost` | `{ reposts, reposted }`; `forbidden` for one's own, `not_found`, `too_many_requests` |
| `GET /api/profiles/:username/reposts?after=<time>_<id>` | the same as the grid of a profile, with the username of each author |
| every answer with a post | also `reposts: number`, `reposted: boolean` |
| `GET /api/feed` | a post also has `repostedBy: { username, others } \| null` |

```prisma
model Repost {
  postId    String
  accountId String
  createdAt DateTime @default(now())
  @@id([postId, accountId])
  @@index([accountId, createdAt])
}
```

## Tasks
- [ ] T1 — Server: a repost and taking it back · AC: 014-AC1, 014-AC2, 014-AC3, 014-AC13, 014-AC14, 014-AC15 · files: backend/prisma/schema.prisma, backend/prisma/migrations, backend/src/services/repost.service.ts, backend/src/controllers/repost.controller.ts, backend/src/routes/reaction.routes.ts, backend/src/services/post.service.ts, backend/test/reposts.test.ts
- [ ] T2 — Server: reposts in the feed · AC: 014-AC5, 014-AC6, 014-AC7, 014-AC8, 014-AC12 · files: backend/src/services/post.service.ts, backend/test/feedReposts.test.ts
- [ ] T3 — Server: the tab · AC: 014-AC9, 014-AC10, 014-AC12, 014-AC14 · files: backend/src/services/repost.service.ts, backend/src/services/post.service.ts, backend/src/routes/profile.routes.ts, backend/test/reposts.test.ts
- [ ] T4 — Site: the button and the line above a publication · AC: 014-AC1, 014-AC3, 014-AC4, 014-AC5, 014-AC6, 014-AC15 · files: web/src/features/reactions, web/src/features/posts/api.ts, web/src/features/posts/components/post-card.tsx, web/src/features/reels/components, web/src/shared/lib/i18n/en.ts, web/src/shared/lib/i18n/ru.ts, web/e2e/reposts.spec.ts
- [ ] T5 — Site: the tab in a profile · AC: 014-AC9, 014-AC10, 014-AC11 · files: web/src/features/profile, web/src/app/(main)/[username]/reposts/page.tsx, web/e2e/repost-tab.spec.ts
- [ ] T6 — Languages, themes, widths, keyboard · AC: 014-AC16 · files: web/e2e/reposts-look.spec.ts

Tests are written first and seen to fail.

## Coverage matrix
| AC | Task | Proven by |
|---|---|---|
| 014-AC1 | T1, T4 | tests `[014-AC1] a repost is made and taken back, also after a reload` (server and site) |
| 014-AC2 | T1 | test `[014-AC2] many requests at once make one repost with its first date` (server) |
| 014-AC3 | T1, T4 | tests `[014-AC3] one's own publication cannot be reposted` (server and site) |
| 014-AC4 | T4 | test `[014-AC4] a repost that failed goes back and says so` (site) |
| 014-AC5 | T2, T4 | tests `[014-AC5] a repost stands by its date with the name` (server and site) |
| 014-AC6 | T2, T4 | tests `[014-AC6] many reposts are one entry` (server and site) |
| 014-AC7 | T2 | test `[014-AC7] without reposts the publication is in its usual place` (server) |
| 014-AC8 | T2 | test `[014-AC8] parts neither repeat nor miss a publication` (server) |
| 014-AC9 | T3, T5 | tests `[014-AC9] the tab shows reposts, the newest first` (server and site) |
| 014-AC10 | T3, T5 | tests `[014-AC10] parts of the tab neither repeat nor miss` (server and site) |
| 014-AC11 | T5 | test `[014-AC11] no reposts, and an error with a repeat` (site) |
| 014-AC12 | T2, T3 | tests `[014-AC12] a deleted original is gone from the feed and the tab` (server) |
| 014-AC13 | T1 | test `[014-AC13] a publication that is not available is not found` (server) |
| 014-AC14 | T1, T3 | tests `[014-AC14] a guest is refused, no ids of accounts` (server) |
| 014-AC15 | T1, T4 | tests `[014-AC15] too many reposts in a minute` (server and site) |
| 014-AC16 | T6 | test `[014-AC16] languages, themes, widths and the keyboard` (site), screenshots |

## Risks
- `readFeed` becomes harder: the tests of 004 and 005 about the feed must stay green unchanged.
- `having` with a place inside `groupBy` was not tried yet with this Prisma. If it does not work, one raw query under the rules of ADR-0003 does the same.
- The table and the feed are shared with the other developer: his agreement comes before the code.
- Reposts are the last in the order: without time left they wait, whole, and are listed as not done.

## Log
- 2026-12-25 — created as a draft before the approval of the spec.
- 2026-12-25 18:49 UTC — approved by Habiba on the decision card («Ҳа, утверждаю spec и plan»), with all 6 recommended answers. Code starts after 012 and after the other developer agrees to the changes in shared files.
