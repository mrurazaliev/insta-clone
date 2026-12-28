---
status: approved
change: "026"
spec: changes/026-profile-look/spec.md
created: 2026-12-26
---

# 026 — Plan

## Approach

The profile header is laid out anew, its data stay. The server adds one yes-or-no field to the profile, the site draws the ring of the Stories row around the avatar and opens the viewer that exists already. In the viewer the sticker becomes a link.

## Decisions

- D1 — The word of a number is chosen by `Intl.PluralRules`, no package. A text holds its forms, one small function picks the form; other texts do not change.
- D2 — The ring moves out of `tray/circle.tsx` into a component of its own, used by the row and the profile.
- D3 — `useOpenStories(username)` without `fromRow` already means «nobody follows after them».
- D4 — The profile is asked for again when the viewer closes, so the ring is never guessed on the site.
- D5 — In the viewer the stickers lie above the press area and let presses through; only the sticker itself catches them. The viewer closes first (`leave`), then the profile opens: so «Back» leads to the page under the viewer.
- D6 — The button «Message» comes from 009 (Agent 1). Here it is only placed; until 009 is merged the row holds one button.

## Contracts

- `GET /api/profiles`, `GET /api/profiles/:username` and the answers to changes of a profile get `hasStories: boolean`: for others unseen active Stories, for oneself active ones. No tables, no migration, no packages.

## Tasks

- [x] T1 — Server: whether there are Stories to watch · AC: 026-AC8 · files: backend/src/services/profile.service.ts, backend/src/services/story.service.ts, backend/test/profile.test.ts
- [x] T2 — The header: name, numbers in one line, wide buttons · AC: 026-AC1, 026-AC2, 026-AC3, 026-AC4 · files: web/src/features/profile/components/profile-header.tsx, web/src/features/profile/components/profile-view.tsx, web/src/features/profile/components/follow-button.tsx, web/src/shared/lib/i18n/, web/e2e/profile-look.spec.ts
- [x] T3 — From the profile to the Stories · AC: 026-AC5, 026-AC6, 026-AC7 · files: web/src/features/profile/api.ts, web/src/features/profile/components/profile-header.tsx, web/src/features/stories/tray/circle.tsx, web/src/features/stories/ring.tsx, web/src/features/stories/viewer/viewer-provider.tsx, web/e2e/profile-look.spec.ts
- [x] T4 — From a sticker to the profile · AC: 026-AC9, 026-AC10 · files: web/src/features/stories/viewer/viewer.tsx, web/src/features/stories/viewer/story-media.tsx, web/src/features/stories/story-frame.tsx, web/e2e/profile-look.spec.ts
- [ ] T5 — The whole run and a look with one's own eyes on a phone and a computer · AC: all · files: changes/026-profile-look/evidence.md

## Coverage matrix

| AC | Task | Proven by |
|---|---|---|
| 026-AC8 | T1 | server tests: unseen, seen, ended, one's own; the answer has no other field about Stories |
| 026-AC1, 026-AC2, 026-AC3 | T2 | `e2e/profile-look.spec.ts`: positions, texts for 1, 2 and 5 in both languages |
| 026-AC4 | T2 | widths 360 to 1920 px with the longest texts, both themes |
| 026-AC5, 026-AC6, 026-AC7 | T3 | `e2e/profile-look.spec.ts` |
| 026-AC9, 026-AC10 | T4 | `e2e/profile-look.spec.ts`: a press, Enter, «Back» |

## Risks

- Tests of 004 look for the numbers and their words as they are now. Their search changes, what they check does not.
- 009 changes `profile-view.tsx` too, for the button «Message»: T2 is joined with it by hand.

## Log

- 2026-12-26 — created.
- 2026-12-26 — approved by the user in chat, together with the spec.
- 2026-12-26 — T3, differs from D4: the profile is asked for again after each Story that was seen or deleted (a tag of RTK Query), not when the viewer closes. A view can reach the server after the viewer has closed, and the ring would stay. So `web/src/shared/api/base-api.ts` and `web/src/features/stories/api.ts` change too.
- 2026-12-26 — T1 and T2 got test files of their own: `backend/test/profileStories.test.ts`, `web/test/plural.test.ts`.
- 2026-12-26 — T4: `web/e2e/viewer.spec.ts` [010-AC23] turned the Story over with a press on a sticker. 026-AC9 changes that, so the test turns over with «Next».
