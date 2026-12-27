---
status: review
change: "043"
---

# 043 — Evidence

## Evidence

| AC | Status | Evidence |
|---|---|---|
| 043-AC1 | ✅ | tests `[043-AC1]`: browser `web/e2e/reset.spec.ts` |
| 043-AC2 | ✅ | tests `[043-AC2]`: server `backend/test/resetLetter.test.ts`, browser `web/e2e/reset.spec.ts`; the mail service is a fake one |
| 043-AC3 | ✅ | tests `[043-AC3]`: server `backend/test/resetLetter.test.ts`, browser `web/e2e/reset.spec.ts` |
| 043-AC4 | ✅ | tests `[043-AC4]`: server `backend/test/resetLetter.test.ts`, browser `web/e2e/reset.spec.ts` |
| 043-AC5 | ✅ | tests `[043-AC5]`: server `backend/test/resetLetter.test.ts`, browser `web/e2e/reset.spec.ts` |
| 043-AC6 | ✅ | tests `[043-AC6]`: server `backend/test/resetLetter.test.ts` |
| 043-AC7 | ✅ | tests `[043-AC7]`: server `backend/test/resetLetter.test.ts` |
| 043-AC8 | ✅ | tests `[043-AC8]`: server `backend/test/resetLetter.test.ts`, browser `web/e2e/reset.spec.ts` |
| 043-AC9 | ✅ | tests `[043-AC9]`: server `backend/test/newPassword.test.ts`, browser `web/e2e/reset.spec.ts` |
| 043-AC10 | ✅ | tests `[043-AC10]`: server `backend/test/newPassword.test.ts` |
| 043-AC11 | ✅ | tests `[043-AC11]`: server `backend/test/newPassword.test.ts`, browser `web/e2e/reset.spec.ts` |
| 043-AC12 | ✅ | tests `[043-AC12]`: server `backend/test/newPassword.test.ts`, browser `web/e2e/reset.spec.ts` |
| 043-AC13 | ✅ | tests `[043-AC13]`: server `backend/test/newPassword.test.ts` |
| 043-AC14 | ✅ | tests `[043-AC14]`: server `backend/test/resetLetter.test.ts` |
| 043-AC15 | ✅ | tests `[043-AC15]`: browser `web/e2e/reset.spec.ts` |

## Checks (27–28 December 2026)
- [x] typecheck and lint of the whole server and of the whole site on 72b9fa0: no errors
- [x] unit tests of the site on 72b9fa0: 196 of 196
- [x] server tests `resetLetter` and `newPassword`: 26 of 26
- [x] all server tests on 72b9fa0 without `files.test.ts`: 1209 of 1212. The computer slept for about 5 hours during the run. The three that failed were run again with the tests of login, registration and sessions, twice: 162 of 162 each time. They were: a limit counted by the minute (the sleep), a check that took 22 seconds of its 20, and `strangers.test.ts`, where an open account of the test itself got into the recommendations of a database with few people
- [x] browser tests of the site of 72b9fa0 (production build), `reset`, `login`, `auth-screens`, `register`, `splash`, `waking-form`, `form-errors`, `accounts`, `name`: 94 of 101. All 7 failures were in the new `reset.spec.ts`: it took the hidden alert of Next.js for the message of the page. Only the test was repaired
- [x] `reset.spec.ts` after that, with two tests about a sleeping server added: twice, 26 of 26
- [x] two pictures at 360 px were looked at: the new password in the light theme, the letter in the dark one, both in Russian
- [x] the published server, read only: `insta-clone` on Render is led by the Blueprint from `main` with auto sync, so `SITE_URL` of `render.yaml` comes with the merge to `main`
- [x] the published server through Vercel: 4 addresses come with a request, also when the sender adds 3 or 8 made-up ones. That the first of them is the visitor's follows from this number and from what Render adds; the addresses themselves are not in the log

## Not done
- a real letter: whether Brevo accepts the account, whether the letter comes, whether it is in spam and whether Brevo changes the link. It needs the key, which only the author can put on Render
- `/reset` and `/reset/new` on Vercel: they are not published yet
- the whole browser run and `backend/test/files.test.ts`, which writes to the real storage

## Unsure about
- a real phone and other browsers than Chromium
- `SITE_URL` was not seen on Render itself: the variables of a service come together with its secrets, so they were not read
