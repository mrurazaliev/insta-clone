---
status: approved
change: "017"
spec: changes/017-notifications/spec.md
created: 2026-12-26
---

# 017 — Plan

## Approach
Notifications are not stored. They are read from what is already in the database: likes, comments, reposts, follows. What was taken back is gone by itself (R-094), and no service that saves these things changes. Only one date per person is saved: up to where the list was seen.

The branch starts from the finished 014, because reposts are among the notifications, and has 015 merged in.

## Decisions
- D1 — One SQL fragment, `eventsOf(accountId)`, joins the sources with `UNION ALL`: `kind`, `key`, `actorId`, `createdAt`, `postId`, `storyId`, `text`. The list and the number both read it, so they cannot disagree.
- D2 — `Follow` has no date, but its id is a UUID v7, which begins with the time. The date is taken from it. No change of the table.
- D3 — `NotificationSeen(accountId, seenTo)`: «new» is `createdAt > seenTo`. The site sends the date of the newest row it has shown, and the server only moves it forward, never past now.
- D4 — The number goes into the answer of `GET /api/chats/news` as `notifications`, as ADR-0016 foresees: no second question every 3 seconds. The count stops at 100.
- D5 — An answer to my comment under my own post is only an «answer»: the branch of comments leaves out those whose parent is mine.
- D6 — A place in the list is `<time>_<key>`; `key` is a hash of the kind and the ids of the row, so no id of an account is shown, so equal dates neither repeat nor miss.
- D7 — A row about a deleted publication or a Story that is over has `available: false` and no photo. My own Stories are always open to me while active, so the question of CR-007 about watched ones does not arise.
- D8 — While the section is open and visible, a number above zero reads the first part again and marks it as seen.
- D9 — The panel is a route of the slot `@window`, like the window of a post (023): the menu does not change, and the panel is a step in the history.

No decision here needs a new ADR: D4 is a consequence of ADR-0016.

## Contracts
| Request | Answer |
|---|---|
| `GET /api/notifications?after=<time>_<key>` | `{ notifications, next, seenTo }` |
| `PUT /api/notifications/seen` with `{ to }` | 204; a repeat or an older date changes nothing |
| `GET /api/chats/news` | also `notifications: number` |

A notification: `key`, `kind` (`postLike`, `postComment`, `answer`, `commentLike`, `repost`, `storyLike`, `storyComment`, `follow`), `username`, `avatar`, `createdAt`, `text`, `postId`, `photo`, `available`.

```prisma
model NotificationSeen {
  accountId String   @id
  account   Account  @relation(fields: [accountId], references: [id], onDelete: Cascade)
  seenTo    DateTime
}
```

Migration `20261226180000_notifications`, after that of 015.

## Shared files, for the other developer
- `schema.prisma`: one model and one line in `Account`. `app.ts`: one line with the router.
- `chatNews.service.ts` and the type `News` in `features/chats/api.ts`: one more number.
- `app-shell.tsx` and `(main)/layout.tsx`: the number at «Notifications», in the top bar of a phone too.
- `en.ts`, `ru.ts`: one block of our own.

## Tasks
- [x] T1 — Server: the list · AC: 017-AC1, 017-AC2, 017-AC3, 017-AC4, 017-AC11, 017-AC12 · files: backend/src/services/notification.service.ts, backend/src/controllers/notification.controller.ts, backend/src/routes/notification.routes.ts, backend/src/app.ts, backend/test/notifications.test.ts
- [x] T2 — Server: seen and the number · AC: 017-AC3, 017-AC6, 017-AC7, 017-AC12 · files: backend/prisma/schema.prisma, backend/prisma/migrations, backend/src/services/notification.service.ts, backend/src/services/chatNews.service.ts, backend/test/notificationsSeen.test.ts
- [x] T3 — Site: the list and where a row leads · AC: 017-AC1, 017-AC4, 017-AC5, 017-AC10, 017-AC11 · files: web/src/features/notifications, web/src/app/(main)/notifications/page.tsx, web/src/shared/lib/i18n/en.ts, web/src/shared/lib/i18n/ru.ts, web/e2e/notifications.spec.ts
- [x] T4 — Site: the number, new ones by themselves · AC: 017-AC6, 017-AC7, 017-AC8, 017-AC9 · files: web/src/features/notifications, web/src/features/chats/api.ts, web/src/shared/layout/app-shell.tsx, web/src/app/(main)/layout.tsx, web/e2e/notifications-new.spec.ts
- [x] T5 — Languages, themes, widths, keyboard · AC: 017-AC13 · files: web/e2e/notifications-look.spec.ts
- [x] T6 — Site: the panel · AC: 017-AC14 · files: web/src/features/notifications, web/src/app/(main)/@window/(.)notifications/page.tsx, web/src/app/(main)/notifications/page.tsx, web/src/shared/lib/use-go-back-once.ts, web/src/features/posts/components/post-window.tsx, web/e2e/notifications-panel.spec.ts

Tests are written first and seen to fail.

## Coverage matrix
| AC | Task | Proven by |
|---|---|---|
| 017-AC1 | T1, T3 | tests `[017-AC1] every kind of action is a row` (server and site) |
| 017-AC2 | T1 | test `[017-AC2] nothing about my own actions` (server) |
| 017-AC3 | T1, T2 | tests `[017-AC3] what was taken back is gone from the list and the number` (server) |
| 017-AC4 | T1, T3 | tests `[017-AC4] parts neither repeat nor miss, also with equal dates` (server and site) |
| 017-AC5 | T3 | test `[017-AC5] nothing yet, and an error with a repeat` (site) |
| 017-AC6 | T2, T4 | tests `[017-AC6] the number appears without a reload` (server and site) |
| 017-AC7 | T2, T4 | tests `[017-AC7] opening the section takes the number away` (server and site) |
| 017-AC8 | T4 | test `[017-AC8] a new row comes by itself` (site) |
| 017-AC9 | T4 | test `[017-AC9] a list that failed is not seen` (site) |
| 017-AC10 | T3 | test `[017-AC10] a row opens what it is about` (site) |
| 017-AC11 | T1, T3 | tests `[017-AC11] a deleted publication is unavailable` (server and site) |
| 017-AC12 | T1, T2 | tests `[017-AC12] a guest is refused, no ids of accounts` (server) |
| 017-AC13 | T5 | test `[017-AC13] languages, themes, widths and the keyboard` (site), screenshots |
| 017-AC14 | T6 | tests `[017-AC14]` from the menu, the ways to close, a row and «Back» (site) |

## Risks
- The number is counted every 3 seconds for each visible tab. Every source is read by an index that begins with my publications, and the count stops at 100. If it becomes slow, the number can be asked less often without a change on the site.
- Other tests open «Notifications» as a plain empty section (`changes/012-reels/evidence.md`): they need an empty answer there.
