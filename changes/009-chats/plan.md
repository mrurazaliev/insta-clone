---
status: approved
change: "009"
spec: changes/009-chats/spec.md
created: 2026-12-25
---

# 009 — Plan

## Approach
Text first: after T6 two people can write to each other, and that part can be published on its own. Every next part adds one thing to a working chat: a photo, reactions, deleting, «Seen», posts, Stories; inside a part the server goes before the site. Every tab asks one short question every 3 seconds, and the rest is read only when something has changed. Sending, waiting for a sleeping server and saving a photo work as in 005 and 010, with the same hooks.

## Decisions
- D1 — New messages are found by one short question every 3 seconds; every change in a chat takes the next number of its counter → [ADR-0016](../../docs/adr/0016-one-question-every-three-seconds.md).
- D2 — The place of a message is the number it took when it was created. Messages are sorted and read in parts by it, not by time, so both people see the same order even when they write at the same moment.
- D3 — A chat is one row for two people, with a unique pair of ids in a fixed order; two first messages at once find the same row. What differs for each of them, how far they have read, is in `ChatMember`.
- D4 — Everything that changes a chat goes through one function, `inChat`: it locks the row of the chat, gives the next number and does the work in one transaction. Whoever needs the lock of the account takes it first; several chats are locked in the order of their ids. So two people cannot wait for each other.
- D5 — Deleting empties the row of the message: text, post, Story, reactions. The row itself stays, because the other tab has to learn that the message is gone, and `requestId` must not make it again. The file is deleted at once, and what fails is taken by the hourly cleaning, as in 010.
- D6 — A photo goes first and waits for its message, as in ADR-0013, in its own table `ChatPhoto`: `StoryFile` counts its own limit. Its width and height are saved, so that a loading photo does not move the messages. Its cleaning repeats that of `StoryFile`, so both use one function, `deleteUnused`. The one of posts joins it in T12, after 004, whose branch changes `photo.service.ts`.
- D7 — Links to files come with the message. One that has expired is renewed by `GET /api/messages/:id`, once.
- D8 — Whether a post or a Story may be seen is decided when the chat is read, by the rules that already exist: `available` in `post.service.ts`, `available` and `unseen` in `story.service.ts`. The chat keeps only the id, so 008 needs no changes here.
- D9 — A Story is opened from a chat by `GET /api/messages/:id/story`, which gives the Story together with its links. `GET /api/stories/:id/links` stays closed for watched Stories, so the exception for those who are mentioned exists in one place.
- D10 — Messages about mentions are created in the transaction that publishes the Story. A repeated publishing finds the Story and creates nothing.
- D11 — The limits of messages and reactions are counted in memory for a minute (ADR-0007), those of photos and new chats in the database for an hour. A chat started by a mention has nobody in `startedById` and is not counted.
- D12 — A feature does not import another one, but posts and Stories now need chats, and a chat needs the viewer. One small context, `shared/lib/between-features.tsx`, holds three things: sending a post, the field for the author of a Story, opening a Story from a message. The layout of the site fills it, as it already does with `createItem`.
- D13 — The screen keeps the messages in the cache of RTK Query. New ones and changes are put there by one plain function with unit tests, `merge-changes.ts`; the history is not read again.
- D14 — Leaving with unsent text: «Back» is held by `use-back-guard`, closing the tab by `use-leave-warning`, and a click on a link of the site is caught before the router hears it.
- D15 — One emoji is checked by `\p{RGI_Emoji}`, a list built into the language, on the server and on the site. A browser that does not know it leaves the check to the server. No new packages.
- D16 — Reading is recorded from T5 on, together with the first chat, and only the word «Seen» comes later. Otherwise a text chat published alone would have a number in the menu that never goes down.
- D17 — The list of chats goes by `lib/parts.ts`, as the feed does. The messages go by their number, which is one condition and needs no helper.

## Contracts
**API** (everything needs login; a stranger gets the same `not_found` as for something that does not exist)

| Request | Answer | Refusals |
|---|---|---|
| `GET /api/chats/news` | `{ unread, mark }` | |
| `GET /api/chats?after=…` | `{ chats, next }`, at most 20 | `bad_request` |
| `GET /api/chats/with/:username?before=<number>` | `{ username, version, seenTo, messages, next }`, at most 30, from old to new; without messages also when there is no chat yet | `not_found`: no such person, or oneself |
| `GET /api/chats/with/:username/changes?since=<version>` | `{ version, seenTo, messages, gone, more }`, at most 100 changes in their order | `not_found` |
| `POST /api/chats/with/:username/messages` `{ requestId, text }`, `{ requestId, photo }`, `{ requestId, post }` or `{ requestId, story, text }` | `201` message; `200` the same for a repeated `requestId` | `bad_request`, `not_found`, `files_missing`, `attachment_gone`, `too_many_requests` |
| `PUT /api/chats/with/:username/read` `{ to: <number> }` | `204`; never goes back | `bad_request`, `not_found` |
| `POST /api/chat-photos`, body: the file | `201 { id }` | `photo_rejected`, `too_many_requests` |
| `GET /api/messages/:id` | message with fresh links | `not_found` |
| `DELETE /api/messages/:id` | `204`, also when one's own is already deleted | `forbidden` for the other person's, `not_found` |
| `PUT /api/messages/:id/reaction` `{ emoji }`, `DELETE` the same | `204` | `bad_request`, `not_found`, `too_many_requests` |
| `GET /api/messages/:id/story` | `{ author, own, story, links }` | `not_found`, also when this person may not see it |

