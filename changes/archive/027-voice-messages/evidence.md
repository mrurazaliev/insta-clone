---
status: done
change: "027"
---

# 027 — Evidence

"Server" is `backend/test/chatVoices.test.ts`, "browser" is `web/e2e/chat-voice.spec.ts` with the false microphone of Chromium.

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 027-AC1 | ✅ | browser `[027-AC1]` |
| 027-AC2 | ✅ | browser `[027-AC2]`: «Stop», and 5 minutes with pieces that come fifty times faster |
| 027-AC3 | ✅ | browser `[027-AC3]` |
| 027-AC4 | ✅ | browser `[027-AC4]` |
| 027-AC5 | ✅ | browser `[027-AC5]` |
| 027-AC6 | ✅ | browser `[027-AC6]`: the page and the small window |
| 027-AC7 | ✅ | server and browser `[027-AC7]`, two people |
| 027-AC8 | ✅ | server and browser `[027-AC8]` |
| 027-AC9 | ✅ | server `[027-AC9]` |
| 027-AC10 | ✅ | browser and unit `[027-AC10]`; [laptop](evidence/laptop-chat.png) |
| 027-AC11 | ✅ | browser `[027-AC11]` |
| 027-AC12 | ✅ | browser `[027-AC12]` |
| 027-AC13 | ✅ | server and browser `[027-AC13]` |
| 027-AC14 | ✅ | browser `[027-AC14]`; [phone](evidence/phone-ready.png) |
| 027-AC15 | ✅ | browser `[027-AC15]` |
| 027-AC16 | ✅ | server `[027-AC16]` |
| 027-AC17 | ✅ | server and browser `[027-AC17]` |
| 027-AC18 | ⚠️ | Chromium and Edge: all tests of `chat-voice`; the server test `[027-AC18]` also takes AAC in MP4, recorded by Chromium in the format Safari uses. Firefox and Safari: not checked |

## Checks (26 December 2026, at `23d551a`)
- [x] typecheck, lint and build; unit 164 (one timed out under load and passed alone)
- [x] server: the tests of the files that 027 touches; the migrations and the schema agree
- [x] browser: `chat-voice` and the chat tests beside it, together with the calls: 88 passed
- [x] Edge: all of `chat-voice`, and once more on the joined code `8ccd033`, there in Chromium too
- [x] by the user's own hand, 27 December 2026, passed on by the lead: they work; the devices were not named
- [x] the whole run of the lead on the joined code `4bd744f`: all browser tests of this feature passed, and server 1212 of 1212, unit 196 of 196; the code has not changed since
- [ ] Firefox, Safari: the open part of T5 of the plan
- [ ] review by the reviewers of `aw`

Node 24.15 stops by itself on this computer (code 3221226505) and takes the site with it, so the last runs used Node 24.24.

## Closed with a gap
027-AC18 stays ⚠️: Firefox and Safari were not checked. The user accepted this on 29 December 2026, asked whether to close the feature with this note: «Да, закрыть».
