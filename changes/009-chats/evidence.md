# 009 — Evidence

2026-12-26, branch `work/2026-12-25-009-chats`. `*.spec.ts` are browser tests: Playwright on the production build with the real server, database and the storage of the tests, two people in two browsers. The others are tests of the server and unit tests.

| AC | Tests with its ID |
|---|---|
| 009-AC1 | `profile.spec.ts` |
| 009-AC2 | `chat-read.spec.ts`, `readChat.test.ts`, `sendMessage.test.ts` |
| 009-AC3 | `chat-read.spec.ts`, `readChat.test.ts`, `sendMessage.test.ts` |
| 009-AC4 | `chat-read.spec.ts`, `readChat.test.ts` |
| 009-AC5 | `chat-enter.spec.ts`, `chat-send.spec.ts`, `sendMessage.test.ts` |
| 009-AC6 | `chat-enter.spec.ts`, `chat-send.spec.ts`, `sendMessage.test.ts` |
| 009-AC7 | `sendMessage.test.ts` |
| 009-AC8 | `chat-read.spec.ts`, `chatNews.test.ts`, `readChat.test.ts` |
| 009-AC9 | `chat-read.spec.ts` |
| 009-AC10 | `chat-list.spec.ts`, `chat-number.spec.ts`, `chat-read.spec.ts`, `merge-changes.test.ts`, `readChat.test.ts` |
| 009-AC11 | `chat-read.spec.ts`, `merge-changes.test.ts`, `readChat.test.ts` |
| 009-AC12 | `chat-list.spec.ts`, `chatList.test.ts` |
| 009-AC13 | `chat-list.spec.ts`, `chat-read.spec.ts`, `chatList.test.ts` |
| 009-AC14 | `chat-list.spec.ts`, `chatList.test.ts` |
| 009-AC50 | `chat-list.spec.ts`, `chat-number.spec.ts`, `chatNews.test.ts` |
| 009-AC15 | `chat-list.spec.ts` |
| 009-AC68 | `new-message.spec.ts` |
| 009-AC69 | `chat-enter.spec.ts`, `new-message.spec.ts` |
| 009-AC70 | `new-message.spec.ts` |
| 009-AC71 | `new-message.spec.ts` |
| 009-AC72 | `chat-window.spec.ts` |
| 009-AC73 | `chat-enter.spec.ts`, `chat-story.spec.ts`, `chat-window.spec.ts` |
| 009-AC74 | `chat-window.spec.ts` |
| 009-AC75 | `chat-window.spec.ts` |
| 009-AC16 | `chat-enter.spec.ts`, `chat-leave.spec.ts`, `chat-photo.spec.ts`, `chat-send.spec.ts` |
| 009-AC17 | `chat-send.spec.ts` |
| 009-AC18 | `chat-send.spec.ts`, `sendMessage.test.ts` |
| 009-AC19 | `chat-delete.spec.ts`, `chat-photo.spec.ts`, `chat-reactions.spec.ts`, `waking-chats.spec.ts` |
| 009-AC20 | `chat-list.spec.ts`, `chat-read.spec.ts`, `waking-chats.spec.ts` |
| 009-AC21 | `chat-leave.spec.ts`, `chat-photo.spec.ts`, `chat-window.spec.ts` |
| 009-AC22 | `chat-reactions.spec.ts`, `chat-send.spec.ts`, `chatPhotos.test.ts`, `reactions.test.ts`, `sendMessage.test.ts` |
| 009-AC51 | `chat-photo.spec.ts` |
| 009-AC23 | `chat-enter.spec.ts`, `chat-photo.spec.ts`, `chatPhotos.test.ts` |
| 009-AC24 | `chat-photo.spec.ts`, `chatPhotos.test.ts` |
| 009-AC25 | `chatPhotos.test.ts` |
| 009-AC26 | `chat-photo.spec.ts`, `chatPhotos.test.ts` |
| 009-AC27 | `chat-photo.spec.ts`, `chatPhotos.test.ts` |
| 009-AC28 | `chatPhotos.test.ts` |
| 009-AC29 | `chat-reactions.spec.ts`, `reactions.test.ts` |
| 009-AC30 | `chat-reactions.spec.ts` |
| 009-AC31 | `chat-reactions.spec.ts`, `reactions.test.ts` |
| 009-AC32 | `reactions.test.ts` |
| 009-AC33 | `chat-reactions.spec.ts` |
| 009-AC34 | `chat-delete.spec.ts`, `deleteMessage.test.ts` |
| 009-AC35 | `chat-delete.spec.ts`, `deleteMessage.test.ts` |
| 009-AC36 | `deleteMessage.test.ts` |
| 009-AC37 | `chat-delete.spec.ts`, `chat-reactions.spec.ts`, `deleteMessage.test.ts`, `reactions.test.ts` |
| 009-AC38 | `chat-delete.spec.ts` |
| 009-AC39 | `chat-seen.spec.ts`, `chatNews.test.ts`, `merge-changes.test.ts`, `readChat.test.ts` |
| 009-AC40 | `chat-read.spec.ts`, `chat-window.spec.ts` |
| 009-AC41 | `chat-read.spec.ts` |
| 009-AC52 | `chat-post.spec.ts`, `postInChat.test.ts` |
| 009-AC53 | `chat-post.spec.ts`, `postInChat.test.ts` |
| 009-AC54 | `chat-post.spec.ts`, `postInChat.test.ts` |
| 009-AC55 | `chat-post.spec.ts`, `postInChat.test.ts` |
| 009-AC64 | `chat-post.spec.ts` |
| 009-AC56 | `chat-story.spec.ts` |
| 009-AC57 | `chat-story.spec.ts`, `storyInChat.test.ts` |
| 009-AC58 | `chat-story.spec.ts` |
| 009-AC65 | `chat-story.spec.ts`, `storyInChat.test.ts` |
| 009-AC66 | `chat-story.spec.ts` |
| 009-AC59 | `storyInChat.test.ts` |
| 009-AC60 | `chat-story.spec.ts`, `storyInChat.test.ts` |
| 009-AC61 | `chat-story.spec.ts`, `storyInChat.test.ts` |
| 009-AC62 | `chat-story.spec.ts`, `storyInChat.test.ts` |
| 009-AC67 | `chat-story.spec.ts`, `storyInChat.test.ts` |
| 009-AC63 | `storyInChat.test.ts` |
| 009-AC42 | `chatList.test.ts`, `chatPhotos.test.ts`, `deleteMessage.test.ts`, `reactions.test.ts`, `readChat.test.ts` |
| 009-AC43 | `chat-number.spec.ts`, `chatNews.test.ts`, `sendMessage.test.ts` |
| 009-AC44 | `sendMessage.test.ts` |
| 009-AC45 | `chatList.test.ts`, `new-message.spec.ts`, `readChat.test.ts` |
| 009-AC46 | `chat-read.spec.ts` |
| 009-AC47 | `chat-fit.spec.ts` |
| 009-AC48 | `chat-fit.spec.ts` |
| 009-AC49 | `chat-keyboard.spec.ts` |

A Story of a private account in a chat (008-AC14): `strangers.test.ts`, four kinds of strangers.

Runs after the merge with private accounts:
- Server, the nine files that the merge touched: 133 passed; `sendMessage` lost its process in that run (exit 3221226505, no test failed) and then passed alone twice, 18 of 18.
- Browser, all chats, «New message», the section and private accounts: 126 passed. Unit tests 161, lint and build clean.
- Before the merge: the viewer of Stories with its comments, likes and mentions, 127 passed; three tests of `chat-story` failed on the focus of the field, corrected, passed since.
- The whole run of the project was not repeated here.

With one's own eyes: pictures of the chat (1280 px, dark), the window «Send in a chat» and the field in the viewer (360 px, light). A cut line of a caption was found there and corrected. Not done: a walk by hand and a real screen reader; the tests check only that the messages stand in a `log`.
