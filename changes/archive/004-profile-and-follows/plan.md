---
status: approved
change: "004"
spec: changes/004-profile-and-follows/spec.md
created: 2026-12-25
---

# 004 — Plan

## Approach
Profiles, following, lists, the grid and the server part of the avatar are already on this branch. First their tests are run, so that we build on what works. Then the server gets the new order of the feed and the author's avatar in a post. After that the site: the avatar everywhere, its upload in the profile form, the link to the author, the login for guests. No new packages and no new tables.

## Decisions
- D1 — The feed has two groups: `mine` (people I follow and myself), then `rest`. The place in the feed gets the group: `<group>_<time>_<id>`. A part that ends the first group is filled up from the second one, so parts stay at 10 posts and the border causes neither gaps nor repeats (004-AC25). A page number would break when posts appear (plan 005, D4).
- D2 — After following or unfollowing nothing is changed in the feed by hand: Home asks the server again whenever it is opened (`refetchOnMountOrArgChange`), and the server knows the order (004-AC26).
- D3 — The avatar goes the way of ADR-0012: the browser checks the file with `readPhoto`, cuts the centred square with `cutPhoto` and sends a small JPEG; the server checks it and creates it anew. It is saved as soon as it is chosen, apart from name and bio, because `PUT /api/avatar` is a separate request. The text in the form stays.
- D4 — One component, `Avatar`, for the profile, the lists and posts. It keeps the link it was shown with until the link fails (plan 005, D9), then asks once for a new one through the profile of that person, then shows the placeholder.
- D5 — A post gets one more field, `authorAvatar`. `author` stays a username, so nothing that uses it changes.
- D6 — `proxy.ts` closes `/<username>`, `/<username>/followers` and `/<username>/following` for guests, as ADR-0006 asks. `favicon.ico`, `robots.txt` and `sitemap.xml` look like usernames and stay open. A guest who opens an unknown one-word address now sees the login, not «Page not found»: otherwise the answer would tell which usernames exist. Feature 008 opens profiles to guests.

No decision here needs a new ADR.

## Contracts
| Request | What changes |
|---|---|
| `GET /api/feed?after=…` | order by groups; `next` is `mine_<time>_<id>`, `rest_<time>_<id>` or `null`; a place without a group is `bad_request` |
| every answer with a post | `authorAvatar: string \| null`, a link for 15 minutes |
| `PUT /api/avatar`, body: the file | exists; refusals `photo_rejected` with `reason`, `service_unavailable`, `too_many_requests` |

On the site: `Profile` and the people of the lists get `avatar: string | null`; new requests `changeAvatar` (waits 60 seconds, as a photo) and `getNewAvatar`.

## Tasks
- [x] T1 — Run typecheck, lint and all tests of both packages on what is already built; repair what fails before going on · AC: 004-AC1, 004-AC2, 004-AC3, 004-AC4, 004-AC5, 004-AC6, 004-AC7, 004-AC8, 004-AC9, 004-AC10, 004-AC11, 004-AC12, 004-AC13, 004-AC14, 004-AC16, 004-AC17, 004-AC18 · files: backend/test/profile.test.ts, backend/test/follow.test.ts, backend/test/grid.test.ts, backend/test/avatar.test.ts, web/e2e/profile.spec.ts, web/e2e/follow.spec.ts, web/e2e/people.spec.ts, web/e2e/grid.spec.ts
- [x] T2 — Server: the feed in two groups; the test 005-AC36 gets the new order that spec 005 announced · AC: 004-AC24, 004-AC25, 004-AC26 · files: backend/src/services/post.service.ts, backend/src/validation/post.schema.ts, backend/test/feed.test.ts
- [x] T3 — `Avatar` with a photo in the profile and in the lists, a new link when the old one has expired · AC: 004-AC19, 004-AC23 · files: web/src/features/profile/api.ts, web/src/features/profile/components/avatar.tsx, web/src/features/profile/components/profile-header.tsx, web/src/features/profile/components/people-screen.tsx, web/e2e/avatar.spec.ts
- [x] T4 — Choosing and sending an avatar in the profile form: progress, waking up, reasons of a refusal, repeat, texts in two languages · AC: 004-AC20, 004-AC21, 004-AC22 · files: web/src/features/profile/api.ts, web/src/features/profile/components/avatar-field.tsx, web/src/features/profile/components/profile-form.tsx, web/src/features/posts/create/choose-photos.tsx, web/src/shared/lib/i18n/en.ts, web/src/shared/lib/i18n/ru.ts, web/e2e/avatar.spec.ts
- [x] T5 — The author of a post is a link to the profile, with a small avatar · AC: 004-AC19, 004-AC27 · files: backend/src/services/post.service.ts, backend/test/post.test.ts, web/src/features/posts/api.ts, web/src/features/posts/components/post-card.tsx, web/e2e/posts.ts, web/e2e/post.spec.ts
- [x] T6 — Home shows the new order after following and unfollowing · AC: 004-AC24, 004-AC26 · files: web/e2e/feed.spec.ts
- [x] T7 — Guests get the login on the pages of a person and come back after it · AC: 004-AC28 · files: web/src/proxy.ts, web/e2e/guest.spec.ts

