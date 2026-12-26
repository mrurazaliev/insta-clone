---
status: approved
change: "028"
spec: changes/028-calls/spec.md
created: 2026-12-26
---

# 028 — Plan

## Approach
The browsers of the two people connect to each other, the server only passes one description each way and remembers who is in a call. A ringing call comes with the answer of the question every tab already asks. On the site one provider in the layout holds the call, so it lives through moving between pages. «Missed call» is an ordinary message of a new kind. No new package.

## Decisions
- D1 — WebRTC, the addresses in one piece, calls in the memory of the server (ADR-0018, proposed).
- D2 — One sweep a second looks through the calls: it ends one that has rung for 30 seconds, and one whose tab has been silent for 15 seconds. A closing tab also says so at once.
- D3 — A call ends once: whoever ends a ringing one decides whether «Missed call» is written. Declined and busy write nothing.
- D4 — Who calls a person that is calling them at this moment gets that call back as an incoming one.
- D5 — The first description of an answer wins, the other tab gets `409 call_over`.
- D6 — Features do not import each other: `startCall` and `noticeCall` go through `between-features.tsx`.
- D7 — A call follows the same rule as a message: `startCall` asks `checkMayWrite`, so a stranger who may not write to a private account (008) may not call it either.

## Contracts
- `POST /api/calls` `{username, video, offer}` → `201 Call`; `409 busy`, `404 not_found` (no chat), `429`.
- `GET /api/calls/:id` → `Call`: `{id, peer, own, video, state: 'ringing' | 'answered' | 'ended', end?: 'missed' | 'declined' | 'over', offer, answer}`. Asking is also the sign that the tab is alive.
- `POST /api/calls/:id/answer` `{answer}` → `204`; `409 call_over`.
- `DELETE /api/calls/:id` → `204`: declines, cancels or hangs up, by who asks and when.
- `GET /api/chats/news` gets `call: {id, peer, video} | null`.
- Kinds of a message `missed_call`, `missed_video_call`. Migration `20261226200000_missed_calls`.
- An ended call is remembered for a minute, so that both tabs learn how it ended.

## Files
See the tasks.

## Tasks
- [x] T1 — Server: starting, answering, declining and ending a call, busy, the limits, only for its two people · AC: 028-AC1, 028-AC3, 028-AC4, 028-AC6, 028-AC11, 028-AC13, 028-AC14 · files: backend/src/services/call.service.ts, backend/src/controllers/call.controller.ts, backend/src/routes/call.routes.ts, backend/src/validation/call.schema.ts, backend/src/middlewares/limits.ts, backend/src/middlewares/errors.ts, backend/src/services/chatNews.service.ts, backend/src/app.ts, backend/src/server.ts, backend/test/calls.test.ts
- [x] T2 — «Missed call», server and site · AC: 028-AC5 · files: backend/prisma/schema.prisma, backend/prisma/migrations/20261226200000_missed_calls/migration.sql, backend/src/services/call.service.ts, backend/test/calls.test.ts, web/src/features/chats/api.ts, web/src/features/chats/chat/message-view.tsx, web/src/features/chats/list/chat-row.tsx, web/src/shared/lib/i18n/en.ts, web/src/shared/lib/i18n/ru.ts
- [x] T3 — Site: calling, the incoming call on every page, answering and the conversation with a voice · AC: 028-AC1, 028-AC2, 028-AC3, 028-AC4, 028-AC5, 028-AC6, 028-AC10, 028-AC13 · files: web/src/features/calls/api.ts, web/src/features/calls/connection.ts, web/src/features/calls/use-call.ts, web/src/features/calls/call-provider.tsx, web/src/features/calls/call-window.tsx, web/src/features/calls/incoming-call.tsx, web/src/shared/lib/between-features.tsx, web/src/app/(main)/layout.tsx, web/src/features/chats/unread-count.tsx, web/src/features/chats/chat/chat-screen.tsx, web/e2e/calls.spec.ts
- [x] T4 — Site: video, switching the microphone and the camera off and on · AC: 028-AC2, 028-AC9 · files: web/src/features/calls/call-window.tsx, web/src/features/calls/use-call.ts, web/e2e/calls.spec.ts
- [x] T5 — Site: what goes wrong: no connection, a lost one, no access, no internet, a sleeping server · AC: 028-AC7, 028-AC8, 028-AC14 · files: web/src/features/calls/use-call.ts, web/src/features/calls/connection.ts, web/e2e/calls.spec.ts
- [x] T6 — The whole: the keyboard, widths, themes, languages, README, evidence · AC: 028-AC12 · files: web/e2e/calls.spec.ts, README.md, changes/028-calls/evidence.md

- [x] T7 — A missed call in «Notifications», after 017 is merged; calls do not wait for it · AC: 028-AC15 · files: backend/src/services/notification.service.ts, backend/test/notifications.test.ts, web/src/features/notifications/, web/e2e/notifications.spec.ts

## Coverage matrix
"Server" is vitest with the database. "Browser" is Playwright: two people in two browsers with the false camera and microphone of Chromium, connected inside this computer.

| AC | Task | Proven by |
|---|---|---|
| 028-AC1 | T1, T3 | server test and browser test `[028-AC1]` |
| 028-AC2 | T3, T4 | browser test `[028-AC2]`: sound arrives, the picture moves |
| 028-AC3 | T1, T3 | browser test `[028-AC3]`: «Hang up» and a closed tab; the tracks are stopped |
| 028-AC4 | T1, T3 | server test and browser test `[028-AC4]` |
| 028-AC5 | T2, T3 | server test `[028-AC5]`: 30 seconds with a moved clock, cancelled; one message; browser test |
| 028-AC6 | T1, T3 | server test and browser test `[028-AC6]` |
| 028-AC7 | T5 | browser test `[028-AC7]`: a connection that never comes, and one that is lost |
| 028-AC8 | T5 | browser test `[028-AC8]`: every cause, for both sides |
| 028-AC9 | T4 | browser test `[028-AC9]`: the other side gets silence and a black picture |
| 028-AC10 | T3 | browser test `[028-AC10]`: another page, a hidden tab |
| 028-AC11 | T1 | server test `[028-AC11]`: a stranger, no chat, the limits, a private account that may not be written to |
| 028-AC12 | T6 | browser test `[028-AC12]` |
| 028-AC13 | T1, T3 | browser test `[028-AC13]`: two tabs of one person |
| 028-AC14 | T1, T5 | server test and browser test `[028-AC14]` |
| 028-AC15 | T7 | server test and browser test `[028-AC15]` |

## Risks
- A call between two real networks cannot be shown by the tests: the author and another person try it on the published site.
- Two browsers in one test are slower and less steady than the other tests: `calls.spec.ts` runs with one worker.
- If the evening is too short, T1–T3 already give calls with a voice, and T4 adds the picture.

## Log
- 2026-12-26 — created.
- 2026-12-26 — CR-018, still a draft: T7, a line about a missed call. 017 counts its lines from what people did and has no table of them, so the line comes from the message «Missed call» and goes with it.
- 2026-12-26 — approved by Habiba in the project thread (T1 to T6); T7 confirmed by Dev 1, whose message Habiba forwarded. Taken by Dev 2.
- 2026-12-26 — T1 to T7 done. Differences from the plan: `keepalive` tells the server about a closed tab; the callee's browser reaches the caller only after the server has taken its answer (a try that failed made the next one hang); calling the same person again replaces a call whose answer was lost; the buttons are in the page of a chat, not in the small window.
