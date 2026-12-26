---
status: approved
change: "031"
spec: changes/031-message-requests/spec.md
created: 2026-12-26
---

# 031 — Plan

## Approach
A request is an ordinary chat with a mark: whose answer it waits for, and whether it was declined. The mark is set when the first message makes the chat, and taken away for good when the owner accepts, writes, lets the person follow or opens the account. `checkMayWrite` already stands before every message and call, so it only learns to read the mark. The lists and the numbers leave marked chats out, and the site shows them in the same column with the same rows. The line in «Notifications» comes from the same mark, like the missed calls of 028.

## Decisions
- D1 — `Chat.waitsForId` (the owner) and `Chat.isDeclined`. A chat without `waitsForId` is an ordinary one. No table of its own: a request has nothing else.
- D2 — A mark counts only while the account is closed to the other person (`openTo`). So a request that was made in the same moment as the account was opened does not get stuck, and no lock on the second account is needed.
- D3 — `lib/requests.ts` has the one condition «waits for this person» for the list, the number, reactions, the read mark and the chat.
- D4 — The sender gets the old `reply_awaited` while the request waits and after it was declined, so the answers do not differ.
- D5 — Accepting and declining take the next number of the chat, so other tabs learn about it with the news of ADR-0016. The sender's tab sees a change with nothing in it.
- D6 — The number of requests comes with `GET /api/chats/news`, which every visible tab asks for already.
- D7 — The migration marks the chats that wait by the rule of 008 now.
- D8 — The list of requests is a state of the column and not an address: `/messages/requests` could be the chat with a person of that name.

## Contracts
- `GET /api/chats?requests=1&after=…` → like the list of chats, only requests.
- `GET /api/chats/news` gets `requests: number`.
- `GET /api/chats/with/:username` and its `/changes` get `request: boolean`: this chat waits for the one who asks.
- `POST /api/chats/with/:username/accept`, `…/decline` → `204`; `404` when no request from this person waits.
- Migration `20261226260000_message_requests`.

## Files
See the tasks.

## Tasks
- [x] T1 — Server: the mark, who may write, when it goes away, mentions · AC: 031-AC1, 031-AC2, 031-AC3, 031-AC4, 031-AC9 · files: backend/prisma/schema.prisma, backend/prisma/migrations/20261226260000_message_requests/migration.sql, backend/src/lib/requests.ts, backend/src/lib/mayWrite.ts, backend/src/services/chat.service.ts, backend/src/services/message.service.ts, backend/src/services/mentionMessage.service.ts, backend/src/services/follow.service.ts, backend/src/services/call.service.ts, backend/test/privateChat.test.ts, backend/test/messageRequests.test.ts
- [x] T2 — Server: the list, the number, accepting and declining, what is closed until then · AC: 031-AC5, 031-AC6, 031-AC7, 031-AC8, 031-AC10, 031-AC13 · files: backend/src/services/chat.service.ts, backend/src/services/chatNews.service.ts, backend/src/services/message.service.ts, backend/src/services/reaction.service.ts, backend/src/services/notification.service.ts, backend/src/controllers/chat.controller.ts, backend/src/routes/chat.routes.ts, backend/src/validation/chat.schema.ts, backend/test/messageRequests.test.ts
- [x] T3 — Site: the line «Requests», their list, the two buttons in the chat, the small window · AC: 031-AC5, 031-AC6, 031-AC7, 031-AC8, 031-AC11, 031-AC13 · files: web/src/features/chats/api.ts, web/src/features/chats/merge-changes.ts, web/src/features/chats/list/chats-column.tsx, web/src/features/chats/list/chat-list.tsx, web/src/features/chats/list/requests-line.tsx, web/src/features/chats/window/chat-window.tsx, web/src/features/chats/chat/chat.tsx, web/src/features/chats/chat/request-form.tsx, web/src/features/chats/chat/messages.tsx, web/src/features/chats/chat/message-view.tsx, web/src/features/chats/chat/call-buttons.tsx, web/src/features/notifications/api.ts, web/src/features/notifications/components/notification-row.tsx, web/src/shared/lib/i18n/en.ts, web/src/shared/lib/i18n/ru.ts, web/e2e/message-requests.spec.ts
- [x] T4 — The whole: the keyboard, widths, themes, languages, evidence · AC: 031-AC12 · files: web/e2e/message-requests.spec.ts, changes/031-message-requests/evidence.md

## Coverage matrix
"Server" is vitest with the database, "browser" is Playwright with two people.

| AC | Task | Proven by |
|---|---|---|
| 031-AC1 | T1, T3 | server test `[031-AC1]`: one message, also of several at once, a photo, a call; browser test |
| 031-AC2 | T1 | server test `[031-AC2]`: a follower, the owner first |
| 031-AC3 | T1 | server test `[031-AC3]`: closed later, unfollowed |
| 031-AC4 | T1 | server test `[031-AC4]` |
| 031-AC5 | T2, T3 | server test and browser test `[031-AC5]` |
| 031-AC6 | T2, T3 | server test and browser test `[031-AC6]` |
| 031-AC7 | T2, T3 | server test and browser test `[031-AC7]` |
| 031-AC8 | T2, T3 | server test and browser test `[031-AC8]`: the answers before and after are the same |
| 031-AC9 | T1 | server test `[031-AC9]`: three ways, for a waiting and for a declined one |
| 031-AC10 | T2 | server test `[031-AC10]` |
| 031-AC11 | T3 | browser test `[031-AC11]`: an error, no internet, another tab |
| 031-AC12 | T4 | browser test `[031-AC12]` |
| 031-AC13 | T2, T3 | server test and browser test `[031-AC13]` |

## Risks
- The files of the chats are changed by nobody else now; the lead says so before T1.
- The tests of 008-AC22 are rewritten as `[031-ACn]`, the rule itself stays for one message.

## Log
- 2026-12-26 — created.
- 2026-12-26 — approved by the user in the chat, «Утверждаю 031».
- 2026-12-26 — differs from the plan. D2: the mark itself is read everywhere; a request made in the same moment as the account was opened is accepted by the next message of its sender (`mayWrite.ts`). D5: declining does not change the version, the sender would see it; it counts in the news of the owner only. `request` in a chat is `waiting`, `declined` or nothing, because a declined chat has the field but no reactions. The file is `lib/messageRequests.ts`. More files: `chat-screen.tsx`, `message-form.tsx`, `reactions.tsx`, `use-chat.ts`, `calls.test.ts` (a chat begun before the account was closed goes on). The tests were written together with the code, most were not seen failing first.