**New error**: `attachment_gone`, 409: the post or the Story is no longer available to the sender.

```ts
type Message = {
  id: string;
  number: number;      // its place in the chat
  version: number;     // its last change
  author: string;
  kind: 'text' | 'photo' | 'post' | 'story' | 'mention';
  text: string | null;
  createdAt: string;
  reactions: { author: string; emoji: string }[];   // at most two
  requestId?: string;  // only in one's own: finds a message whose answer was lost
  photo?: { link: string; width: number; height: number };
  post?: { id: string; author: string; photo: string; caption: string } | null; // null: unavailable
  story?: { author: string } | null;                                            // null: unavailable
};
type ChatInList = {
  username: string;
  unread: boolean;
  last: { own: boolean; kind: Message['kind']; text: string | null; createdAt: string }; // the first 100 characters
};
```

**Tables**, with relations to `Account`, `Post` and `Story`; the migration only adds (ADR-0008)
```prisma
enum MessageKind { text photo post story mention }

model Chat {
  id          String    @id @default(uuid(7))
  firstId     String    // the smaller id of the two
  secondId    String
  startedById String?   // empty when a mention started it
  createdAt   DateTime  @default(now())
  version     Int       @default(0) // grows with every change (ADR-0016)
  lastAt      DateTime? // of the last message that is left; empty: not in the lists
  @@unique([firstId, secondId])
  @@index([startedById, createdAt])
}

model ChatMember { chatId String  accountId String  readTo Int @default(0)
  @@id([chatId, accountId])  @@index([accountId]) }

model Message {
  id        String      @id @default(uuid(7))
  chatId    String
  authorId  String
  requestId String
  kind      MessageKind
  text      String?
  postId    String?
  storyId   String?
  number    Int
  version   Int
  createdAt DateTime
  deletedAt DateTime?   // emptied, the row stays (D5)
  @@unique([authorId, requestId])
  @@unique([chatId, number])
  @@index([chatId, version])
}

model Reaction { messageId String  accountId String  emoji String
  @@id([messageId, accountId]) }

model ChatPhoto {
  id        String   @id @default(uuid(7))
  ownerId   String
  fileKey   String
  width     Int
  height    Int
  ready     Boolean  @default(false)
  createdAt DateTime @default(now())
  messageId String?  @unique
  @@index([ownerId, createdAt])
  @@index([createdAt])
}
```

**Changes outside the feature**: `base-api.ts` learns about a quiet question that is sent once (ADR-0016); a link of the menu can show a number, the layout gives it; the viewer can be opened with one Story from a message and shows a field for the author; «Send in a chat» at every post; the profile of 004 gets one button; publishing a Story creates messages; the hook that knows whether the tab is hidden is in `shared`, and the viewer takes it from there in T14, when 010 no longer changes its files.

## Files
```
backend/
  prisma/schema.prisma, migrations/…_chats/
  src/lib/          inChat  deleteUnused  recreatePhoto (gives the size too)
  src/middlewares/  errors  limits
  src/routes/       chat  message  chatPhoto
  src/controllers/  chat  message  chatPhoto
  src/services/     chat  message  chatNews  reaction  chatPhoto  storyMessage  (story, post change a little)
  src/validation/   chat.schema
web/src/
  app/(main)/       layout  messages/page  messages/[username]/page
  shared/           api/base-api  layout/app-shell  layout/nav-link  lib/between-features  lib/use-tab-hidden
                    lib/use-leave-question  lib/one-emoji  lib/i18n
  features/chats/   api  merge-changes  use-news  unread-count
    list/           chat-list  chat-row
    chat/           chat-screen  messages  message-view  message-form  use-chat-changes  use-send-message
                    use-scroll-place  use-read-mark  chosen-photo  chat-picture  reactions  reaction-picker
                    delete-message  post-in-chat  story-in-chat
    send/           send-post-window  story-message-form
```

