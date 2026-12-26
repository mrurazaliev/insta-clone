---
status: approved
change: "008"
spec: changes/008-private-account/spec.md
created: 2026-12-26
---

# 008 — Plan

## Approach

An account gets a yes-or-no field, a waiting request gets a table of its own. Who may see an account's things is one condition, and the two existing `available` of posts and Stories take it in. Every route already goes through them, so the server is closed in one step. Then come the requests, then the site.

## Decisions

- D1 — `FollowRequest` is a separate table. A row of `Follow` still means «approved», so the feed, the tray, the numbers and the lists stay as they are.
- D2 — `lib/openTo.ts` holds the one condition: the account is not private, or it is mine, or I follow it. `available` of posts becomes a function, `available(viewerId)`, and so does the one of Stories. Whatever still uses the old constant (Reels, reposts, posts in chats) does not compile until it says who is looking.
- D3 — Posts and Stories of a private account are `not_found`, as if they did not exist. The grid and the lists are `forbidden`: the profile is seen anyway, there is nothing to hide.
- D4 — Following, making private and making public lock the row of the followed account (`lockAccount`). A request cannot slip in while the account is being opened (008-AC3).
- D5 — The number of posts in a profile counts all that are not deleted, whoever looks (R-011).
- D6 — The site does not ask for the grid and the lists of a closed profile. The answers to changes are the new profile, as now, so the button and the numbers change at once.
- D7 — `isPrivate` in `PATCH /api/profiles` is optional: the published site goes on working while the server is already new.

- D8 — The requests are a component of their own, `FollowRequests`, on the page «Notifications»: 017 puts its list under it. It says how many wait, and with none the page shows what it shows now.
- D9 — One message to a private account (008-AC22): a check beside `openChat`, asked once in `sendMessage`. It counts deleted messages too. 031 replaces it.

## Contracts

| Request | What it does |
|---|---|
| every answer with a profile | gets `isPrivate` and `requested` |
| `PATCH /api/profiles` | takes `isPrivate?: boolean` |
| `PUT /api/profiles/:username/follow` | a private account: makes a request |
| `DELETE /api/profiles/:username/follow` | takes back the subscription or the request |
| `GET /api/profiles/:username/posts`, `/followers`, `/following` | `forbidden` for a stranger |
| `GET /api/follow-requests?after=…` | `{ count, people, next }`, my requests and how many there are, the newest first, 20 in a part |
| `PUT /api/follow-requests/:username` | approves; `not_found` when it was taken back |
| `DELETE /api/follow-requests/:username` | declines; again changes nothing |
| `DELETE /api/followers/:username` | takes a follower away; again changes nothing |
| `POST /api/chats/:username/messages` | a second message of a stranger to a private account: 403 `reply_awaited` |

Migration `20261226160000_private_accounts`: `Account.isPrivate` with `false` by default, the table `FollowRequest` (`id`, `followerId`, `followedId`, unique pair, index by `followedId, id`). Nothing existing is rewritten. No packages.

## Tasks

- [x] T1 — Server: the field, the table and the one rule for posts, comments, likes, the grid, the lists, the feed, Explore · AC: 008-AC12, 008-AC13, 008-AC14, 008-AC16, 008-AC17 · files: backend/prisma/schema.prisma, backend/prisma/migrations/20261226160000_private_accounts/migration.sql, backend/src/lib/openTo.ts, backend/src/services/post.service.ts, backend/src/services/postLike.service.ts, backend/src/services/postComment.service.ts, backend/src/services/commentLike.service.ts, backend/src/services/profile.service.ts, backend/src/controllers/, backend/test/privatePosts.test.ts
- [x] T2 — Server: the same rule for Stories, their files, views, likes and comments · AC: 008-AC15, 008-AC16, 008-AC17 · files: backend/src/services/story.service.ts, backend/src/services/storyComment.service.ts, backend/src/services/storyView.service.ts, backend/test/privateStories.test.ts
- [x] T3 — Server: making private and public, asking, taking back, approving, declining, taking a follower away · AC: 008-AC1, 008-AC2, 008-AC3, 008-AC4, 008-AC5, 008-AC8, 008-AC9, 008-AC10, 008-AC11, 008-AC18, 008-AC19 · files: backend/src/services/follow.service.ts, backend/src/services/profile.service.ts, backend/src/services/recommendation.service.ts, backend/src/controllers/follow.controller.ts, backend/src/routes/follow.routes.ts, backend/src/validation/profile.schema.ts, backend/src/app.ts, backend/test/followRequests.test.ts
- [x] T4 — Site: the switch in the form, the closed profile, the button in three states · AC: 008-AC1, 008-AC4, 008-AC5, 008-AC6, 008-AC12, 008-AC18, 008-AC20 · files: web/src/features/profile/api.ts, web/src/features/profile/schema.ts, web/src/features/profile/components/, web/src/shared/lib/i18n/, web/e2e/private-account.spec.ts
- [x] T5 — Site: the list of requests, taking a follower away · AC: 008-AC7, 008-AC8, 008-AC9, 008-AC10, 008-AC11, 008-AC20, 008-AC21 · files: web/src/app/(main)/notifications/page.tsx, web/src/features/profile/components/follow-requests.tsx, web/src/features/profile/components/people-screen.tsx, web/src/shared/lib/i18n/, web/e2e/follow-requests.spec.ts
- [x] T6 — Reels under the same rule, when 012 is merged; a test that asks every route that gives posts, files or Stories as a stranger · AC: 008-AC13, 008-AC14, 008-AC15, 008-AC16 · files: backend/src/services/reel.service.ts, backend/test/strangers.test.ts
- [x] T8 — One message to a private account, on the server and in the chat; agreed with Agent 1, before T7 · AC: 008-AC22 · files: backend/src/services/chat.service.ts, backend/src/services/message.service.ts, backend/src/middlewares/errors.ts, backend/test/privateChat.test.ts, web/src/features/chats/, web/src/shared/lib/i18n/, web/e2e/private-account.spec.ts
- [ ] T7 — A walk on a phone and a computer, the runs, the evidence, the delta to `specs/` · AC: all · files: changes/008-private-account/evidence.md, specs/

