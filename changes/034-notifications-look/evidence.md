---
status: review
change: "034"
---

# 034 — Evidence

"Server" is `backend/test/notificationFilters.test.ts`, "bell" is `web/e2e/notifications-filters.spec.ts`, "chats" is `web/e2e/chats-like-instagram.spec.ts`.

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 034-AC1 | ✅ | bell `[034-AC1]` |
| 034-AC2 | ✅ | server `[034-AC2]`: each filter, its parts, an unknown one; bell `[034-AC2]` |
| 034-AC3 | ✅ | bell `[034-AC3]`: nothing, an error |
| 034-AC4 | ✅ | unit `web/test/groups.test.ts` `[034-AC4]`: the edges of the days; bell `[034-AC4]` |
| 034-AC5 | ✅ | server and bell `[034-AC5]`: an open and a private account, an error |
| 034-AC6 | ✅ | server and bell `[034-AC6]` |
| 034-AC7 | ✅ | bell `[034-AC7]` |
| 034-AC8 | ✅ | chats `[034-AC8]`: the page and the small window |
| 034-AC9 | ✅ | chats `[034-AC9]`; [requests](evidence/requests.png) |
| 034-AC10 | ✅ | chats `[034-AC10]` |
| 034-AC11 | ✅ | chats `[034-AC11]`; [new message](evidence/new-message.png) |
| 034-AC12 | ✅ | chats `[034-AC12]` |
| 034-AC13 | ✅ | chats `[034-AC13]` |
| 034-AC14 | ✅ | bell and chats `[034-AC14]`: 360 to 1920 px, themes, languages, the keyboard; [notifications](evidence/notifications.png) |

## Checks (27 December 2026, at `225b55c`, with the joined branch `34f30fe`)
- [x] typecheck, lint and build; unit 190 (one timed out beside the build and passed alone)
- [x] server: 56 of 56 in the seven files that the change touches; no migration
- [x] browser: 281 of 281, the new tests, all of the chats, the calls, the notifications, the menu, mentions, captions
- [ ] the whole run on the joined code: by the lead
- [ ] a walk by hand, on a phone too; review by the reviewers of `aw`