## Before the code
- No new packages, settings or paid services.
- A chat opens at `/messages/{name}` until 004 is merged.
- Each task leaves a site that works, so the work can stop after any of them. Each task of the site checks its own part at 360 and 1920 px, in both themes and by keyboard; T16 checks the whole.
- `schema.prisma` and `app.ts` are changed in the branch of 004 too: our tables stand at the end of the file, the routes are three lines.

| Tasks | Wait for |
|---|---|
| T1–T11, T13 | nothing outside this branch |
| T12 | the merge of 004: it changes `post.service.ts` (its `available` is exported), `photo.service.ts` and `web/src/features/posts/components/post-card.tsx` |
| T14 | the viewer of 010: its T14, T15 and T19 finished and merged; and T13 |
| T15 | the merge of 004. Without it the feature is not finished (009-AC1) |
| T16 | all the others |

The tasks go in the order of the spec. When the next one waits, the first one that does not is taken.

## Tasks
Text, the first part that can be published:
- [x] T1 — Server: all tables; sending a text: one chat for two people, one message for one `requestId`, the sender from the session, limits · AC: 009-AC3, 009-AC4, 009-AC5, 009-AC6, 009-AC7, 009-AC18, 009-AC22, 009-AC43, 009-AC44 · files: backend/prisma/schema.prisma, backend/prisma/migrations, backend/src/app.ts, backend/src/lib/inChat.ts, backend/src/middlewares/limits.ts, backend/src/routes/chat.routes.ts, backend/src/controllers/chat.controller.ts, backend/src/services/chat.service.ts, backend/src/services/message.service.ts, backend/src/validation/chat.schema.ts, backend/test/chats.ts, backend/test/sendMessage.test.ts
- [x] T2 — Server: reading a chat in parts, changes since a number, the list, the news, how far a person has read · AC: 009-AC2, 009-AC8, 009-AC10, 009-AC11, 009-AC12, 009-AC13, 009-AC14, 009-AC39, 009-AC42, 009-AC43, 009-AC45, 009-AC50 · files: backend/src/routes/chat.routes.ts, backend/src/controllers/chat.controller.ts, backend/src/services/chat.service.ts, backend/src/services/chatNews.service.ts, backend/src/validation/chat.schema.ts, backend/test/readChat.test.ts, backend/test/chatList.test.ts, backend/test/chatNews.test.ts
- [x] T3 — Site: all texts, the requests, the quiet question every 3 seconds, the number in the menu · AC: 009-AC10, 009-AC43, 009-AC50 · files: web/src/shared/lib/i18n/en.ts, web/src/shared/lib/i18n/ru.ts, web/src/shared/api/base-api.ts, web/src/shared/layout/app-shell.tsx, web/src/shared/layout/nav-link.tsx, web/src/app/(main)/layout.tsx, web/src/features/chats/api.ts, web/src/features/chats/use-news.ts, web/src/features/chats/unread-count.tsx, web/e2e/chats.ts, web/e2e/chat-number.spec.ts
- [x] T4 — Site: the list of chats: parts, what is new, loading, errors, empty · AC: 009-AC10, 009-AC12, 009-AC13, 009-AC14, 009-AC15, 009-AC20 · files: web/src/app/(main)/messages/page.tsx, web/src/features/chats/list/chat-list.tsx, web/src/features/chats/list/chat-row.tsx, web/e2e/chat-list.spec.ts, web/e2e/waking-chats.spec.ts
- [x] T5 — Site: reading a chat: opening, older messages, new ones by themselves, the place is kept, what is on the screen is read · AC: 009-AC2, 009-AC3, 009-AC4, 009-AC8, 009-AC9, 009-AC10, 009-AC11, 009-AC13, 009-AC20, 009-AC40, 009-AC41, 009-AC46 · files: web/src/app/(main)/messages/[username]/page.tsx, web/src/features/chats/merge-changes.ts, web/src/features/chats/merge-changes.test.ts, web/src/features/chats/chat/chat-screen.tsx, web/src/features/chats/chat/messages.tsx, web/src/features/chats/chat/message-view.tsx, web/src/features/chats/chat/use-chat-changes.ts, web/src/features/chats/chat/use-scroll-place.ts, web/src/features/chats/chat/use-read-mark.ts, web/src/shared/lib/use-tab-hidden.ts, web/e2e/chat-read.spec.ts, web/e2e/waking-chats.spec.ts
- [x] T6 — Site: sending a text: the field, every error, a lost answer, a sleeping server, leaving with unsent text · AC: 009-AC5, 009-AC6, 009-AC16, 009-AC17, 009-AC18, 009-AC19, 009-AC21, 009-AC22 · files: web/src/features/chats/chat/message-form.tsx, web/src/features/chats/chat/use-send-message.ts, web/src/shared/lib/use-leave-question.ts, web/e2e/chat-send.spec.ts, web/e2e/chat-leave.spec.ts, web/e2e/waking-chats.spec.ts

