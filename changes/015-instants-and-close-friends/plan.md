---
status: approved
change: "015"
spec: changes/015-instants-and-close-friends/spec.md
created: 2026-12-26
---

# 015 — Plan

## Approach
Three small tables and one page of its own. A photo goes the way of a photo in a chat: first the file, then one request that sends it (ADR-0013). Opening is a single change in the database, so only one request can win.

The branch starts from 014. It does not need 017.

## Decisions
- D1 — `CloseFriend(ownerId, friendId)` has a foreign key to the follow itself, `(followerId, followedId)`, with `ON DELETE CASCADE`. Unfollowing empties the list without a change in the service of follows.
- D2 — Recipients are written as rows when an Instant is sent, inside one transaction under the lock of the author. Later changes of the list or of follows do not touch them.
- D3 — `POST /api/instants/:id/open` with a `requestId` marks the row with `UPDATE … WHERE openedAt IS NULL` and gives the link. The same `requestId` gets a link again for one minute, for a lost answer. Every other case is `not_found`.
- D4 — What exists for a recipient is decided by one condition, `waitingFor(accountId)`: mine, not opened, younger than 24 hours.
- D5 — The photo is prepared by `recreateWholePhoto` and saved with the same steps as a photo in a chat; `deleteUnused` deletes what was not sent. An hourly cleaning deletes the files of Instants older than 24 hours and 15 minutes, when no link works any more.
- D6 — The list of close friends is the page `/{username}/close-friends`; for somebody else's name it is «not found». The button stands in `profile-view.tsx`, `profile-header.tsx` is not touched.
- D7 — The circles stand in a component of `features/instants`, one line above `ChatList`.
- D8 — The camera is a second file field with `capture`, shown on devices with a coarse pointer. No permission is asked by the site.

No decision here needs a new ADR.

## Contracts
| Request | Answer |
|---|---|
| `GET /api/close-friends?after=<id>` | `{ people: [{ username, name, avatar, close }], next }`, only my followers |
| `PUT`, `DELETE /api/close-friends/:username` | 204; `not_found` for one who does not follow me |
| `POST /api/instant-photos` | `{ id }` |
| `POST /api/instants` with `{ requestId, photo, to: 'close' \| 'mutual' }` | 201 or 200; `no_recipients`, `photos_missing`, `too_many_requests` |
| `GET /api/instants` | `{ authors: [{ username, avatar, instants: [id] }] }`, from old to new |
| `POST /api/instants/:id/open` with `{ requestId }` | `{ link, createdAt }`; `not_found` |

```prisma
model CloseFriend {
  ownerId  String
  friendId String
  follow   Follow @relation(fields: [friendId, ownerId], references: [followerId, followedId], onDelete: Cascade)
  @@id([ownerId, friendId])
}

model Instant {
  id         String   @id @default(uuid(7))
  authorId   String
  requestId  String?
  fileKey    String
  ready      Boolean  @default(false)
  createdAt  DateTime @default(now())
  sentAt     DateTime?
  recipients InstantRecipient[]
  @@unique([authorId, requestId])
  @@index([authorId, createdAt])
  @@index([createdAt])
}

model InstantRecipient {
  instantId   String
  accountId   String
  openedAt    DateTime?
  openRequest String?
  @@id([instantId, accountId])
  @@index([accountId, openedAt])
}
```

Migration later than the one of 017.

## Shared files, for the other developer
- `schema.prisma`: three models and lines in `Account` and `Follow`. `app.ts`: three lines with routers. `server.ts`: one line of cleaning.
- `chats-screen.tsx`: the button «New Instant» and one line above the list.
- `en.ts`, `ru.ts`: one block of our own.

## Tasks
- [x] T1 — Server: close friends · AC: 015-AC1, 015-AC2, 015-AC3, 015-AC14 · files: backend/prisma/schema.prisma, backend/prisma/migrations, backend/src/services/closeFriend.service.ts, backend/src/controllers/closeFriend.controller.ts, backend/src/routes/closeFriend.routes.ts, backend/src/app.ts, backend/test/closeFriends.test.ts
- [x] T2 — Server: sending · AC: 015-AC6, 015-AC7, 015-AC8, 015-AC15 · files: backend/src/services/instant.service.ts, backend/src/controllers/instant.controller.ts, backend/src/routes/instant.routes.ts, backend/src/validation/instant.schema.ts, backend/src/app.ts, backend/test/sendInstant.test.ts
- [x] T3 — Server: the list, opening once, cleaning · AC: 015-AC9, 015-AC11, 015-AC12, 015-AC13, 015-AC14 · files: backend/src/services/instant.service.ts, backend/src/server.ts, backend/test/openInstant.test.ts
- [x] T4 — Site: close friends · AC: 015-AC1, 015-AC4 · files: web/src/features/instants, web/src/app/(main)/[username]/close-friends/page.tsx, web/src/features/profile/components/profile-view.tsx, web/src/shared/lib/i18n/en.ts, web/src/shared/lib/i18n/ru.ts, web/e2e/close-friends.spec.ts
- [x] T5 — Site: sending · AC: 015-AC5, 015-AC7, 015-AC8, 015-AC15 · files: web/src/features/instants, web/src/features/chats/list/chats-screen.tsx, web/e2e/instant-send.spec.ts
- [x] T6 — Site: opening · AC: 015-AC9, 015-AC10, 015-AC11 · files: web/src/features/instants, web/e2e/instant-open.spec.ts
- [x] T7 — Languages, themes, widths, keyboard · AC: 015-AC16 · files: web/e2e/instants-look.spec.ts

Tests are written first and seen to fail.

## Coverage matrix
| AC | Task | Proven by |
|---|---|---|
| 015-AC1 | T1, T4 | tests `[015-AC1] a follower is added and taken out` (server and site) |
| 015-AC2 | T1 | test `[015-AC2] only followers, and unfollowing takes out` (server) |
| 015-AC3 | T1 | test `[015-AC3] nobody learns of the list` (server) |
| 015-AC4 | T4 | test `[015-AC4] no followers, and a change that failed` (site) |
| 015-AC5 | T5 | test `[015-AC5] a photo is chosen, or taken on a phone` (site) |
| 015-AC6 | T2 | test `[015-AC6] only the chosen group gets it` (server) |
| 015-AC7 | T2, T5 | tests `[015-AC7] an empty group` (server and site) |
| 015-AC8 | T2, T5 | tests `[015-AC8] a repeat makes no second Instant` (server and site) |
| 015-AC9 | T3, T6 | tests `[015-AC9] authors stand above the chats` (server and site) |
| 015-AC10 | T6 | test `[015-AC10] from the oldest, and closing` (site) |
| 015-AC11 | T3, T6 | tests `[015-AC11] opened once, it is gone` (server and site) |
| 015-AC12 | T3 | test `[015-AC12] many at once, one wins` (server) |
| 015-AC13 | T3 | test `[015-AC13] after 24 hours the file is deleted` (server) |
| 015-AC14 | T1, T3 | tests `[015-AC14] not mine is not found, a guest is refused` (server) |
| 015-AC15 | T2, T5 | tests `[015-AC15] too many in an hour` (server and site) |
| 015-AC16 | T7 | test `[015-AC16] languages, themes, widths and the keyboard` (site), screenshots |

## Risks
- A real camera is not checked by the browser tests: only that the field asks for it. A phone has to be tried by hand.
- The deadline: T1–T3 and T4–T6 are finished in this order, so close friends work even if opening is late.
