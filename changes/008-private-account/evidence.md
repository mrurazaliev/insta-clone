---
status: review
change: "008"
---

# 008 — Evidence

## Evidence
Server tests: `backend/test/followRequests.test.ts`, `privatePosts.test.ts`, `privateStories.test.ts`, `strangers.test.ts`, `privateChat.test.ts`. Browser tests: `web/e2e/private-account.spec.ts`, `follow-requests.spec.ts`.

| AC | Status | Evidence |
|---|---|---|
| 008-AC1 | ✅ | tests `[008-AC1]`: followRequests, private-account |
| 008-AC2 | ✅ | tests `[008-AC2]`: followRequests |
| 008-AC3 | ✅ | tests `[008-AC3]`: followRequests |
| 008-AC4 | ✅ | tests `[008-AC4]`: followRequests, private-account |
| 008-AC5 | ✅ | tests `[008-AC5]`: followRequests, private-account |
| 008-AC6 | ✅ | tests `[008-AC6]`: followRequests, private-account |
| 008-AC7 | ✅ | tests `[008-AC7]`: follow-requests, followRequests; [phone](evidence/phone-requests.png), [wide](evidence/wide-requests.png) |
| 008-AC8 | ✅ | tests `[008-AC8]`: follow-requests, followRequests |
| 008-AC9 | ✅ | tests `[008-AC9]`: follow-requests, followRequests |
| 008-AC10 | ✅ | tests `[008-AC10]`: follow-requests, followRequests |
| 008-AC11 | ✅ | tests `[008-AC11]`: follow-requests, followRequests |
| 008-AC12 | ✅ | tests `[008-AC12]`: private-account, privatePosts; [phone](evidence/phone-closed.png), [wide](evidence/wide-closed.png) |
| 008-AC13 | ✅ | tests `[008-AC13]`: privatePosts, strangers |
| 008-AC14 | ✅ | tests `[008-AC14]`: privatePosts, strangers |
| 008-AC15 | ✅ | tests `[008-AC15]`: privateStories, strangers |
| 008-AC16 | ✅ | tests `[008-AC16]`: privatePosts, privateStories, strangers |
| 008-AC17 | ✅ | tests `[008-AC17]`: privatePosts, privateStories, strangers |
| 008-AC18 | ✅ | tests `[008-AC18]`: followRequests, private-account |
| 008-AC19 | ✅ | tests `[008-AC19]`: followRequests |
| 008-AC20 | ✅ | tests `[008-AC20]`: follow-requests, private-account |
| 008-AC21 | ✅ | tests `[008-AC21]`: follow-requests |
| 008-AC22 | ✅ | tests `[008-AC22]`: private-account, privateChat; [phone](evidence/phone-once.png), [wide](evidence/wide-once.png) |

## Checks (26 December 2026, on top of a708631 with T8)
- [x] typecheck, backend and web
- [x] lint of the files of T8, backend and web; the files of T1 to T6 were linted when they were written
- [x] server tests: 884 of 884 in one run. `files.test.ts` did not run: it needs the keys of the storage
- [x] browser tests around the change: 71 of 71 (private accounts, requests, reposts, profiles, sending in chats, and two temporary walks for the pictures)
- [x] the pictures looked at by eye, 390 and 1440 px
- [ ] the whole browser suite: not run here, the lead runs it on the joined branch
- [ ] a real phone, Safari and Firefox: not run
- [ ] review by the lenses of `aw`: not run; the lead read the change

The tests were seen to fail before the code. `strangers.test.ts` found one hole while it was written: a stranger saw a private post in a chat. It is closed.

## Changed in tests of others
- `recommendations`: four tests took the first real person, sometimes a private account of a parallel test. They got an open person of their own; the checks are the same.

## Joined with others
- Reels (012), posts in chats (009) and reposts (014) are under the same rule; the lead joined the reposts.
- A mention in a chat (009 T13) is a row there and counts as a message of its author. The spec does not name it; the user was told.