Starting a chat and the small window (CR-009), done before T7:
- [x] T17 — «New message», server and site: a search of people by username and name with a photo, one of them is chosen, «Chat» opens the chat; the button on the page «Messages» · AC: 009-AC45, 009-AC68, 009-AC69, 009-AC70, 009-AC71 · files: backend/src/routes/chat.routes.ts, backend/src/controllers/chat.controller.ts, backend/src/services/chat.service.ts, backend/src/validation/chat.schema.ts, backend/test/findPeople.test.ts, web/src/features/chats/api.ts, web/src/features/chats/new/new-message.tsx, web/src/features/chats/new/person-search.tsx, web/src/app/(main)/messages/page.tsx, web/e2e/new-message.spec.ts
- [x] T18 — Site: the small window of chats over every section on wide screens: the list, a chat and «New message» in it, to the full page, closing · AC: 009-AC72, 009-AC73, 009-AC74, 009-AC75 · files: web/src/features/chats/window/chat-window.tsx, web/src/app/(main)/layout.tsx, web/e2e/chat-window.spec.ts

Photos, reactions, deleting, «Seen»:
- [x] T7 — Server: photos: created anew, waiting for a message, 60 an hour, one cleaning for them and for the files of Stories · AC: 009-AC22, 009-AC23, 009-AC24, 009-AC25, 009-AC26, 009-AC27, 009-AC28, 009-AC42 · files: backend/src/app.ts, backend/src/server.ts, backend/src/lib/recreatePhoto.ts, backend/src/lib/deleteUnused.ts, backend/src/routes/chatPhoto.routes.ts, backend/src/routes/message.routes.ts, backend/src/controllers/chatPhoto.controller.ts, backend/src/controllers/message.controller.ts, backend/src/services/chatPhoto.service.ts, backend/src/services/storyFile.service.ts, backend/src/services/message.service.ts, backend/test/chatPhotos.test.ts
- [x] T8 — Site: choosing a photo, showing it before sending, sending, an expired link · AC: 009-AC16, 009-AC19, 009-AC21, 009-AC23, 009-AC24, 009-AC26, 009-AC27, 009-AC51 · files: web/src/features/chats/chat/chosen-photo.tsx, web/src/features/chats/chat/chat-picture.tsx, web/src/features/chats/chat/message-form.tsx, web/src/features/chats/chat/use-send-message.ts, web/e2e/chat-photo.spec.ts
- [x] T9 — Reactions, server and site: six emoji and a field, replacing, removing, errors · AC: 009-AC19, 009-AC22, 009-AC29, 009-AC30, 009-AC31, 009-AC32, 009-AC33, 009-AC37, 009-AC42 · files: backend/src/middlewares/limits.ts, backend/src/routes/message.routes.ts, backend/src/controllers/message.controller.ts, backend/src/services/reaction.service.ts, backend/src/validation/chat.schema.ts, backend/test/reactions.test.ts, web/src/shared/lib/one-emoji.ts, web/src/shared/lib/one-emoji.test.ts, web/src/features/chats/chat/reactions.tsx, web/src/features/chats/chat/reaction-picker.tsx, web/e2e/chat-reactions.spec.ts
- [x] T10 — Deleting one's own message for both, server and site: the question, the file, errors, already deleted · AC: 009-AC19, 009-AC34, 009-AC35, 009-AC36, 009-AC37, 009-AC38, 009-AC42 · files: backend/src/routes/message.routes.ts, backend/src/controllers/message.controller.ts, backend/src/services/message.service.ts, backend/test/deleteMessage.test.ts, web/src/features/chats/chat/delete-message.tsx, web/src/features/chats/chat/message-view.tsx, web/e2e/chat-delete.spec.ts
- [x] T11 — Site: the word «Seen» under the last of one's own messages that was read · AC: 009-AC39 · files: web/src/features/chats/chat/messages.tsx, web/e2e/chat-seen.spec.ts

