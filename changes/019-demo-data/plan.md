---
status: approved
change: "019"
spec: changes/019-demo-data/spec.md
created: 2026-12-25
---

# 019 — Plan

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

## Contracts

`npm --prefix backend run demo`. No new API, no change of tables, no new packages.

## Files

Create: `backend/demo/demo.ts` (the steps), `backend/demo/people.ts` (people, follows, texts), `backend/demo/checkPlace.ts` (where it may run), `backend/demo/pictures/` (31 for posts, 12 for Stories, `CREDITS.txt`, one small clip), `backend/test/demo.test.ts`.
Modify: `backend/package.json` (one script), `backend/tsconfig.json` (`demo` is type-checked), `README.md`.

## Tasks

- [x] T1 — Where the script may run: refuses a foreign database, a foreign storage, the published server · AC: 019-AC9 · files: backend/demo/checkPlace.ts, backend/test/demo.test.ts, backend/tsconfig.json
- [ ] T2 — People with profiles, avatars and follows; posts with dates; a second and an interrupted run · AC: 019-AC1, 019-AC2, 019-AC4, 019-AC5, 019-AC7, 019-AC8 · files: backend/demo/demo.ts, backend/demo/people.ts, backend/demo/pictures/, backend/test/demo.test.ts
- [ ] T3 — Stories with a mention, views, likes, comments, and a short video if Chromium can make one from a picture; the command and README · AC: 019-AC3, 019-AC5, 019-AC6 · files: backend/demo/demo.ts, backend/demo/people.ts, backend/demo/pictures/, backend/test/demo.test.ts, backend/package.json, README.md

## Coverage matrix

| AC | Task | Proven by |
|---|---|---|
| 019-AC1, AC2, AC4, AC5, AC7, AC8 | T2 | tests `[019-ACn] …` on the test database and the storage in memory |
| 019-AC3, AC5, AC6 | T3 | the same; for AC6 the dates of the Stories are moved back by a day |
| 019-AC9 | T1 | tests with foreign addresses |

After T3: two runs by hand on `insta_clone_viewer_test`, never on `insta_clone`.

## Risks

- The pictures add about 6 MB to the repository.
- Whoever runs it needs the keys of `insta-clone-dev` in `backend/.env`; about 100 files go there.
- The limits are counted per person and hour. Each person has far fewer posts and Stories than that.

## Log

- 2026-12-25 — created.
