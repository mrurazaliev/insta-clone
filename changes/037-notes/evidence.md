---
status: review
change: "037"
---

# 037 — Evidence

"Server" is `backend/test/notes.test.ts`, "corner" is `web/e2e/instants-corner.spec.ts`, "notes" is `web/e2e/notes.spec.ts`.

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 037-AC1 | ✅ | corner `[037-AC1]` |
| 037-AC2 | ✅ | corner `[037-AC2]`: two authors |
| 037-AC3 | ✅ | corner `[037-AC3]`; `instant-open.spec.ts` |
| 037-AC4 | ✅ | corner `[037-AC4]`: 12 chats, 1280 and 375 px, the requests, an open chat |
| 037-AC5 | ✅ | notes `[037-AC5]`; [phone](evidence/phone-row.png) |
| 037-AC6 | ✅ | notes `[037-AC6]`, with a melody `note-music.spec.ts`; [laptop](evidence/laptop-new.png) |
| 037-AC7 | ✅ | server and notes `[037-AC7]` |
| 037-AC8 | ✅ | server `[037-AC8]` |
| 037-AC9 | ✅ | notes `[037-AC9]` |
| 037-AC10 | ✅ | server and notes `[037-AC10]` |
| 037-AC11 | ✅ | notes `[037-AC11]`; [laptop](evidence/laptop-profile.png) |
| 037-AC12 | ✅ | `note-music.spec.ts` `[037-AC12]`; [phone](evidence/phone-music.png) |
| 037-AC13 | ✅ | server and `note-music.spec.ts` `[037-AC13]`: one at a time, only when pressed; all 15 real files are there, under 10 MB, and stand in the credits |
| 037-AC14 | ✅ | server `[037-AC14]`; an unknown melody is refused |
| 037-AC15 | ✅ | notes `[037-AC15]` |
| 037-AC16 | ✅ | notes and corner `[037-AC16]`, `note-music.spec.ts` |

## Checks (27 December 2026)
- [x] typecheck, lint, build; unit 195
- [x] server: 87 of 87 in six files (notes, sendMessage, messageRequests, deleteMessage, chatList, readChat), and with openInstant and sendInstant 71 of 71 at `004344c`; the migrations and the schema agree
- [x] browser: 258 of 261 of all chats, Instants, notes, profile, menu; the three were old tests that took the row of notes for a chat or caught a late answer, repaired, then 56 of 56 with them
- [x] read by another agent, which found four faults: the second of two same answers was not sent; a list that was not loaded looked like «no note»; the window went away together with the note that was being answered; the cloud of a profile was too low for a finger. Each is repaired and has a test (`28a3806`); browser 42 of 42 on the joined code with the Reels
- [x] the notes with music, on the joined code `566de59`: server 10 of 10, browser 14 of 14
- [ ] the melodies were not listened to by a person
- [ ] the whole run on the joined code: by the lead
- [ ] a walk by hand, on a phone too; review by the reviewers of `aw`
