---
status: review
change: "026"
---

# 026 — Evidence

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 026-AC1 | ✅ | tests `[026-AC1]` in web/e2e/profile-look.spec.ts; screenshot [phone](evidence/phone.png) |
| 026-AC2 | ✅ | tests `[026-AC2]` in web/e2e/profile-look.spec.ts, web/test/plural.test.ts |
| 026-AC3 | ✅ | tests `[026-AC3]` in web/e2e/profile-look.spec.ts; screenshot [computer](evidence/computer.png) |
| 026-AC4 | ✅ | tests `[026-AC4]` in web/e2e/profile-look.spec.ts; screenshot [longest texts at 360 px](evidence/longest-texts.png) |
| 026-AC5 | ✅ | tests `[026-AC5]` in web/e2e/profile-look.spec.ts |
| 026-AC6 | ✅ | tests `[026-AC6]` in web/e2e/profile-look.spec.ts |
| 026-AC7 | ✅ | tests `[026-AC7]` in web/e2e/profile-look.spec.ts |
| 026-AC8 | ✅ | tests `[026-AC8]` in backend/test/profileStories.test.ts; the exact list of fields in backend/test/profile.test.ts |
| 026-AC9 | ✅ | tests `[026-AC9]` in web/e2e/profile-look.spec.ts |
| 026-AC10 | ✅ | tests `[026-AC10]` in web/e2e/profile-look.spec.ts |

## Runs
- Browser, files of the profile and of Stories: 241 passed, 2 failed. A long name without spaces pushed the page wide at 768 px (026-AC4), repaired. A test of 010 pressed on a sticker to turn over, which 026-AC9 has changed.
- After the repairs (c1d7705), those two files with the row, the look of Stories and the sweep of all screens: 86 of 86.
- Server, files of the profile, subscriptions and avatar: 26 of 26. Unit tests of the site 161. Types and lint clean.

## Not proven
- The browser tests were written before the code but were not seen red: one run was made for all tasks. The tests of the server and of the word forms were red first.
- With one's own eyes only the header was looked at, in the light theme, with made-up data. The sticker and the dark theme were checked by tests only.

## The joined code (4bd744f, quoted from the common run of 28 December 2026)
- [x] the server: 1212 of 1212, without `files.test.ts`, which needs the keys of the real storage
- [x] unit tests of the site: 196 of 196
- [x] the browser: 1271 of 1277; the 6 that failed passed when repeated. All 11 tests with an id of 026 are green.

## Changed since by other features
- AC3: in one's own profile «View archive» stands beside «Edit profile», both of one width (040). The test checks this.
- AC6: one's own photo without Stories is changed by a press (035). Another person's does nothing, as before.
