---
status: review
change: "028"
---

# 028 — Evidence

"Server" is `backend/test/calls.test.ts`, "browser" is `web/e2e/calls.spec.ts`: two people in two browsers with a false camera and microphone, connected inside one computer.

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 028-AC1 | ✅ | server and browser `[028-AC1]` |
| 028-AC2 | ✅ | browser `[028-AC2]`: the sound comes, the pictures move |
| 028-AC3 | ✅ | server and browser `[028-AC3]`: «Hang up» and a closed tab |
| 028-AC4 | ✅ | server and browser `[028-AC4]` |
| 028-AC5 | ✅ | server and browser `[028-AC5]`: 30 seconds, and cancelled earlier |
| 028-AC6 | ✅ | server and browser `[028-AC6]` |
| 028-AC7 | ✅ | browser `[028-AC7]`: a connection that never comes, and a lost one |
| 028-AC8 | ✅ | browser `[028-AC8]` |
| 028-AC9 | ✅ | browser `[028-AC9]` |
| 028-AC10 | ✅ | browser `[028-AC10]`: other pages, a hidden tab |
| 028-AC11 | ✅ | server `[028-AC11]` |
| 028-AC12 | ✅ | browser `[028-AC12]`: the keyboard, widths, themes, languages |
| 028-AC13 | ✅ | server and browser `[028-AC13]`: two tabs of one person |
| 028-AC14 | ✅ | server and browser `[028-AC14]` |
| 028-AC15 | ✅ | server and browser `[028-AC15]` |

## Checks (26 December 2026)
- [x] typecheck, lint and build at `f181324`
- [x] server: `calls`, `chatNews`, `notificationsSeen` and the chat tests beside them; the migrations and the schema agree
- [x] browser at `1f5db16`: all of `calls` passed once; repeated 5 times, the sleeping server of 028-AC14 failed 3 times
- [x] browser with `f181324`, on the joined code `8ccd033`: all of `calls` and `chat-voice`
- [ ] Edge with `f181324`: 29 of 31; two tests of 028-AC14 failed one after the other while the computer was busy, and repeated alone they passed 18 of 18
- [x] by the user's own hand, 27 December 2026, passed on by the lead: calls with a voice and with video work; the devices and networks were not named
- [x] the whole run of the lead on the joined code `4bd744f`: all browser tests of this feature passed, and server 1212 of 1212; the code has not changed since
- [ ] a call between two real networks, by the author and another person on the published site
- [ ] Firefox, Safari; review by the reviewers of `aw`

What was found by repeating: the first start of the microphone takes up to 2.5 seconds in Edge that has just started, and the search of addresses together with the news could need more than the 5 seconds of 028-AC1. The search takes at most 1 second now. A call rings after about 4.5 seconds at worst, so on a very busy computer the limit of 5 can still be missed.

27 December 2026: in the whole run of the lead a second call right after the first was not seen in 8 seconds. The tab of the other person heard only after up to 3 seconds that the first call was over, and looked at the news only then, after up to 3 more. Now a new call in the news ends the old one at once. The test `[028-AC1]` for it failed 5 of 5 before; after it all 18 tests of the calls passed, and the one that had failed 10 of 10.
