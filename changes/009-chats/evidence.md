---
status: review
change: "009"
---

# 009 — Evidence

Every row names the files that have tests with the ID of the row. "Browser" is `web/e2e`: Playwright on the production build with the real server, database and the storage of the tests. "Server" is `backend/test`, "unit" is `web/test`.

All of them passed in the whole run of the lead on the joined code `4bd744f`: server 1212 of 1212 (without `files.test.ts`), unit 196 of 196, browser 1271 of 1277. None of the six that failed there belongs to this feature. Since then the code has not changed.

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 009-AC1 | ✅ | browser `profile.spec.ts` |
| 009-AC2 | ✅ | browser `chat-read.spec.ts`; server `readChat.test.ts`, `sendMessage.test.ts` |
| 009-AC3 | ✅ | browser `chat-read.spec.ts`; server `readChat.test.ts`, `sendMessage.test.ts` |
| 009-AC4 | ✅ | browser `chat-read.spec.ts`; server `readChat.test.ts` |
| 009-AC5 | ✅ | browser `chat-enter.spec.ts`, `chat-send.spec.ts`; server `sendMessage.test.ts`. Enter sends too: 025-AC10 |
| 009-AC6 | ✅ | browser `chat-enter.spec.ts`, `chat-send.spec.ts`; server `sendMessage.test.ts` |
| 009-AC7 | ✅ | server `sendMessage.test.ts` |
| 009-AC8 | ✅ | browser `chat-read.spec.ts`; server `chatNews.test.ts`, `readChat.test.ts` |
| 009-AC9 | ✅ | browser `chat-read.spec.ts` |
| 009-AC10 | ✅ | browser `chat-list.spec.ts`, `chat-number.spec.ts`, `chat-read.spec.ts`; server `readChat.test.ts`; unit `merge-changes.test.ts` |
| 009-AC11 | ✅ | browser `chat-read.spec.ts`; server `readChat.test.ts`; unit `merge-changes.test.ts` |
| 009-AC12 | ✅ | browser `chat-list.spec.ts`; server `chatList.test.ts`. The photo and the name in a row: 025-AC7 |
| 009-AC13 | ✅ | browser `chat-list.spec.ts`, `chat-read.spec.ts`; server `chatList.test.ts` |
| 009-AC14 | ✅ | browser `chat-list.spec.ts`; server `chatList.test.ts` |
| 009-AC50 | ✅ | browser `chat-list.spec.ts`, `chat-number.spec.ts`; server `chatNews.test.ts` |
| 009-AC15 | ✅ | browser `chat-list.spec.ts`. With the text of today, which 034 has changed |
| 009-AC68 | ✅ | browser `new-message.spec.ts` |
| 009-AC69 | ✅ | browser `chat-enter.spec.ts`, `new-message.spec.ts` |
| 009-AC70 | ✅ | browser `new-message.spec.ts` |
| 009-AC71 | ✅ | browser `new-message.spec.ts` |
| 009-AC72 | ✅ | browser `chat-window.spec.ts` |
| 009-AC73 | ✅ | browser `chat-enter.spec.ts`, `chat-story.spec.ts`, `chat-window.spec.ts` |
| 009-AC74 | ✅ | browser `chat-window.spec.ts` |
| 009-AC75 | ✅ | browser `chat-window.spec.ts` |
| 009-AC16 | ✅ | browser `chat-enter.spec.ts`, `chat-leave.spec.ts`, `chat-photo.spec.ts`, `chat-send.spec.ts` |
| 009-AC17 | ✅ | browser `chat-send.spec.ts` |
| 009-AC18 | ✅ | browser `chat-send.spec.ts`; server `sendMessage.test.ts` |
| 009-AC19 | ✅ | browser `chat-delete.spec.ts`, `chat-photo.spec.ts`, `chat-reactions.spec.ts`, `waking-chats.spec.ts` |
| 009-AC20 | ✅ | browser `chat-list.spec.ts`, `chat-read.spec.ts`, `waking-chats.spec.ts` |
| 009-AC21 | ✅ | browser `chat-leave.spec.ts`, `chat-photo.spec.ts`, `chat-window.spec.ts` |
| 009-AC22 | ✅ | browser `chat-reactions.spec.ts`, `chat-send.spec.ts`; server `chatPhotos.test.ts`, `reactions.test.ts`, `sendMessage.test.ts` |
| 009-AC51 | ✅ | browser `chat-photo.spec.ts` |
| 009-AC23 | ✅ | browser `chat-enter.spec.ts`, `chat-photo.spec.ts`; server `chatPhotos.test.ts` |
| 009-AC24 | ✅ | browser `chat-photo.spec.ts`; server `chatPhotos.test.ts` |
| 009-AC25 | ✅ | server `chatPhotos.test.ts` |
| 009-AC26 | ✅ | browser `chat-photo.spec.ts`; server `chatPhotos.test.ts` |
| 009-AC27 | ✅ | browser `chat-photo.spec.ts`; server `chatPhotos.test.ts` |
| 009-AC28 | ✅ | server `chatPhotos.test.ts` |
| 009-AC29 | ✅ | browser `chat-reactions.spec.ts`; server `reactions.test.ts` |
| 009-AC30 | ✅ | browser `chat-reactions.spec.ts` |
| 009-AC31 | ✅ | browser `chat-reactions.spec.ts`; server `reactions.test.ts` |
| 009-AC32 | ✅ | server `reactions.test.ts` |
| 009-AC33 | ✅ | browser `chat-reactions.spec.ts` |
| 009-AC34 | ✅ | browser `chat-delete.spec.ts`; server `deleteMessage.test.ts` |
| 009-AC35 | ✅ | browser `chat-delete.spec.ts`; server `deleteMessage.test.ts` |
| 009-AC36 | ✅ | server `deleteMessage.test.ts` |
| 009-AC37 | ✅ | browser `chat-delete.spec.ts`, `chat-reactions.spec.ts`; server `deleteMessage.test.ts`, `reactions.test.ts` |
| 009-AC38 | ✅ | browser `chat-delete.spec.ts` |
| 009-AC39 | ✅ | browser `chat-seen.spec.ts`; server `chatNews.test.ts`, `readChat.test.ts`; unit `merge-changes.test.ts` |
| 009-AC40 | ✅ | browser `chat-read.spec.ts`, `chat-window.spec.ts` |
| 009-AC41 | ✅ | browser `chat-read.spec.ts` |
| 009-AC52 | ✅ | browser `chat-post.spec.ts`; server `postInChat.test.ts`. The window of today, which 039 has changed: up to 10 people at once |
| 009-AC53 | ✅ | browser `chat-post.spec.ts`; server `postInChat.test.ts` |
| 009-AC54 | ✅ | browser `chat-post.spec.ts`; server `postInChat.test.ts` |
| 009-AC55 | ✅ | browser `chat-post.spec.ts`; server `postInChat.test.ts`. The window of today (039) |
| 009-AC64 | ✅ | browser `chat-post.spec.ts`. The window of today (039) |
| 009-AC56 | ✅ | browser `chat-story.spec.ts` |
| 009-AC57 | ✅ | browser `chat-story.spec.ts`; server `storyInChat.test.ts` |
| 009-AC58 | ✅ | browser `chat-story.spec.ts` |
| 009-AC65 | ✅ | browser `chat-story.spec.ts`; server `storyInChat.test.ts` |
| 009-AC66 | ✅ | browser `chat-story.spec.ts` |
| 009-AC59 | ✅ | server `storyInChat.test.ts`, `strangers.test.ts`. Only for those who may see the Story (CR-018); from a stranger it comes as a request (031-AC4) |
| 009-AC60 | ✅ | browser `chat-story.spec.ts`; server `storyInChat.test.ts` |
| 009-AC61 | ✅ | browser `chat-story.spec.ts`; server `storyInChat.test.ts` |
| 009-AC62 | ✅ | browser `chat-story.spec.ts`; server `storyInChat.test.ts`, `strangers.test.ts`. A Story in Highlights opens after 24 hours too (016) |
| 009-AC67 | ✅ | browser `chat-story.spec.ts`; server `storyInChat.test.ts` |
| 009-AC63 | ✅ | server `storyInChat.test.ts` |
| 009-AC42 | ✅ | server `chatList.test.ts`, `chatPhotos.test.ts`, `deleteMessage.test.ts`, `reactions.test.ts`, `readChat.test.ts` |
| 009-AC43 | ✅ | browser `chat-number.spec.ts`; server `chatNews.test.ts`, `sendMessage.test.ts` |
| 009-AC44 | ✅ | server `sendMessage.test.ts` |
| 009-AC45 | ✅ | browser `new-message.spec.ts`; server `chatList.test.ts`, `readChat.test.ts`. With the name and the photo of the other person, which 025-AC7 has added |
| 009-AC46 | ✅ | browser `chat-read.spec.ts` |
| 009-AC47 | ✅ | browser `chat-fit.spec.ts` |
| 009-AC48 | ✅ | browser `chat-fit.spec.ts` |
| 009-AC49 | ✅ | browser `chat-keyboard.spec.ts`. The messages stand in a `log`, and that is what the test looks at. With a real screen reader it was not tried |

A Story of a private account in a chat (008-AC14): `strangers.test.ts`, four kinds of strangers.

## Checks
- [x] the whole run on the joined code, see above
- [x] 26 December 2026, with one's own eyes: pictures of the chat (1280 px, dark), the window «Send in a chat» and the field in the viewer (360 px, light). A cut line of a caption was found there and corrected
- [ ] T16 of the plan: a walk by hand through the whole feature and a real screen reader. Not done; widths, themes, languages and the keyboard are checked by `chat-fit.spec.ts` and `chat-keyboard.spec.ts`
- [ ] Firefox and Safari
