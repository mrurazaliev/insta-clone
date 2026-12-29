---
status: done
change: "016"
---

# 016 — Evidence

## Evidence

| AC | Status | Evidence |
|---|---|---|
| 016-AC1 | ✅ | tests `[016-AC1]`: server `backend/test/archive.test.ts`, browser `web/e2e/archive.spec.ts` |
| 016-AC2 | ✅ | tests `[016-AC2]`: server `backend/test/archive.test.ts` |
| 016-AC3 | ✅ | tests `[016-AC3]`: browser `web/e2e/archive.spec.ts` |
| 016-AC4 | ✅ | tests `[016-AC4]`: server `backend/test/archive.test.ts` |
| 016-AC5 | ✅ | tests `[016-AC5]`: server `backend/test/archive.test.ts`, browser `web/e2e/archive.spec.ts` |
| 016-AC6 | ✅ | tests `[016-AC6]`: server `backend/test/archive.test.ts`, browser `web/e2e/archive.spec.ts` |
| 016-AC7 | ✅ | tests `[016-AC7]`: server `backend/test/archive.test.ts` |
| 016-AC8 | ✅ | tests `[016-AC8]`: server `backend/test/archive.test.ts` |
| 016-AC9 | ✅ | tests `[016-AC9]`: server `backend/test/archive.test.ts` |
| 016-AC26 | ✅ | tests `[016-AC26]`: server `backend/test/archive.test.ts`, browser `web/e2e/archive.spec.ts`, unit `web/test/archive-slides.test.ts` |
| 016-AC27 | ✅ | tests `[016-AC27]`: server `backend/test/archive.test.ts`, browser `web/e2e/archive.spec.ts`, unit `web/test/place-by-date.test.ts` |
| 016-AC28 | ✅ | tests `[016-AC28]`: server `backend/test/archive.test.ts` |
| 016-AC29 | ✅ | tests `[016-AC29]`: browser `web/e2e/archive.spec.ts` |
| 016-AC30 | ✅ | tests `[016-AC30]`: server `backend/test/archive.test.ts` |
| 016-AC31 | ✅ | tests `[016-AC31]`: server `backend/test/archive.test.ts` |
| 016-AC10 | ✅ | tests `[016-AC10]`: server `backend/test/highlights.test.ts`, browser `web/e2e/highlights.spec.ts` |
| 016-AC11 | ✅ | tests `[016-AC11]`: server `backend/test/highlights.test.ts`, browser `web/e2e/highlights.spec.ts` |
| 016-AC12 | ✅ | tests `[016-AC12]`: server `backend/test/highlights.test.ts`, browser `web/e2e/highlights.spec.ts` |
| 016-AC13 | ✅ | tests `[016-AC13]`: server `backend/test/highlights.test.ts`, browser `web/e2e/highlights.spec.ts` |
| 016-AC14 | ✅ | tests `[016-AC14]`: server `backend/test/highlights.test.ts` |
| 016-AC15 | ✅ | tests `[016-AC15]`: server `backend/test/highlights.test.ts`, browser `web/e2e/highlights.spec.ts` |
| 016-AC16 | ✅ | tests `[016-AC16]`: server `backend/test/highlights.test.ts`, browser `web/e2e/highlights.spec.ts` |
| 016-AC17 | ✅ | tests `[016-AC17]`: browser `web/e2e/highlights.spec.ts` |
| 016-AC18 | ✅ | tests `[016-AC18]`: server `backend/test/highlights.test.ts` |
| 016-AC19 | ✅ | tests `[016-AC19]`: server `backend/test/highlights.test.ts` |
| 016-AC32 | ✅ | tests `[016-AC32]`: server `backend/test/highlights.test.ts` |
| 016-AC33 | ✅ | tests `[016-AC33]`: server `backend/test/highlights.test.ts`, server `backend/test/storyComments.test.ts`, browser `web/e2e/ended-story.spec.ts` |
| 016-AC34 | ✅ | tests `[016-AC34]`: server `backend/test/highlights.test.ts`, server `backend/test/storyViews.test.ts`, browser `web/e2e/ended-story.spec.ts` |
| 016-AC35 | ✅ | tests `[016-AC35]`: server `backend/test/highlights.test.ts` |
| 016-AC36 | ✅ | tests `[016-AC36]`: server `backend/test/highlights.test.ts` |
| 016-AC37 | ✅ | tests `[016-AC37]`: server `backend/test/highlights.test.ts` |
| 016-AC38 | ✅ | tests `[016-AC38]`: server `backend/test/highlights.test.ts` |
| 016-AC39 | ✅ | tests `[016-AC39]`: server `backend/test/highlights.test.ts` |
| 016-AC40 | ✅ | tests `[016-AC40]`: browser `web/e2e/archive.spec.ts`, browser `web/e2e/highlights.spec.ts` |
| 016-AC41 | ✅ | tests `[016-AC41]`: server `backend/test/highlights.test.ts` |
| 016-AC42 | ✅ | tests `[016-AC42]`: server `backend/test/highlights.test.ts` |
| 016-AC20 | ✅ | tests `[016-AC20]`: server `backend/test/archiveFiles.test.ts` |
| 016-AC21 | ✅ | tests `[016-AC21]`: browser `web/e2e/archive.spec.ts` |
| 016-AC22 | ✅ | tests `[016-AC22]`: browser `web/e2e/highlights.spec.ts` |
| 016-AC23 | ✅ | tests `[016-AC23]`: browser `web/e2e/highlights.spec.ts` |
| 016-AC24 | ✅ | tests `[016-AC24]`: browser `web/e2e/archive.spec.ts`, browser `web/e2e/highlights.spec.ts` |
| 016-AC25 | ✅ | tests `[016-AC25]`: browser `web/e2e/archive.spec.ts`, browser `web/e2e/highlights.spec.ts` |

## Checks (27 December 2026)
- [x] typecheck and lint of both packages, after the merge
- [x] server tests after the merge: 1128 of 1129. The one that failed, `[011-AC2]`, compared a link that is signed anew every second; repaired, three repeats passed
- [x] unit tests of the site: 195 of 195
- [x] browser tests `archive` and `highlights`, each three times: 46 of 51. The five failures were two tests: one looked for the answer before the question had closed, the other pressed the button of the row above. Both repaired, three repeats of the repaired tests passed

- [x] 28 December, the whole run on 4bd744f: server 1212 of 1212 without `files.test.ts`, unit 196 of 196; `archive` and `highlights` passed in the browser
- [x] 29 December, `ended-story.spec.ts` before the views were changed: 0 of 7, as it should be. On ca18e07 twice: 14 of 14
- [x] 29 December, the neighbouring browser files `highlights`, `archive`, `story-comments`, `story-likes`, `story-keyboard`, `viewer`, `viewer-once`, `chat-story`: 6 failed while the Wi-Fi of the computer was gone for 16 seconds (the log of Windows says so). The three files they stand in were run again whole: 58 of 58
- [x] 29 December, server tests of the archive, its files and voice messages: 28 of 28; typecheck of both packages, lint of the server and of the changed folders of the site
- [x] pictures at 360 px, archive and Highlights, light and dark: `evidence/`

## Not done
- `backend/test/files.test.ts`, which writes to the real storage
- the four review lenses: the lead has read the code

## Unsure about
- a real phone and other browsers than Chromium

## The joined code (f5e34f0, 29 December 2026, run by the lead)
Server 1216 of 1216 without `files.test.ts`, unit 196 of 196, browser 1285 of 1285 in Chromium; types and lint clean.