T1 to T3 can be merged before the site: until somebody can make an account private, nothing changes for anybody.

## Coverage matrix

| AC | Task | Proven by |
|---|---|---|
| 008-AC1 | T3, T4 | server: the field changes only one's own account; site: the form |
| 008-AC2, 008-AC3 | T3 | server tests, one with a request sent at the same time as the opening |
| 008-AC4, 008-AC5 | T3, T4 | server: one row, the numbers stay; site: the button |
| 008-AC6 | T4 | site: the question, then the closed profile |
| 008-AC7 | T5 | site: the number, the order, the next part, the page without requests |
| 008-AC8, 008-AC9, 008-AC10, 008-AC11 | T3, T5 | server and site tests |
| 008-AC12 | T1, T4 | server: `forbidden` for the grid and both lists; site: the text |
| 008-AC13 | T1, T6 | server: a stranger's feed, Explore and Reels, parts stay full |
| 008-AC14 | T1, T6 | server: every route of a post, the answer equals the one for an invented id, the database unchanged |
| 008-AC15 | T2, T6 | server: every route of a Story, the same way |
| 008-AC16 | T1, T2, T6 | server: no answer to a stranger holds a file key of the private account |
| 008-AC17 | T1, T2 | server: the owner and a follower get everything |
| 008-AC18 | T3, T4 | server: search and recommendations; site: the button there |
| 008-AC19 | T3 | server: a third person approves, declines, reads, takes away |
| 008-AC20 | T4, T5 | site: a slow server, an error |
| 008-AC21 | T5 | widths 360 to 1920 px, both themes and languages, the keyboard |
| 008-AC22 | T8 | server: the second message, after a deleted one, two at once, after each kind of permission; site: the text stays |

A stranger is tested in four forms: never asked, waiting, declined, taken away.

## Risks

- Reels (012), reposts (014) and posts in chats (009) are written at the same time. The compiler finds each use of the old `available`; whoever merges second adds the viewer. T6 waits for 012.
- `profile.service.ts` and `en.ts`, `ru.ts` are changed by others too: following moves to a file of its own, texts stay in one block.
- The order of migrations: reposts must not take an earlier date than one that has already run on somebody's database.
- The condition adds one check of `Follow` to every query of posts. It uses the unique index of the pair.

## Log

- 2026-12-26 — created as a draft together with the spec.
- 2026-12-26 — the requests moved from the profile to «Notifications» (the question of the user).
- 2026-12-26 — approved by the user in chat, together with the spec. Their own answer to question 5 gave 008-AC22 and T8.
- 2026-12-26 — for T6, from the lead: a post sent in a chat (009 T12) is read by `toPostInChat`, which looks only at `deletedAt`. A stranger must get `null`, and sending such a post must be refused with `attachment_gone`; the compiler does not show this place. After T12 is in the joined branch.
- 2026-12-26 — T8 goes last, after the change of Agent 1 in the form of a chat is in the joined branch.
- 2026-12-26 — T1 to T3 done. Server without files.test.ts (it needs the keys of the storage): 751 of 764 passed in one run, during which the computer slept and was busy; the 13 others (photos, storyViews, tray) passed when their files ran alone.
- 2026-12-26 — T6 done after 9d23510 (Reels, posts in chats) was merged. `readPostInChat` asks for the post through `available`, message by message. Reposts (014) get the rule when they are merged. Server without files.test.ts and the test of T8: 846 of 846 in one run.
- 2026-12-26 — T4 and T5 done. Browser, 11 files: 99 passed, 4 failed, all in recommendations.spec.ts: they took the first real person, now sometimes a private account of another test. They got an open person of their own, the checks are the same; then these, the new ones and Reels twice each: 84 of 84.
- 2026-12-26 — T8 done on a708d73: `checkMayWrite` in `lib/mayWrite.ts`, one line in `sendMessage`. Server, 5 files around chats and strangers: 56 of 56; browser, 6 files: 49 of 49. A mention (009 T13) is a row in the chat, so it counts as a message of its author; the spec does not name it, the user was told.