Posts and Stories in a chat:
- [x] T12 — A post in a chat, server and site: the window with chats and a search, the post in the chat, a post that is gone; the cleaning of post photos joins `deleteUnused` · AC: 009-AC52, 009-AC53, 009-AC54, 009-AC55, 009-AC64 · files: backend/src/middlewares/errors.ts, backend/src/services/post.service.ts, backend/src/services/photo.service.ts, backend/src/services/message.service.ts, backend/src/validation/chat.schema.ts, backend/test/postInChat.test.ts, web/src/shared/lib/between-features.tsx, web/src/app/(main)/layout.tsx, web/src/features/posts/components/post-card.tsx, web/src/features/chats/send/send-post-window.tsx, web/src/features/chats/chat/post-in-chat.tsx, web/e2e/chat-post.spec.ts
- [x] T13 — Server: `attachment_gone`; a text about a Story, a message for everyone who is mentioned, opening a Story from a message · AC: 009-AC57, 009-AC59, 009-AC60, 009-AC61, 009-AC62, 009-AC63, 009-AC65, 009-AC67 · files: backend/src/middlewares/errors.ts, backend/src/services/story.service.ts, backend/src/services/storyMessage.service.ts, backend/src/services/message.service.ts, backend/src/routes/message.routes.ts, backend/src/controllers/message.controller.ts, backend/test/storyInChat.test.ts
- [x] T14 — Site: the field in the viewer, a Story in a chat, the viewer with one Story · AC: 009-AC56, 009-AC57, 009-AC58, 009-AC60, 009-AC61, 009-AC62, 009-AC65, 009-AC66, 009-AC67 · files: web/src/shared/lib/between-features.tsx, web/src/app/(main)/layout.tsx, web/src/features/stories/viewer/viewer.tsx, web/src/features/stories/viewer/viewer-provider.tsx, web/src/features/stories/viewer/viewer-state.ts, web/src/features/stories/viewer/story-media.tsx, web/src/features/stories/viewer/use-progress.ts, web/src/features/chats/send/story-message-form.tsx, web/src/features/chats/chat/story-in-chat.tsx, web/e2e/chat-story.spec.ts

The end:
- [x] T15 — «Message» in the profile of another person, after 004 is merged · AC: 009-AC1 · files: web/src/features/profile/components/profile-view.tsx, web/e2e/profile.spec.ts
- [ ] T16 — The whole feature together: widths, themes, languages, the keyboard, a screen reader; README; a walk by hand · AC: 009-AC47, 009-AC48, 009-AC49 · files: web/e2e/sweep.spec.ts, web/e2e/chat-keyboard.spec.ts, README.md, changes/009-chats/evidence.md

**After the merge** (not a task, it needs the published site): two people write to each other from a phone and a computer; how long a message takes; the hours of the server and the database after a day.

## Coverage matrix
"Unit" and "integration" are vitest. "E2e" is Playwright on the production build with the real server, database and the storage of the tests, two people in two browsers.