After T7: all checks again, a walk through the site at 360 and 1280 px in both languages and themes with screenshots, `evidence.md`, the delta to `specs/`.

## Coverage matrix
| AC | Task | Proven by |
|---|---|---|
| 004-AC1 | T1 | tests `[004-AC1] …` in profile, grid (server and site) |
| 004-AC2 | T1 | tests `[004-AC2] …` in profile, follow |
| 004-AC3 | T1 | tests `[004-AC3] …` in profile, follow |
| 004-AC4 | T1 | tests `[004-AC4] …` in profile, follow (site) |
| 004-AC5 | T1 | tests `[004-AC5] …` in profile (server and site) |
| 004-AC6 | T1 | tests `[004-AC6] …` in profile (server and site) |
| 004-AC7 | T1 | test `[004-AC7] …` in profile (server) |
| 004-AC8 | T1 | test `[004-AC8] …` in profile (site) |
| 004-AC9 | T1 | tests `[004-AC9] …` in follow (server and site) |
| 004-AC10 | T1 | tests `[004-AC10] …` in follow (server) |
| 004-AC11 | T1 | tests `[004-AC11] …` in follow (server), people (site) |
| 004-AC12 | T1 | tests `[004-AC12] …` in profile, follow, people, grid (site) |
| 004-AC13 | T1 | tests `[004-AC13] …` in profile, follow, grid, avatar (server) |
| 004-AC14 | T1 | test `[004-AC14] …` in profile (server) |
| 004-AC16 | T1 | test `[004-AC16] …` in avatar (server) |
| 004-AC17 | T1 | tests `[004-AC17] …` in avatar (server) |
| 004-AC18 | T1 | test `[004-AC18] …` in avatar (server) |
| 004-AC19 | T3, T5 | tests `[004-AC19] the photo is in the profile, in the lists and next to the author, without it the placeholder` |
| 004-AC20 | T4 | test `[004-AC20] a chosen photo is seen at once and after a reload, the typed text stays` |
| 004-AC21 | T4 | tests `[004-AC21] a file that is not accepted or not sent says why, the old avatar stays, it can be repeated` |
| 004-AC22 | T4 | tests `[004-AC22] while it is sent no second one can be chosen` and `[004-AC22] waking up is said` |
| 004-AC23 | T3 | test `[004-AC23] an expired link is asked for once, then the placeholder` |
| 004-AC24 | T2, T6 | tests `[004-AC24] people I follow and myself first, then the rest, the newest first` (server and site) |
| 004-AC25 | T2 | tests `[004-AC25] parts neither repeat nor miss a post at the border of the groups` (server) |
| 004-AC26 | T2, T6 | tests `[004-AC26] following and unfollowing change the order` (server and site) |
| 004-AC27 | T5 | test `[004-AC27] the author opens the profile from the feed and from the page of a post` |
| 004-AC28 | T7 | test `[004-AC28] a guest gets the same login for a real and an invented person, and the page after login` |

## Risks
- Following somebody in another tab while Home is being scrolled can repeat or miss a post until Home is opened again. Inside one tab this cannot happen: to follow, a person leaves Home.
- The feed and the post card were made in 005 by the other developer, who may be changing them for 018. T2 and T5 stay small, and `main` is merged before the pull request.
- Every avatar link is new, so avatars are downloaded again on each visit (5 GB a month, ADR-0010). An avatar is at most 480 px, usually some tens of kilobytes.
- During an update the old site can send a place without a group to the new server for a few minutes: the next part shows an error, reloading helps.
- The `aw` plugin is not installed: its hooks and reviewers do not run, so the review of the other developer matters more.

## Log
- 2026-12-25 — created as a draft before the approval of the spec.
- 2026-12-25 — approved by Habiba together with the spec.
- 2026-12-25 — conditions of the other developer: files of posts change only where needed, `olderThan` and `cutPart` stay where they are. So `choose-photos.tsx` is not touched, `AvatarField` has its own file input; the tests of T5 and T6 are in `web/e2e/author.spec.ts`. Tests of 005 and 001 that relied on the old order or on a single link follow the new behaviour: `feed.spec.ts` (005-AC36), `edit-post.spec.ts` (005-AC57), `sweep.spec.ts`.
