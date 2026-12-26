---
status: review
change: "031"
---

# 031 — Evidence

"Server" is `backend/test/messageRequests.test.ts` and `privateChat.test.ts`, "browser" is `web/e2e/message-requests.spec.ts` with two people.

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 031-AC1 | ✅ | server `[031-AC1]`: one message, also of three at once, a deleted one, a post, a call; browser `[031-AC1]`: the text stays in the field |
| 031-AC2 | ✅ | server `[031-AC2]` |
| 031-AC3 | ✅ | server `[031-AC3]`: closed later, follows no more, and the migration of the chats that waited before |
| 031-AC4 | ✅ | server `[031-AC4]` |
| 031-AC5 | ✅ | server and browser `[031-AC5]`; [laptop](evidence/laptop-line.png) |
| 031-AC6 | ✅ | server and browser `[031-AC6]`; [phone](evidence/phone-open.png) |
| 031-AC7 | ✅ | server and browser `[031-AC7]` |
| 031-AC8 | ✅ | server and browser `[031-AC8]` |
| 031-AC9 | ✅ | server `[031-AC9]`: three ways, for a waiting and a declined request; browser `[031-AC9]` |
| 031-AC10 | ✅ | server `[031-AC10]`: every answer to the sender is the same before and after |
| 031-AC11 | ✅ | browser `[031-AC11]` |
| 031-AC12 | ✅ | browser `[031-AC12]`: 360 to 1920 px, themes, languages, the keyboard, the small window |
| 031-AC13 | ✅ | server and browser `[031-AC13]` |

## Checks (26 December 2026)
- [x] typecheck, lint, build; unit 175 (one timed out beside the build and passed alone)
- [x] server: 14 files that the change touches; the migrations and the schema agree
- [x] browser: `message-requests` and the chats, notifications, calls and private accounts beside it
- [ ] the whole run on the joined code: by the lead
- [ ] review by the reviewers of `aw`; a walk by hand
