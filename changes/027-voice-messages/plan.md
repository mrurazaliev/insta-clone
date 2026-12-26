---
status: approved
change: "027"
spec: changes/027-voice-messages/spec.md
created: 2026-12-26
---

# 027 — Plan

## Approach
A voice message goes the way of a photo in a chat: the file first, then the message with its id. The browser records and lets the person listen; nothing is sent before «Send». The server checks the file, writes it anew and keeps it in a table of its own. In the chat it is a bubble as in Instagram: a round button, the bars of the sound and the length (CR-018). No new package.

## Decisions
- D1 — The format of the recording is kept, the server copies only the sound into a new file (ADR-0017, proposed).
- D2 — A table `ChatVoice` beside `ChatPhoto`, not a common one: it has a length instead of a size, and its own limit an hour. The cleaning of unused files is the common `deleteUnused`.
- D3 — The recorder and its sending are a hook and a component of their own, `voice/`. `message-form.tsx` only shows it in place of the field, and asks before leaving through the question it already has.
- D4 — The recorder gives a piece every second, and the 5 minutes are counted from these pieces: a timer of a hidden tab is late, the recorder is not. The server lets 2 seconds more through.
- D5 — An ordinary `<audio>` that is not seen, a round button and 40 bars. An invisible `range` lies over the bars: it gives the place by mouse, finger and arrows, and its name to a screen reader. The same bubble is shown before sending. The one that plays is remembered in the module, the next one stops it.
- D6 — An expired link is renewed as for a photo: once, by `GET /api/messages/:id`.

## Contracts
- `POST /api/chat-voices`, the file as the body → `201 {id}`; `422 voice_rejected`, `429 too_many_requests`.
- `POST /api/chats/with/:username/messages` takes `{requestId, voice, bars}` and nothing else beside it, `bars` are 40 numbers from 0 to 100; `409 files_missing` when the file waited too long.
- A message: `kind: 'voice'`, `voice: {link, seconds, bars}`. In the list of chats: `kind: 'voice'`.
- Table `ChatVoice`: id, ownerId, fileKey, seconds, bars, ready, createdAt, messageId. Migration `20261226190000_voice_messages`.

## Files
See the tasks.

## Tasks
- [x] T1 — Server: the file of a voice message is checked and rebuilt, 60 an hour, unused ones are deleted · AC: 027-AC9, 027-AC16, 027-AC17 · files: backend/prisma/schema.prisma, backend/prisma/migrations/20261226190000_voice_messages/migration.sql, backend/src/lib/video/rebuildVoice.ts, backend/src/lib/video/rebuildVideo.ts, backend/src/services/chatVoice.service.ts, backend/src/controllers/chatVoice.controller.ts, backend/src/routes/chatVoice.routes.ts, backend/src/app.ts, backend/src/server.ts, backend/src/middlewares/errors.ts, backend/test/chatVoices.test.ts
- [x] T2 — Server: a message with a voice, its deletion with the file, who gets the link · AC: 027-AC7, 027-AC8, 027-AC9, 027-AC13 · files: backend/src/validation/chat.schema.ts, backend/src/services/message.service.ts, backend/test/chatVoices.test.ts
- [x] T3 — Site: recording, listening to it before sending, the errors of the microphone, leaving · AC: 027-AC1, 027-AC2, 027-AC3, 027-AC4, 027-AC5, 027-AC6, 027-AC15 · files: web/src/features/chats/voice/bars.ts, web/src/features/chats/voice/use-recorder.ts, web/src/features/chats/voice/voice-form.tsx, web/src/features/chats/chat/message-form.tsx, web/src/shared/lib/i18n/en.ts, web/src/shared/lib/i18n/ru.ts, web/test/bars.test.ts, web/e2e/chat-voice.spec.ts
- [x] T4 — Site: sending, the bubble in the chat, the list of chats · AC: 027-AC7, 027-AC8, 027-AC10, 027-AC11, 027-AC12, 027-AC13, 027-AC17 · files: web/src/features/chats/voice/use-send-voice.ts, web/src/features/chats/voice/voice-bubble.tsx, web/src/features/chats/chat/message-view.tsx, web/src/features/chats/list/chat-row.tsx, web/src/features/chats/api.ts, web/e2e/chat-voice.spec.ts
- [ ] T5 — The whole: the keyboard, widths, themes, languages, other browsers, evidence · AC: 027-AC14, 027-AC18 · files: web/e2e/chat-voice.spec.ts, changes/027-voice-messages/evidence.md

## Coverage matrix
"Server" is vitest with the database and the storage of the tests. "Browser" is Playwright with the false microphone of Chromium.

| AC | Task | Proven by |
|---|---|---|
| 027-AC1 | T3 | browser test `[027-AC1]` |
| 027-AC2 | T3 | browser test `[027-AC2]`: «Stop», and 5 minutes with pieces that come faster |
| 027-AC3 | T3 | browser test `[027-AC3]`: the microphone is off, the field is back |
| 027-AC4 | T3 | browser test `[027-AC4]`: refused, not found, in use, no `MediaRecorder` |
| 027-AC5 | T3 | browser test `[027-AC5]` |
| 027-AC6 | T3 | browser test `[027-AC6]`: the page and the small window |
| 027-AC7 | T2, T4 | server test and browser test `[027-AC7]`, two people |
| 027-AC8 | T2, T4 | server test `[027-AC8]`: the same request twice; browser test: an error, then again |
| 027-AC9 | T1, T2 | server test `[027-AC9]`: each wrong file, a voice with a text |
| 027-AC10 | T4 | browser test `[027-AC10]`: the bars fill, the place by a press and by arrows |
| 027-AC11 | T4 | browser test `[027-AC11]`: two voices |
| 027-AC12 | T4 | browser test `[027-AC12]`: one failure, then two |
| 027-AC13 | T2, T4 | server test `[027-AC13]`: the file is gone, a stranger gets nothing; browser test |
| 027-AC14 | T5 | browser test `[027-AC14]` |
| 027-AC15 | T3 | browser test `[027-AC15]`: the track ends by itself |
| 027-AC16 | T1 | server test `[027-AC16]`: extra parts of the file are not kept |
| 027-AC17 | T1, T4 | server test and browser test `[027-AC17]` |
| 027-AC18 | T5 | tests in Chromium; a walk by hand in Edge and Firefox; Safari only by the author on an Apple device |

## Risks
- Safari cannot be checked on this computer: the server test has a file with AAC as Safari makes it, the rest is seen only on an Apple device.

## Log
- 2026-12-26 — created.
- 2026-12-26 — CR-018, still a draft: up to 5 minutes, the look of Instagram. WAV is replaced by the format of the recording, after a trial in Chromium: recorded, rebuilt, played, moved through.
- 2026-12-26 — T1–T4: the tests were written together with the code and first run after it, they were not seen failing before. Files more than planned: `voice/voice-in-chat.tsx` (renews the link), `shared/lib/to-time.ts` (the calls show the time too). T3, T4 and the calls (028) share commits, so they are merged together. A recording also stops when the small window is hidden with it: an unseen microphone must not stay on. T5 is open for the other browsers.
