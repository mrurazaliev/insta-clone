---
status: approved
change: "034"
spec: changes/034-notifications-look/spec.md
created: 2026-12-27
---

# 034 — Plan

## Approach
The server already builds all notifications from one query, so a filter is one more condition on it and the parts work as before. The site gets a row of buttons over the list and headings between the rows. In the chats only the places of things change: what the column shows moves one level up, so that the right side knows whether the requests are open. No new table, no migration, no new package.

## Decisions
- D1 — `filter` is a condition over `eventsOf`: by kinds, or by those whom I follow. An unknown one is a wrong request.
- D2 — A mention comes from the message of kind `mention` that the Story made (009), unless the chat is a request to me (031).
- D3 — A row of a follower holds how I follow them. «Follow back» is a button of its own; once it is pressed, the button of the profile (`FollowButton`) stands there, unchanged.
- D4 — The groups are counted on the site: the day depends on the time zone of the person.
- D5 — Each filter is a list of its own in the cache. The full list stays subscribed while the section is open and marks loaded notifications as seen, independently of the selected filter (034-AC7).
- D6 — The picker of emoji is the one of posts (`posts/components/emoji-picker.tsx`), the people of an empty search come from the list «following» of the profile.

## Contracts
- `GET /api/notifications?filter=following|comments|follows|mentions&after=…`; without `filter` everything.
- A notification gets the kind `mention`, and with the kind `follow` the field `follow: {followed, requested, isPrivate}`.

## Files
See the tasks.

## Tasks
- [x] T1 — Server: the filters, the mention, how I follow a follower · AC: 034-AC2, 034-AC5, 034-AC6, 034-AC7 · files: backend/src/services/notification.service.ts, backend/src/controllers/notification.controller.ts, backend/src/validation/notification.schema.ts, backend/test/notifications.test.ts
- [x] T2 — Site: the filters, the groups, «Follow back», the row of a mention · AC: 034-AC1, 034-AC2, 034-AC3, 034-AC4, 034-AC5, 034-AC6, 034-AC7 · files: web/src/features/notifications/api.ts, web/src/features/notifications/groups.ts, web/src/features/notifications/components/filters.tsx, web/src/features/notifications/components/follow-back.tsx, web/src/features/notifications/components/notifications-list.tsx, web/src/features/notifications/components/notification-row.tsx, web/src/features/notifications/components/notifications-panel.tsx, web/src/shared/lib/i18n/en.ts, web/src/shared/lib/i18n/ru.ts, web/test/groups.test.ts, web/e2e/notifications-filters.spec.ts
- [x] T3 — Site: «Requests» beside «Messages», their screen, no chats yet · AC: 034-AC8, 034-AC9, 034-AC10 · files: web/src/features/chats/list/chats-screen.tsx, web/src/features/chats/list/chats-column.tsx, web/src/features/chats/list/requests-line.tsx, web/src/features/chats/window/chat-window.tsx, web/e2e/chats-like-instagram.spec.ts, web/e2e/message-requests.spec.ts
- [x] T4 — Site: «New message», an empty chat, emoji · AC: 034-AC11, 034-AC12, 034-AC13 · files: web/src/features/chats/new/person-search.tsx, web/src/features/chats/new/found-people.tsx, web/src/features/chats/new/followed-people.tsx, web/src/shared/ui/dialog.tsx, web/src/features/chats/chat/chat-start.tsx, web/src/features/chats/chat/message-form.tsx, web/e2e/chats-like-instagram.spec.ts, web/e2e/new-message.spec.ts
- [x] T5 — The whole: widths, themes, languages, the keyboard, evidence · AC: 034-AC14 · files: web/e2e/notifications-filters.spec.ts, web/e2e/chats-like-instagram.spec.ts, changes/034-notifications-look/evidence.md

## Coverage matrix
"Server" is vitest with the database, "browser" is Playwright.

| AC | Task | Proven by |
|---|---|---|
| 034-AC1 | T2 | browser test `[034-AC1]` |
| 034-AC2 | T1, T2 | server test `[034-AC2]`: each filter, its parts, a wrong one; browser test |
| 034-AC3 | T2 | browser test `[034-AC3]` |
| 034-AC4 | T2 | unit test `[034-AC4]`: the edges of the days; browser test |
| 034-AC5 | T1, T2 | server test and browser test `[034-AC5]`: an open and a private account, an error |
| 034-AC6 | T1, T2 | server test and browser test `[034-AC6]` |
| 034-AC7 | T1, T2 | browser test `[034-AC7]` |
| 034-AC8 | T3 | browser test `[034-AC8]`: the page and the small window |
| 034-AC9 | T3 | browser test `[034-AC9]` |
| 034-AC10 | T3 | browser test `[034-AC10]` |
| 034-AC11 | T4 | browser test `[034-AC11]` |
| 034-AC12 | T4 | browser test `[034-AC12]` |
| 034-AC13 | T4 | browser test `[034-AC13]` |
| 034-AC14 | T5 | browser test `[034-AC14]` |

## Risks
- Old tests look for texts and places that change here (the empty list, «Requests: 1», the field «To:»): they are changed together with the code, by their own numbers.

## Log
- 2026-12-27 — created.
- 2026-12-27 — approved by the user in the chat, «Утверждаю 034».
- 2026-12-27 — T1–T5. The server tests are in a file of their own, `notificationFilters.test.ts`. `requests-line.tsx` became `requests-link.tsx`, new is `about-requests.tsx`; the state «requests are open» stands in `chats-screen.tsx`. `emoji-picker.tsx` of posts takes a label. The panel itself did not change. On a phone the buttons are 44 px high, the user asked for a convenient phone version. The row of `/messages` left `section.spec.ts`, 034-AC10 shows it. The tests were written together with the code.
- 2026-12-27 — Review correction to D5: an incoming notification remained unread while a filter was open. A failing `[034-AC7]` regression demonstrated it. `seen-notifications.tsx` keeps the full list active; filtered lists refresh from its newest event, so a fast counter reset cannot lose an update. This implements the approved AC7 without changing its rule. AC14 now runs all four language/theme combinations. `[025-AC6]` pauses background news polling while exercising the explicit retry button, to avoid automatic recovery racing the click.
