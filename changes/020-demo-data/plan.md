---
status: approved
change: "020"
spec: changes/020-demo-data/spec.md
created: 2026-12-25
---

# 020 — Plan

## Approach

A script beside the server, `backend/demo/`, calls the services that the site itself uses. So files are made anew, and sizes and limits hold. People and texts are plain data in one file, the steps are in another. Before the first change the script checks where it is running.

## Decisions

- D1 — The script belongs to `backend/demo/`, not `src/`: the published build takes only `src`, so it never gets there.
- D2 — The accounts of the script are known by their email, `<username>@demo.invalid`. No real address can end like that. An account with the same username and another email stops the script.
- D3 — Every post has a fixed `requestId`. The script looks for it first, so a second run neither adds the post nor saves its photo again.
- D4 — A person gets Stories only when none of theirs can still be seen. That covers both a second run and fresh ones after 24 hours.
- D5 — Only the date of a post is written past the services: they always take the current time.
- D6 — The storage is known by its host. The host of `insta-clone-dev` stands in the script; it is no secret, every link to a photo contains it. The tests use the storage in memory at 127.0.0.1, which is allowed too.
- D7 — Chats can come later as one more step at the end of `demo.ts`.

- D8 — The published server is known by `NODE_ENV=production`, as now. There `checkPlace` asks for `DEMO_PASSWORD` instead of a local address, and the accounts get this password.
- D9 — `render.yaml` runs the command after `npm run migrate` and goes on when it fails. `DEMO_PASSWORD` has `generateValue: true`. The documentation of Render does not say plainly that a value is made for a service that exists already; if it is not, the command says so and the user types it in on Render.
- D10 — The pictures and the script are read from the repository during the build. `dist/` stays without them.
- D11 — The Reels are files too: `backend/demo/reels/<name>.mp4` and `.jpg`, 30 MB together at most. They are read once from the local `insta_clone` and `insta-clone-dev`, and only read. The script sends them through `saveReelVideo` and `saveReelCover`, so the server checks them again.
- D12 — Likes, comments, chats and reposts are data in a file of their own, `backend/demo/life.ts`; `people.ts` stays for people and what they publish.
- D13 — Every comment and message has a fixed `requestId` made from its place in `life.ts`, as posts have (D3). Likes, reposts and reactions are the same when they are repeated. So a second run adds only what is missing.
- D14 — The services write the time of now. After that the script moves the dates of what it has just added, and only of rows of its own accounts, as D5 does for posts. A comment, a like and a repost follow their post, an answer follows its comment, and `lastAt` of a chat follows its last message.
- D15 — A chat is marked as read only in the run that adds its last message. So a chat that somebody has read stays read.
- D16 — The services limit new chats (20 an hour for a person) and files; the plan of `life.ts` stays far below. The limits per minute belong to the routes and are not met here.

## Contracts

`npm --prefix backend run demo`. No new API, no change of tables, no new packages.

## Files

Create: `backend/demo/demo.ts` (the steps), `backend/demo/people.ts` (people, follows, texts), `backend/demo/checkPlace.ts` (where it may run), `backend/demo/pictures/` (31 for posts, 12 for Stories, `CREDITS.txt`, one small clip), `backend/test/demo.test.ts`.
Modify: `backend/package.json` (one script), `backend/tsconfig.json` (`demo` is type-checked), `README.md`.

## Tasks

- [x] T1 — Where the script may run: refuses a foreign database, a foreign storage, the published server · AC: 020-AC9 · files: backend/demo/checkPlace.ts, backend/test/demo.test.ts, backend/tsconfig.json
- [x] T2 — People with profiles, avatars and follows; posts with dates; a second and an interrupted run · AC: 020-AC1, 020-AC2, 020-AC4, 020-AC5, 020-AC7, 020-AC8 · files: backend/demo/demo.ts, backend/demo/people.ts, backend/demo/pictures/, backend/test/demo.test.ts
- [x] T3 — Stories with a mention, views, likes, comments, and a short video if Chromium can make one from a picture; the command and README · AC: 020-AC3, 020-AC5, 020-AC6 · files: backend/demo/demo.ts, backend/demo/people.ts, backend/demo/pictures/, backend/test/demo.test.ts, backend/package.json, README.md
- [x] T4 — The published site: its own password, the place, a failure that does not stop the publication, render.yaml and README · AC: 020-AC9, 020-AC10, 020-AC11, 020-AC12 · files: backend/demo/checkPlace.ts, backend/demo/demo.ts, backend/demo/run.ts, backend/package.json, render.yaml, README.md, backend/test/demo.test.ts, backend/test/demoSite.test.ts
- [x] T5 — Reels: the files, their authors, the step of the script · AC: 020-AC13, 020-AC17, 020-AC18 · files: backend/demo/reels/, backend/demo/pictures/CREDITS.txt, backend/demo/people.ts, backend/demo/demo.ts, backend/test/demoSite.test.ts
- [x] T6 — Likes, comments with answers, reposts and chats, with their dates; two runs by hand; README · AC: 020-AC14, 020-AC15, 020-AC16, 020-AC17, 020-AC18 · files: backend/demo/life.ts, backend/demo/demo.ts, backend/test/demoSite.test.ts, README.md
- [x] T7 — One Story with a post of somebody else (011) · AC: 020-AC19 · files: backend/demo/people.ts, backend/demo/demo.ts, backend/test/demoSite.test.ts