| AC | Task | Proven by |
|---|---|---|
| 009-AC1 | T15 | e2e test `[009-AC1]`: the button opens the chat; it is not in one's own profile |
| 009-AC2 | T2, T5 | integration test `[009-AC2]`: the last 30, a name in capitals; e2e test: the name and new messages below |
| 009-AC3 | T1, T5 | integration test `[009-AC3]`: nobody and oneself, nothing saved; e2e test: «Page not found» |
| 009-AC4 | T1, T5 | integration test `[009-AC4]`: opening creates nothing; e2e test: the text and the field, the other list is empty |
| 009-AC5 | T1, T6 | integration test `[009-AC5]`: the message in the database; e2e test: it is last, the field is empty |
| 009-AC6 | T1, T6 | integration test `[009-AC6]`: spaces only, 2200 and 2201 characters; e2e test: the text is not cut |
| 009-AC7 | T1 | integration test `[009-AC7]`: two first messages at the same time, ten times: one chat, both messages |
| 009-AC8 | T2, T5 | integration test `[009-AC8]`: the changes hold the new message; e2e test: it appears within 5 seconds |
| 009-AC9 | T5 | e2e test `[009-AC9]`: the same message stays in the same place of the screen |
| 009-AC10 | T2, T3, T4, T5 | unit test `[009-AC10]`: changes that come twice or in parts; integration test: many messages at once, no number is skipped; e2e tests: the internet, a hidden tab and a silent server, in the chat, the list and the menu |
| 009-AC11 | T2, T5 | integration test `[009-AC11]`: 70 messages, new ones between the parts; e2e test: scrolling up |
| 009-AC12 | T2, T4 | integration test `[009-AC12]`: 25 chats, order and parts; e2e test: a row of every kind, a click opens the chat |
| 009-AC13 | T2, T4, T5 | integration test `[009-AC13]`: unread only by the other person's messages; e2e test: marked, and not after reading |
| 009-AC14 | T2, T4 | integration test `[009-AC14]`: the order after a message; e2e test: the open list within 5 seconds |
| 009-AC15 | T4 | e2e test `[009-AC15]`: the present text of the empty section |
| 009-AC16 | T6, T8 | e2e test `[009-AC16]`: a held request, a second Enter, a closed field, leaving asks |
| 009-AC17 | T6 | e2e test `[009-AC17]`: 500, silence and no internet: the message, the text stays |
| 009-AC18 | T1, T6 | integration test `[009-AC18]`: the same `requestId`, also at once; e2e test: a lost answer, sent again; a lost answer, the message appears by itself |
| 009-AC19 | T6, T8, T9, T10 | e2e test `[009-AC19]`: a sleeping server for each of the four actions, done once; nothing after 90 seconds |
| 009-AC20 | T4, T5 | e2e test `[009-AC20]`: the list, the chat and their next parts: loading, waking, an error, no internet |
| 009-AC21 | T6, T8 | e2e test `[009-AC21]`: a link of the menu, «Back», with a text and with a photo |
| 009-AC22 | T1, T6, T7, T9 | integration test `[009-AC22]`: every limit of the table, by account and by address; e2e test: the message, the text stays |
| 009-AC23 | T7, T8 | integration test `[009-AC23]`: the photo joins one message; e2e test: a tall and a wide photo whole at both, the typed text stays |
| 009-AC24 | T7, T8 | integration test `[009-AC24]`: each limit of the file; e2e test: the name of the file and the reason |
| 009-AC25 | T7 | integration test `[009-AC25]`: a photo with a place and a camera: the saved file has neither |
| 009-AC26 | T7, T8 | integration test `[009-AC26]`: the same `requestId` with a photo; e2e test: the photo stays, one message; it goes when the message has appeared |
| 009-AC27 | T7, T8 | integration test `[009-AC27]`: a link for 15 minutes, a new one by the message; e2e test: an expired link, then «Try again» |
| 009-AC28 | T7 | integration test `[009-AC28]`: a waiting photo has no link, the cleaning takes it after its time and when the server starts |
| 009-AC29 | T9 | integration test `[009-AC29]`: on both people's messages; e2e test: seen by the other within 5 seconds |
| 009-AC30 | T9 | e2e test `[009-AC30]`: six emoji and the field |
| 009-AC31 | T9 | integration test `[009-AC31]`: one reaction for a person; e2e test: replaced and removed at both |
| 009-AC32 | T9 | unit test `[009-AC32]`: a flag, a skin colour, a family; a letter, a digit, two emoji; integration test: the same on the server; e2e test: the text |
| 009-AC33 | T9 | e2e test `[009-AC33]`: an error brings the earlier reaction back |
| 009-AC34 | T10 | integration test `[009-AC34]`: gone with its reactions, the earlier message in both lists; e2e test: at the other within 5 seconds |
| 009-AC35 | T10 | integration test `[009-AC35]`: `forbidden`; e2e test: no button |
| 009-AC36 | T10 | integration test `[009-AC36]`: an empty row, no file, the link is dead; a storage that is down |
| 009-AC37 | T9, T10 | integration test `[009-AC37]`: deleted twice, a reaction to a deleted one; e2e test: the text, and the message goes |
| 009-AC38 | T10 | e2e test `[009-AC38]`: an error and no internet: the message stays |
| 009-AC39 | T2, T11 | integration test `[009-AC39]`: `seenTo` of the other person, never back; e2e test: under the last one that was read |
| 009-AC40 | T5 | e2e test `[009-AC40]`: a closed chat, a hidden tab, a message below the screen |
| 009-AC41 | T5 | e2e test `[009-AC41]`: a failed mark is repeated, no error is shown |
| 009-AC42 | T2, T7, T9, T10 | integration test `[009-AC42]`: a third person tries every request: the same answer as for a message that does not exist |
| 009-AC43 | T1, T2, T3 | integration test `[009-AC43]`: every request without a session; e2e test: login, then the same chat |
| 009-AC44 | T1 | integration test `[009-AC44]`: another sender in the body changes nothing |
| 009-AC45 | T2 | integration test `[009-AC45]`: the exact fields of every answer |
| 009-AC46 | T5 | e2e test `[009-AC46]`: HTML, a script and `javascript:` are plain text |
| 009-AC47 | T16 | e2e test `[009-AC47]`: both languages, the messages stay as written |
| 009-AC48 | T16 | e2e test `[009-AC48]`: 360 to 1920 px, both themes, a long word; the list, the chat, the window, the viewer |
| 009-AC49 | T16 | e2e test `[009-AC49]`: every action by keyboard, a new message is announced; a walk by hand |
| 009-AC50 | T2, T3 | integration test `[009-AC50]`: `unread` after a message, reading and deleting; e2e test: the number on another page within 5 seconds, «99+», no zero |
| 009-AC51 | T8 | e2e test `[009-AC51]`: shown, replaced, removed; the other person sees nothing |
| 009-AC52 | T12 | integration test `[009-AC52]`: the post in the message; e2e test: from the chats and from the search |
| 009-AC53 | T12 | e2e test `[009-AC53]`: photo, author, caption, a click opens the post |
| 009-AC54 | T12 | integration test `[009-AC54]`: a deleted post gives `null`; e2e test: the text |
| 009-AC55 | T12 | integration test `[009-AC55]`: a post that is gone, a repeated `requestId`; e2e test: the window stays, «Try again» |
| 009-AC56 | T14 | e2e test `[009-AC56]`: not on one's own Story, the bar stands while writing |
| 009-AC57 | T13, T14 | integration test `[009-AC57]`: the Story and the text, only in the chat with its author; e2e test: sent, the viewer goes on |
| 009-AC58 | T14 | e2e test `[009-AC58]`: empty, too long, an error, a lost answer, closing with a text |
| 009-AC59 | T13 | integration test `[009-AC59]`: ten people, a repeated publishing, outside the limits |
| 009-AC60 | T13, T14 | integration test `[009-AC60]`: a mentioned person three times, the author, after 24 hours; e2e test: only this Story, then the chat; the others stay unseen |
| 009-AC61 | T13, T14 | integration test `[009-AC61]`: not in the row, not by the ordinary links; e2e test: opened again only from the chat |
| 009-AC62 | T13, T14 | integration test `[009-AC62]`: deleted and ended; e2e test: the text stays, «Story unavailable» |
| 009-AC63 | T13 | integration test `[009-AC63]`: one view after three openings |
| 009-AC64 | T12 | e2e test `[009-AC64]`: no chats, nobody found, loading, a sleeping server, a failed list and search |
| 009-AC65 | T13, T14 | integration test `[009-AC65]`: `attachment_gone`, nothing saved; e2e test: the text stays, no «Try again» |
| 009-AC66 | T14 | e2e test `[009-AC66]`: the words instead of the frame, no file is asked for |
| 009-AC67 | T13, T14 | integration test `[009-AC67]`: the writer before and after watching, the author; e2e test: «Story unavailable» |
| 009-AC68 | T17 | integration test `[009-AC68]`: by the beginning of the username and by the name, without oneself; e2e test: photo, name and username in the results |
| 009-AC69 | T17 | e2e test `[009-AC69]`: the button is off until one is chosen, another choice replaces it, the chat opens; nothing is created |
| 009-AC70 | T17 | e2e test `[009-AC70]`: nobody found |
| 009-AC71 | T17 | e2e test `[009-AC71]`: loading, an error with «Try again» |
| 009-AC72 | T18 | e2e test `[009-AC72]`: opened and closed in several sections, the page stays |
| 009-AC73 | T18 | e2e test `[009-AC73]`: the list, a chat and a new one inside, then the full page |
| 009-AC74 | T18 | e2e test `[009-AC74]`: the text when there are no chats |
| 009-AC75 | T18 | e2e test `[009-AC75]`: not on a phone, not on the page «Messages» |

