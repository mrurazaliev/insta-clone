# 025 — Evidence

2026-12-26, branch `work/2026-12-25-009-chats`. Browser tests: Playwright on the production build with the real server, database and the storage of the tests. The whole browser run of the project was not repeated.

| AC | Test | Result |
|---|---|---|
| 025-AC1, 025-AC2 | `chat-columns.spec.ts` `[025-AC1] [025-AC2]` | passed |
| 025-AC3 | `chat-columns.spec.ts` `[025-AC3]` | passed |
| 025-AC4 | `chat-columns.spec.ts` `[025-AC4]` | passed |
| 025-AC5 | `chat-columns.spec.ts` `[025-AC5]`: with a text; a photo is held by the same question, `chat-photo.spec.ts` | passed |
| 025-AC6 | `chat-columns.spec.ts` `[025-AC6]` | passed |
| 025-AC7 | `chatList.test.ts`, `readChat.test.ts`, `chat-look.spec.ts` `[025-AC7]` | passed |
| 025-AC8 | `chat-look.spec.ts` `[025-AC8]` | passed |
| 025-AC9 | `chat-columns.spec.ts` `[025-AC9]` | passed |
| 025-AC10, 025-AC11, 025-AC12 | `chat-enter.spec.ts` `[025-AC10]`, `[025-AC11] [025-AC12]` | passed |
| 025-AC13 | `chat-look.spec.ts` `[025-AC13]` | passed |
| 025-AC14 | `chat-look.spec.ts` `[025-AC14]`: 360–1920 px, two languages, two themes, contrast, the keyboard | passed |

Runs: server `readChat` 27, `chatList` 7, `chatNews` 3 passed. Browser: 159 of 161 passed (all chats, the menu, the sections, the widths, offline), the two that failed were corrected and passed with the last run, 44 of 44. Unit tests 157, lint and build clean.

With one's own eyes: pictures at 360, 1280 and 1920 px, dark and light, beside the author's pictures of Instagram: two columns, the search, the avatars, the header, the beginning of a chat and the field match. Not there on purpose: notes, requests, calls, the blue mark, the button of emoji in the field.