## Coverage matrix

| AC | Task | Proven by |
|---|---|---|
| 020-AC1, AC2, AC4, AC5, AC7, AC8 | T2 | tests `[020-ACn] …` on the test database and the storage in memory |
| 020-AC3, AC5, AC6 | T3 | the same; for AC6 the dates of the Stories are moved back by a day |
| 020-AC9 | T1 | tests with foreign addresses |
| 020-AC10, AC11, AC12 | T4 | tests of the place, the password and the ending of the command; render.yaml is read by eye, the first publication by its log |
| 020-AC13 to AC19 | T5, T6, T7 | tests on the test database through the API as a demo person sees it; a second run and one that was interrupted |

After T3: two runs by hand on `insta_clone_viewer_test`, never on `insta_clone`.

## Risks

- The pictures add about 6 MB to the repository.
- Whoever runs it needs the keys of `insta-clone-dev` in `backend/.env`; about 100 files go there.
- The limits are counted per person and hour. Each person has far fewer posts and Stories than that.

## Log

- 2026-12-25 — created.
- 2026-12-25 — the number 019 was already given to the recommendations, so this change became 020 after the approval. Nothing but the number was changed. The first commits still say 019.
- 2026-12-25 — T2: the tests of the site itself are in `backend/test/demoSite.test.ts`, apart from those of the place: they need the storage and the database. They remove the demo people afterwards, because other tests share the database.
- 2026-12-25 — T3: instead of D4, the script looks at every Story by itself: the end of its `requestId` tells the picture. Otherwise a run that stopped between two Stories of one person would never add the second. The command is `backend/demo/run.ts`. The clip was made with Chromium and `mediabunny` from `story-0104.jpg`: 6 seconds, 720 × 1280, no sound.
- 2026-12-25 — T3: after the red commit the test of AC6 got a check that there were Stories at all, without it it passed for nothing. The tests of AC7 and AC8 now clean up after a failure too.
- 2026-12-25 — Two runs of the command on `insta_clone_viewer_test` with the storage in memory: 12 people, 38 follows, 31 posts, 12 Stories, 87 files after both. Not tried: the real storage of `insta-clone-dev`, `npm run demo` with a `backend/.env`, the site in a browser with this data.
- 2026-12-26 — a draft of T4: the demo people on the published site, together with the change of the spec.
- 2026-12-26 — T4 approved by the user in chat, with the spec: «Согласен, утверждаю 020, описание и план».
- 2026-12-26 — T4: the tests of the demo files 24 of 24, types and lint clean. The command gets 10 minutes in the publication, so that a storage that hangs does not stop it. Not tried: the publication itself, and whether Render makes `DEMO_PASSWORD` for a service that exists already.
- 2026-12-26 — a draft of T5 and T6: Reels, likes, comments, reposts and chats, together with the second change of the spec.
- 2026-12-26 — T5 and T6 approved by the user in chat, with the spec and the reading of the Reels from the local database: «Утверждаю всё».
- 2026-12-26 — T5: three Reels of the six are taken, 15 MB together. The frames were looked at: in the concert, in Prague and in the one with the seagull people can be recognised.
- 2026-12-26 — T6: instead of D15, every run marks a chat as read up to the last message of the script, and in an unread chat up to the one before it. Reading never goes back, so a chat that somebody has read stays read, and an interrupted run is completed too.
- 2026-12-26 — T6: a deleted message is not sent again, a deleted post gets nothing more. A demo person who was made private by hand would stop the run at the first stranger's like; the publication goes on (020-AC12).
- 2026-12-26 — T6: the test of 020-AC4 now counts a repost of a followed person as theirs, as 014 says; the one of 020-AC2 counts posts without Reels.
- 2026-12-26 — two runs on a test database of its own with the storage in memory: 14.7 s and 2.6 s, the same number of rows in every table and the same versions of the chats after both. Not tried: the real storage, the publication, the site in a browser with this data.
- 2026-12-26 — T7: proposed by the lead, approved by the user in chat together with the local merge of the joined branch: «Да, влить и добавить». The Stories are now added after all posts, because one of them shows a post. Two runs on an empty test database: 11.2 s and 3.8 s, 13 Stories, nothing twice.
