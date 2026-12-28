---
status: review
change: "025"
---

# 025 — Evidence

Every row names the files that have tests with the ID of the row. "Browser" is `web/e2e`: Playwright on the production build with the real server, database and the storage of the tests. "Server" is `backend/test`, "unit" is `web/test`.

All of them passed in the whole run of the lead on the joined code `4bd744f`: server 1212 of 1212 (without `files.test.ts`), unit 196 of 196, browser 1271 of 1277. None of the six that failed there belongs to this feature. Since then the code has not changed.

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 025-AC1 | ✅ | browser `chat-columns.spec.ts` |
| 025-AC2 | ✅ | browser `chat-columns.spec.ts` |
| 025-AC3 | ✅ | browser `chat-columns.spec.ts`. With the texts of today (034) |
| 025-AC4 | ✅ | browser `chat-columns.spec.ts` |
| 025-AC5 | ✅ | browser `chat-columns.spec.ts`. With a text; a photo is held by the same question, `chat-photo.spec.ts` `[009-AC21]` |
| 025-AC6 | ✅ | browser `chat-columns.spec.ts` |
| 025-AC7 | ✅ | browser `chat-look.spec.ts`; server `chatList.test.ts`, `readChat.test.ts` |
| 025-AC8 | ✅ | browser `chat-look.spec.ts` |
| 025-AC9 | ✅ | browser `chat-columns.spec.ts` |
| 025-AC10 | ✅ | browser `chat-enter.spec.ts` |
| 025-AC11 | ✅ | browser `chat-enter.spec.ts` |
| 025-AC12 | ✅ | browser `chat-enter.spec.ts` |
| 025-AC13 | ✅ | browser `chat-look.spec.ts`. 034 has added the button of emoji, 042 the camera |
| 025-AC14 | ✅ | browser `chat-look.spec.ts` |

## Checks
- [x] the whole run on the joined code, see above
- [x] 26 December 2026, with one's own eyes: pictures at 360, 1280 and 1920 px, dark and light, beside the author's pictures of Instagram: two columns, the search, the avatars, the header, the beginning of a chat and the field match
- [ ] a real screen reader, Firefox and Safari

Not there on purpose at that time: notes, requests, calls and the button of emoji. They came later with 037, 031, 028 and 034.
