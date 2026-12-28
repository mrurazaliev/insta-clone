---
status: approved
change: "042"
spec: changes/042-camera/spec.md
created: 2026-12-27
---

# 042 — Plan

## Approach
One shared component, `CameraButton`, for both places. Where the first pointer is a finger it is the button for files that opens the camera of the device, as the Instants have now. Elsewhere it opens a window with the picture of the web camera and gives back a `File`. From there everything is as with a chosen file: the same check, the same sending.

## Decisions
- D1 — The CSS condition `pointer: coarse` decides, as in 015: both buttons are there, one is hidden. So nothing jumps while the page loads.
- D2 — The photo is a JPEG drawn from the video at its own size, asked for as 1920 × 1080 at best. It is far below the limits of the server.
- D3 — The window is the `Dialog` of `shared/ui` with a step in the history (`useBackGuard`). It stands above the window of an Instant.
- D4 — The camera belongs to the window: it stops when the photo is taken, and when the window goes away for any reason. «Retake» asks for it again.

## Contracts
None: neither the server nor the database changes, and there is no new package.

## Files
See the tasks.

## Tasks
- [x] T1 — The shared button and the window of the web camera · AC: 042-AC3, 042-AC4, 042-AC5, 042-AC6, 042-AC7 · files: web/src/shared/ui/camera-button.tsx, web/src/shared/ui/camera-window.tsx, web/src/shared/lib/use-camera.ts, web/src/shared/lib/i18n/en.ts, web/src/shared/lib/i18n/ru.ts
- [x] T2 — In the field of a chat and in the window of an Instant · AC: 042-AC1, 042-AC2 · files: web/src/features/chats/chat/message-form.tsx, web/src/features/instants/components/send-instant.tsx, web/e2e/camera.spec.ts
- [x] T3 — The whole: widths, themes, languages, the keyboard, evidence · AC: 042-AC8 · files: web/e2e/camera.spec.ts, changes/042-camera/evidence.md

## Coverage matrix
"Browser" is Playwright with the false camera of Chromium.

| AC | Task | Proven by |
|---|---|---|
| 042-AC1 | T2 | browser test `[042-AC1]`: the page and the small window, with a text and without |
| 042-AC2 | T2 | browser test `[042-AC2]` |
| 042-AC3 | T1 | browser test `[042-AC3]` with a touch screen: the field for files asks for the camera; by hand on a phone |
| 042-AC4 | T1 | browser test `[042-AC4]`: only the camera is asked for, no microphone |
| 042-AC5 | T1, T2 | browser test `[042-AC5]`: in a chat and as an Instant, the other person gets it |
| 042-AC6 | T1 | browser test `[042-AC6]`: each way out, the track has ended |
| 042-AC7 | T1 | browser test `[042-AC7]`: every cause |
| 042-AC8 | T3 | browser test `[042-AC8]` |

## Risks
- The camera of a real phone cannot be shown by the tests: the author tries it by hand.
- A browser gives the camera only over https or on localhost; the published site has https.

## Log
- 2026-12-27 — created.
- 2026-12-27 — approved by the user in the chat, «Утверждаю 042».
- 2026-12-27 — T1–T3. One file more than planned: `use-back-guard.ts`. Two windows one above another both closed at one «Back»; now it closes only the last one, for every window of the site. The hint of the field of a chat stays in one line, there are four buttons beside it. The tests were written together with the code.
