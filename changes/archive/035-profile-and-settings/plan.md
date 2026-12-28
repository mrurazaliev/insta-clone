---
status: approved
change: "035"
spec: changes/035-profile-and-settings/spec.md
created: 2026-12-27
---

# 035 — Plan

## Approach

Six small tasks, each a commit that can be merged alone. First the website on the server, then the page of settings with what exists already, then the look of the profile that leads there.

## Decisions

- D1 — The addresses are `/settings`, `/settings/privacy`, `/settings/close-friends`, `/settings/look`. The list stands in the layout of `/settings`. `/settings` itself holds the editing of the profile, and below 768 px only the list; the editing has `/settings/profile` there. CSS decides by width, no redirect and no reading of the width in code. The name `settings` is already reserved, so no account can have it.
- D2 — The form of the profile becomes a page. It gets the profile by the query without a name, as the section «Profile» does. The question before leaving is the ready `useLeaveQuestion`; `Cancel` goes, the menu leads away.
- D3 — The route that saves the profile takes any part of it: `name`, `bio`, `website`, `isPrivate`, at least one. So the switch of privacy does not send an old name over a new one.
- D4 — The website is a column of text with an empty default. The server adds `https://`, takes only `http` and `https` by `new URL`, without a name and a password in the address, and keeps the clean text. The site has the same rule in its schema. The link has `rel="noopener noreferrer nofollow"`.
- D5 — Choosing and sending a photo moves out of `AvatarField` into a hook, used by the card in the settings and by the photo in the profile.
- D6 — Language, theme and logging out are the ready `useMoreMenu`, `LanguageOptions` and `ThemeOptions`; their files are not changed (033 works there). If they do not fit a page, the page gets radio buttons of its own over the same hook.
- D7 — `/anna/close-friends` stays as an address: the owner goes on to the settings, another person sees «not found» as before (015-AC3).
- D8 — The row of the first steps scrolls by CSS; the arrow is a button that scrolls by the width of the row and is hidden from the screen reader, for the keyboard goes through the cards anyway.

## Contracts

| Route | What |
|---|---|
| the change of my profile | any of `name`, `bio`, `website`, `isPrivate`; an empty change is refused with 400 |
| every profile in an answer | gets `website`, `''` when there is none |

Migration `20261227010000_website`: `Account.website`, text, default `''`. Existing rows stay as they are.

## Tasks

- [x] T1 — The website on the server, and saving any part of a profile · AC: 035-AC15, 035-AC16 · files: backend/prisma/, backend/src/validation/profile.schema.ts, backend/src/services/profile.service.ts, backend/test/website.test.ts
- [x] T2 — The page of settings with the list; close friends, language and theme in it · AC: 035-AC6, 035-AC7, 035-AC12, 035-AC13, 035-AC14 · files: web/src/app/(main)/settings/, web/src/features/settings/, web/src/features/instants/components/close-friends-screen.tsx, web/src/app/(main)/[username]/close-friends/page.tsx, web/src/proxy.ts, web/src/shared/lib/i18n/, web/e2e/settings.spec.ts, web/e2e/close-friends.spec.ts
- [x] T3 — Editing the profile in the settings, with the website · AC: 035-AC8, 035-AC9, 035-AC10, 035-AC15, 035-AC16 · files: web/src/features/profile/, web/src/features/settings/, web/e2e/settings-profile.spec.ts, web/e2e/profile.spec.ts, web/e2e/avatar.spec.ts
- [x] T4 — The private account in the settings · AC: 035-AC11 · files: web/src/features/settings/, web/e2e/settings-privacy.spec.ts, web/e2e/private-account.spec.ts, web/e2e/follow-requests.spec.ts
- [x] T5 — The look of the profile: the photo with the camera, the gear, the buttons, the tabs, the cards of the first steps · AC: 035-AC1, 035-AC2, 035-AC3, 035-AC4, 035-AC5 · files: web/src/features/profile/components/, web/src/features/reposts/components/profile-tabs.tsx, web/e2e/profile-like-sample.spec.ts, web/e2e/profile-look.spec.ts, web/e2e/first-steps.spec.ts, web/e2e/closer-look.spec.ts
- [x] T6 — A walk on a phone and a computer, the evidence, the descriptions · AC: 035-AC17 · files: web/e2e/settings.spec.ts, web/e2e/zz-look.spec.ts, changes/035-profile-and-settings/evidence.md, specs/

## Proof

- Server: `[035-ACn]` in `backend/test/website.test.ts` and the ready `profile.test.ts`.
- Browser: the files above and every file that opens the form of the profile or close friends. The whole run is the lead's.
- Tests of 004, 008, 015, 026 and 032 follow the new way to the form; what they check stays.

## Risks

- 033 and 034 may bring migrations too: the lead joins them in the order of their dates.
- `shared/layout` belongs to 033: only imports, no edits.

## Log

- 2026-12-27 — written after the approval of the spec.
- 2026-12-27 — approved: the user in the chat, «Утверждаю оба», on CR-022 and this plan.
- 2026-12-27 — T2 to T5 are in one commit: the form left the profile and came to the settings at once.
- 2026-12-27 — The camera is not shown on my photo while I have Stories: a press opens them then (035-AC3), and the camera would promise something else.
- 2026-12-27 — First browser run: 92 of 98. Five tests knew the earlier look, the sixth pressed the arrow during its own scrolling. At the end of the row the arrow now goes back to the beginning.
- 2026-12-27 — T6 completed: the five files requested for the last correction and the affected close-friends file were run separately with one worker. 49 functional tests passed; the separate picture run passed too. Both languages, both themes and 375 px are covered in settings. The phone link of a close friend is at least 44 px high. Pictures were refreshed at 375 and 1440 px; evidence is ready for review. Real phones, Safari, Firefox and the whole suite remain for later verification.