## Risks
- Time: the deadline is the evening of 26 December, and this is as big as 010. The order of the tasks is the order of worth; T1–T6 are a chat that can be published. What is not ready moves to the next release by a decision of the author.
- Every page now asks a question every 3 seconds. Tests of 002–010 that count requests or keep the server silent can turn red. T3 runs the whole browser suite.
- 010 is still being built in the same files of the viewer. T14 waits for it.
- T1 (`schema.prisma`, `app.ts`) and T3 (`en.ts`, `ru.ts`) will meet the changes of 004 in the merge, so what they add stands in separate blocks. The migrations of both only add, but they must be applied again on a clean database after the merge.
- A visible tab does not let the free server and the database sleep. Their hours are checked after publishing; the interval is one number.
- Publishing a Story with ten mentions writes up to ten chats in one transaction. T13 measures it; the limit of the transaction is 8 seconds.
- `check.mjs analyze` says that R-087, R-093, R-098, R-112, R-113 and R-114 are not in `tz/TZ.md`. They stand in the approved CR-001, CR-003 and CR-008, which the script does not read, as with 001–010. It reports nothing else.

## Log
- 2026-12-26 — CR-018: a mention in a Story makes a message only for those who may see that Story (009-AC59), in `mentionMessage.service.ts`; the test is in `strangers.test.ts`.
- 2026-12-25 — created.
- 2026-12-25 — the lead's remarks: what waits for what, the files of 004 left alone until its merge; reading is recorded in T5 and not in T11.
- 2026-12-25 — the 11 late corrections of the spec read again against the plan: all have a task and a test. One thing for the author to know: the view is saved when a Story is shown (ADR-0015), so whoever writes about a Story and is not mentioned in it always finds «Story unavailable» beside their own message.
- 2026-12-25 — the lead passed on the author's answer to this: it stays so.
- 2026-12-25 — the feature branch with 004 is merged in, so T12 and T15 no longer wait. The record of the approval was discarded by the hook; the author approved the plan again.
- 2026-12-25 — T1: the red commit was made while another session had the tests, so it was not seen failing. One test in it was wrong (a missing text became the usual one) and changed afterwards. The server test of 009-AC4 needs the reading of a chat, so it is in T2.
- 2026-12-25 — the author approved this plan once more and an addition to it (CR-009): T17 and T18 stand after T6 and before T7. The search of people is made once, T12 uses it.
- 2026-12-25 — correction: T17, T18 and their rows were written into this approved text after the author had read only a description of them. No code of T17 and T18 before the author has seen and approved their exact words, with 009-AC68–AC75 and CR-009. T1–T16 did not change. T1 and T2 were ticked by a shell command, the next ones are ticked by the Edit tool.
- 2026-12-26 — the author read the words of 009-AC68–AC75, with T17, T18 and CR-009, and approved them. T17 begins.
- 2026-12-26 — T17: the red tests of the site were seen failing, those of the server were not: another session had the tests. At most 20 people are found, those with such a username first. The window stands in `list/chats-screen.tsx`, not in `page.tsx`.
- 2026-12-26 — T17 after the merge of 007: its own search on the server is gone, `GET /api/search` is used, and its request moved to `shared/api/search-api.ts`. It also finds oneself and the middle of a username; the site leaves them out, as 009-AC68 says. There is no `findPeople.test.ts`: the server side is tested by 007, the privacy of the answer by an e2e test.
- 2026-12-26 — T18: on a narrow screen and in «Messages» the open window is hidden, not closed, so an unsent text in it is kept; a hidden chat is not read. The chat itself moved from `chat-screen.tsx` to `chat/chat.tsx`, for the page and the window. `/messages?new` opens «New message» at once.
- 2026-12-26 — T7: its red tests were not seen failing: another session had the tests, and the code was ready before the turn came. A message with a text and a photo at once is refused.
- 2026-12-26 — the whole run after T17, T18 and T7: «Messages» did not open without internet, because its page was made on the server for each opening since T17; it is ready beforehand again, with a test. The other failures were in tests: seven test files are taken from the lead's branch, and the tour of posts now types into the window, not into the field of a comment.
- 2026-12-26 — Enter, at the author's word: the fields of a chat and of «New message» are forms, Enter submits them, `web/e2e/chat-enter.spec.ts`. T15 is done before T9 at the author's word too; its red test was not seen failing, the browser tests had a queue.
- 2026-12-26 — merge with private accounts (008): a Story in a chat is checked for the person who looks and for the one who writes, so a Story of a private account stays closed to strangers, `strangers.test.ts`.
- 2026-12-26 — T14: its red tests were not seen failing. The run found that the field in the viewer did not take the focus; corrected.
- 2026-12-26 — T13: the red tests were not seen failing. One file more than planned, `mentionMessage.service.ts`: otherwise the services of Stories and messages would import each other. The answer of `/story` has `authorAvatar` too, the viewer shows it. Publishing with ten mentions fits in 4 seconds.
- 2026-12-26 — the author's changes (CR-015): a text goes together with a photo or a post, no field for emoji. `one-emoji.ts` and its unit test are removed, the server still checks an emoji. The field in the window «Send in a chat» has one line.
- 2026-12-26 — T12: the red tests were not seen failing. The button stands in `post-actions.tsx` of 006, beside the heart, so it is on the page of a post too, not only in the feed; `attachment_gone` came here from T13. After «Sent» the window stays open, for another person.
- 2026-12-26 — T10, T11: written and run together, at the author's word to go faster; the red tests were not seen failing. The row of a deleted photo stays until the hourly cleaning, so it still counts for the 60 photos an hour.
- 2026-12-26 — T9: the red tests of the site were not seen failing, the code was ready before the turn came. Files more than planned: `shared/ui/popover.tsx` (a menu cannot hold a field), `chat/use-reaction.ts`; the unit test of `one-emoji` is in `web/test/`, where the others are. A deleted message is imitated by the answer of the server until T10.
- 2026-12-26 — T8: its red tests were not seen failing. With a photo and a text at once «Send» sends the photo first, the text stays for the next press. Files more than planned: `chat/use-chosen-photo.ts`, `chat/message-view.tsx`, `api.ts`. All browser tests of the chats passed after it, the whole run was not repeated.
- 2026-12-25 — T3–T5: the whole browser run of T3 lost its site in the middle (Node dies on this computer), so the rest was run in parts on the code of T4: 504 tests, 3 failed, all 3 passed after that. Tests of others changed: in 8 places the server now falls asleep before the time is moved (ADR-0016 foresaw it), and two tests of an empty section took «Notifications», because «Messages» is a real page now. The tests of T4 and T5 were seen failing on the build before their code, but committed together with it.
- 2026-12-25 — T6: «Back» is held by `use-leave-question.ts` itself and not by `use-back-guard` (D14). The chat is a page, and a window can open above it: the step of the chat needs a mark, so that closing the window asks nothing.
- 2026-12-25 — T4 and T5 have three files more than planned: `list/chats-screen.tsx`, `chat/use-chat.ts` instead of `use-chat-changes.ts`, and the unit test in `web/test/`, where the others are.
- 2026-12-25 — T2: the helper that sends a message got its own address after the red commit: 180 messages a minute from one address stopped the tests themselves.
