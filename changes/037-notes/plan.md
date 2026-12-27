---
status: approved
change: "037"
spec: changes/037-notes/spec.md
created: 2026-12-27
---

# 037 — Plan

## Approach
T1 only moves the Instants and can be merged before the rest. A note is one row for a person, replaced by the next one; who may see it is decided when it is read, by one condition used everywhere. The site has a feature folder `notes` with the bubble, the window of a new note and the window of an open one; the chats and the profile only place them. Music comes last and nothing waits for it.

## Decisions
- D1 — Table `Note`: accountId (unique), id, requestId, text, songId, audience `mutual | close`, createdAt. Publishing replaces the row under `lockAccount`; the id is new each time, so an answer to the old note finds nothing. Old rows are deleted with the hourly cleaning.
- D2 — `lib/visibleNotes.ts` holds the only condition: younger than 24 hours, and mine, or of a mutual follower, or of somebody who has me among the close friends.
- D3 — An answer is a message of a new kind `note` with a copy of the words of the note: the note goes away after a day and the chat stays. It goes through `sendMessage`, with all its rules.
- D4 — Notes are read when the section or the profile opens and when the tab is shown again, like the Instants, not with the news every 3 seconds.
- D5 — The songs are files of the site, `web/public/music`, with one list `backend/src/songs.ts` of id, title, author, seconds, licence. Every author and licence stands in `web/public/music/CREDITS.txt`. No outside service, nothing about a person leaves the site.
- D6 — Windows are the `Dialog` of `shared/ui`, the emoji the picker of 034, the audience the radio buttons of the window of an Instant.
- D7 — The stack shows avatars. The viewer of 015 gets the list of authors and goes on to the next one.

## Contracts
- `GET /api/notes` → `{mine: Note | null, notes: Note[]}`, at most 50, the newest first. `GET /api/notes/:username` → `Note`, `404`.
- `Note`: `{id, username, name, avatar, text, song: {id, title, author, seconds} | null, audience?, createdAt}`; `audience` only in one's own.
- `PUT /api/notes` `{requestId, text?, song?, audience}` → `200 Note`; `400`, `429`. `DELETE /api/notes` → `204`.
- `GET /api/songs` → `{songs}`.
- `POST /api/chats/with/:username/messages` also takes `{requestId, note, text}`; `404 not_found` when the note is gone. A message of the kind `note` has `note: string`, the words or the title of the song.
- Migration `20261227100000_notes`.

## Files
See the tasks.

## Tasks
- [x] T1 — Instants in the corner of the column of chats · AC: 037-AC1, 037-AC2, 037-AC3, 037-AC4 · files: web/src/features/instants/components/instants-corner.tsx, web/src/features/instants/components/waiting-instants.tsx, web/src/features/instants/components/new-instant.tsx, web/src/features/instants/components/instant-viewer.tsx, web/src/features/chats/list/chats-column.tsx, web/e2e/instants.ts, web/e2e/instant-open.spec.ts, web/e2e/instant-send.spec.ts, web/e2e/instants-look.spec.ts, web/e2e/instants-corner.spec.ts
- [x] T2 — Server: publishing, reading, deleting a note, who sees it, the answer · AC: 037-AC7, 037-AC8, 037-AC10, 037-AC14 · files: backend/prisma/schema.prisma, backend/prisma/migrations/20261227100000_notes/migration.sql, backend/src/lib/visibleNotes.ts, backend/src/services/note.service.ts, backend/src/services/message.service.ts, backend/src/controllers/note.controller.ts, backend/src/routes/note.routes.ts, backend/src/validation/note.schema.ts, backend/src/validation/chat.schema.ts, backend/src/app.ts, backend/src/server.ts, backend/test/notes.test.ts
- [x] T3 — Site: the row over the chats, a new note, one's own note · AC: 037-AC5, 037-AC6, 037-AC7, 037-AC9, 037-AC15 · files: web/src/features/notes/api.ts, web/src/features/notes/components/note-bubble.tsx, web/src/features/notes/components/notes-row.tsx, web/src/features/notes/components/new-note.tsx, web/src/features/notes/components/open-note.tsx, web/src/features/chats/list/chats-column.tsx, web/src/shared/lib/i18n/en.ts, web/src/shared/lib/i18n/ru.ts, web/e2e/notes.spec.ts
- [x] T4 — Site: the answer in the chat, the bubble in the profile · AC: 037-AC10, 037-AC11 · files: web/src/features/notes/components/open-note.tsx, web/src/features/notes/components/profile-note.tsx, web/src/features/chats/api.ts, web/src/features/chats/chat/message-view.tsx, web/src/features/chats/list/chat-row.tsx, web/src/features/profile/components/profile-photo.tsx, web/e2e/notes.spec.ts
- [x] T5 — Music, after the author has seen the list of files and said yes to downloading them · AC: 037-AC12, 037-AC13 · files: backend/src/songs.ts, backend/src/routes/note.routes.ts, web/public/music/, web/src/features/notes/components/song-picker.tsx, web/src/features/notes/components/song-player.tsx, backend/test/notes.test.ts, web/e2e/note-music.spec.ts
- [x] T6 — The whole: widths, themes, languages, the keyboard, a phone, evidence · AC: 037-AC16 · files: web/e2e/notes.spec.ts, web/e2e/instants-corner.spec.ts, changes/037-notes/evidence.md

## Coverage matrix
"Server" is vitest with the database, "browser" is Playwright.

| AC | Task | Proven by |
|---|---|---|
| 037-AC1 | T1 | browser test `[037-AC1]` |
| 037-AC2 | T1 | browser test `[037-AC2]`: one author, several |
| 037-AC3 | T1 | browser test `[037-AC3]` |
| 037-AC4 | T1 | browser test `[037-AC4]`: a long list, 375 px, the requests |
| 037-AC5 | T3 | browser test `[037-AC5]` |
| 037-AC6 | T3 | browser test `[037-AC6]` |
| 037-AC7 | T2, T3 | server test `[037-AC7]`: replaced, a day later, the same request twice; browser test |
| 037-AC8 | T2 | server test `[037-AC8]`: each audience, a stranger, a follower only, no longer mutual |
| 037-AC9 | T3 | browser test `[037-AC9]` |
| 037-AC10 | T2, T4 | server test and browser test `[037-AC10]` |
| 037-AC11 | T4 | browser test `[037-AC11]` |
| 037-AC12 | T5 | browser test `[037-AC12]` |
| 037-AC13 | T5 | browser test `[037-AC13]` |
| 037-AC14 | T2, T5 | server test `[037-AC14]` |
| 037-AC15 | T3, T4 | browser test `[037-AC15]` |
| 037-AC16 | T6 | browser test `[037-AC16]` |

## Risks
- The profile photo is changed by others too: T4 adds one line there, after asking the lead.
- Music files make the site heavier: about 15 pieces of 30 seconds, together under 10 MB.

## Log
- 2026-12-27 — created.
- 2026-12-27 — approved by the user in the chat, «Утверждаю 037».
- 2026-12-27 — T1–T4. An answer to a note that is gone gets `409 attachment_gone`, as a Story or a post does, not `404`. New are `note-windows.tsx` and `instants-corner.tsx`; `waiting-instants.tsx` is gone. Until T5 the list of songs is empty and the window has no button for music. The tests were written together with the code.
- 2026-12-27 — T5, T6. The author said yes to the list of 15 melodies in the chat of the lead, who downloaded them. Each file is the loudest 30 seconds of the piece, AAC, 7 MB together; the whole files are not in git. The licence is CC BY, so `CREDITS.txt` names author, source and licence, and the list of melodies links to it.
