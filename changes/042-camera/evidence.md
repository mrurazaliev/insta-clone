---
status: review
change: "042"
---

# 042 — Evidence

"Browser" is `web/e2e/camera.spec.ts` with the false camera of Chromium.

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 042-AC1 | ✅ | browser `[042-AC1]`: the page and the small window; [phone](evidence/phone-chat.png) |
| 042-AC2 | ✅ | browser `[042-AC2]`; `instant-send.spec.ts` `[015-AC5]` on a phone |
| 042-AC3 | ✅ | browser `[042-AC3]` with a touch screen: the camera of the device is asked for. On a real phone not tried yet |
| 042-AC4 | ✅ | browser `[042-AC4]`: only the camera, no microphone |
| 042-AC5 | ✅ | browser `[042-AC5]`: in a chat and as an Instant, the other person gets it; [laptop](evidence/laptop-taken.png) |
| 042-AC6 | ✅ | browser `[042-AC6]`: cross, Escape, «Back», closed while the browser asks, above another window |
| 042-AC7 | ✅ | browser `[042-AC7]`: refused, not found, in use, unplugged, an old browser |
| 042-AC8 | ✅ | browser `[042-AC8]`: 360 to 1920 px, themes, languages, the keyboard |

Leaving for another page while the window is open has no test of its own: the window covers the page, and the camera goes off with it as in the ways above.

## Checks (27 December 2026)
- [x] typecheck, lint, build; unit 196
- [x] browser: 109 of 110 with Instants, chats, notes, sharing and other windows with «Back»; the one was the focus of «Take», repaired; then camera, chat-look, chat-send, chat-window 33 of 33
- [x] the server and the database did not change
- [ ] by hand on a real phone and with a real web camera
- [x] the whole run of the lead on the joined code `4bd744f`: all browser tests of this feature passed, and unit 196 of 196; the code has not changed since
