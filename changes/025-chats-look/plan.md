---
status: approved
change: "025"
spec: changes/025-chats-look/spec.md
created: 2026-12-26
---

# 025 — Plan

## Approach
The section «Messages» gets a layout of its own: the list stands in it, so it stays mounted with its scroll while the chat beside it changes. Below 1024 px CSS shows one of the two. The chat, its header and its field are the same parts in the section and in the small window.

## Decisions
- D1 — `(main)/messages/layout.tsx` holds the list, the pages under it are the right column. Which of the two a narrow screen shows depends on the address, by CSS only: nothing is mounted twice, one list and one chat.
- D2 — The menu has labels from 1280 px. In «Messages» `AppShell` leaves them out by the address, as `ChatWindow` already looks at it.
- D3 — The server adds `name` and `avatar` (a link for 15 minutes) of the other person to a chat and to each row of the list. `Avatar` renews an expired link itself. The answer with changes stays as it is: a new avatar is seen when the chat is opened again.
- D4 — The search over the list is `PersonSearch` of «New message», taken apart: the field, and the list of found people where a click either picks or opens.
- D5 — Another chat is a link, so `useLeaveQuestion` of 009 asks about an unsent text already.
- D6 — The field grows by `field-sizing-content`, as in the comments. A browser that does not know it shows one line that scrolls.
- D7 — Enter is done before this plan, as a repair of 009 that the author asked for twice: a real form and `sendOnEnter`. Here only its check in the new look.

## Contracts
`GET /api/chats`: each row gets `name: string`, `avatar: string | null`. `GET /api/chats/with/:username`: the same two fields. No new requests, tables or packages.

## Tasks
- [x] T1 — Server: the name and the avatar of the other person in a chat and in the list · AC: 025-AC7 · files: backend/src/services/chat.service.ts, backend/src/services/message.service.ts, backend/test/chatList.test.ts, backend/test/readChat.test.ts
- [x] T2 — The field in one rounded line, avatars in the rows, the header and the beginning of a chat, also in the small window · AC: 025-AC7, 025-AC8, 025-AC10, 025-AC11, 025-AC12, 025-AC13 · files: web/src/features/chats/api.ts, web/src/features/chats/chat/message-form.tsx, web/src/features/chats/chat/chat.tsx, web/src/features/chats/chat/chat-screen.tsx, web/src/features/chats/chat/chat-start.tsx, web/src/features/chats/chat/messages.tsx, web/src/features/chats/list/chat-row.tsx, web/src/features/chats/window/chat-window.tsx, web/src/shared/lib/i18n/en.ts, web/src/shared/lib/i18n/ru.ts, web/e2e/chat-look.spec.ts
- [x] T3 — Two columns, the search over the list, the menu of icons · AC: 025-AC1, 025-AC2, 025-AC3, 025-AC4, 025-AC5, 025-AC6, 025-AC9 · files: web/src/app/(main)/messages/layout.tsx, web/src/app/(main)/messages/page.tsx, web/src/features/chats/list/chats-column.tsx, web/src/features/chats/list/chats-screen.tsx, web/src/features/chats/new/person-search.tsx, web/src/shared/layout/app-shell.tsx, web/src/shared/layout/nav-link.tsx, web/src/shared/layout/more-menu.tsx, web/e2e/chat-columns.spec.ts
- [x] T4 — Every width, both languages and themes, the keyboard; a look with one's own eyes beside the author's pictures; the specs of all chats · AC: 025-AC14 · files: web/e2e/chat-look.spec.ts, changes/025-chats-look/evidence.md

## Coverage matrix
| AC | Task | Proven by |
|---|---|---|
| 025-AC1 | T3 | e2e: 1024 and 1920 px: list left, chat right, icons only, each column scrolls alone |
| 025-AC2 | T3 | e2e: the list scrolled down, a click: the chat at the right, the row marked, the same scroll |
| 025-AC3 | T3 | e2e: the text and the button at the right, «New message»; without chats the old text at the left |
| 025-AC4 | T3 | e2e: 1023 and 360 px: the list or the chat, the arrow back |
| 025-AC5 | T3 | e2e: a text, then a photo, another chat: the question, «Cancel» keeps both |
| 025-AC6 | T3 | e2e: the list fails, the chat works, and the other way round |
| 025-AC7 | T1, T2 | integration test: name, link and null; e2e: with an avatar, without, without a name, in the three places |
| 025-AC8 | T2 | e2e: an empty chat and a long one: not before its beginning; the button and the name open the profile |
| 025-AC9 | T3 | e2e: found, clicked, the chat; an emptied field gives the list back |
| 025-AC10 | T2 | e2e: Enter and Shift+Enter in the section and in the small window |
| 025-AC11 | T2 | e2e: empty, too long, on its way: nothing sent, no new line |
| 025-AC12 | T2 | e2e: a composing Enter |
| 025-AC13 | T2 | e2e: one line, grows to five, then scrolls; names of the buttons |
| 025-AC14 | T4 | e2e: 360 to 1920 px, two languages, two themes, contrast, Tab |

## Risks
- Tests of 009 look for the heading and the list in «Messages»: their way to them may change, their checks stay.
- If the evening is too short: after T2 the chats already have the avatars and the new field, T3 adds the columns.

## Log
- 2026-12-26 — created.
- 2026-12-26 — approved by the author. T1–T4 done. The red tests were not seen failing: the code was ready before the turn of the browser tests came.
- 2026-12-26 — files more than planned: `chat/chat-person.tsx`, `new/found-people.tsx`, `use-leave-question.ts` with `askToLeave` (from «New message» one leaves not by a link, so an unsent text beside it would be lost silently), `create-button.tsx` and `unread-count.tsx` for the menu of icons. The menu loses its labels by one attribute on it, not by a property of each item.
- 2026-12-26 — found by the tests: hidden texts of the rows made the page longer than the screen; the scrolling lists are `relative` now.
- 2026-12-26 — tests of 009 changed only in where they look: the arrow and the lone waiting text exist on a narrow screen, the heading «Messages» has «Your messages» beside it.
