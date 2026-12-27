---
status: review
change: "040"
---

# 040 — Evidence

## Evidence

| AC | Status | Evidence |
|---|---|---|
| 040-AC1 | ✅ | tests `[040-AC1]`: browser `web/e2e/more-menu.spec.ts` |
| 040-AC2 | ✅ | tests `[040-AC2]`: browser `web/e2e/more-menu.spec.ts` |
| 040-AC3 | ✅ | tests `[040-AC3]`: browser `web/e2e/highlights.spec.ts` |
| 040-AC4 | ✅ | tests `[040-AC4]`: browser `web/e2e/highlights.spec.ts` |
| 040-AC5 | ✅ | tests `[040-AC5]`: browser `web/e2e/highlights.spec.ts` |
| 040-AC6 | ✅ | tests `[040-AC6]`: browser `web/e2e/highlights.spec.ts` |
| 040-AC7 | ✅ | tests `[040-AC7]`: server `backend/test/activity.test.ts`, browser `web/e2e/activity.spec.ts` |
| 040-AC8 | ✅ | tests `[040-AC8]`: server `backend/test/activity.test.ts` |
| 040-AC9 | ✅ | tests `[040-AC9]`: server `backend/test/activity.test.ts` |
| 040-AC10 | ✅ | tests `[040-AC10]`: server `backend/test/problems.test.ts`, browser `web/e2e/problems.spec.ts` |
| 040-AC11 | ✅ | tests `[040-AC11]`: server `backend/test/problems.test.ts`, browser `web/e2e/problems.spec.ts` |
| 040-AC12 | ✅ | tests `[040-AC12]`: server `backend/test/problems.test.ts` |
| 040-AC13 | ✅ | tests `[040-AC13]`: server `backend/test/browserAccounts.test.ts`, browser `web/e2e/accounts.spec.ts` |
| 040-AC14 | ✅ | tests `[040-AC14]`: server `backend/test/browserAccounts.test.ts`, server `backend/test/browserLogout.test.ts`, browser `web/e2e/accounts.spec.ts` |
| 040-AC15 | ✅ | tests `[040-AC15]`: server `backend/test/switchAccount.test.ts`, browser `web/e2e/accounts.spec.ts` |
| 040-AC16 | ✅ | tests `[040-AC16]`: server `backend/test/switchAccount.test.ts`, server `backend/test/browserAccounts.test.ts`, browser `web/e2e/accounts.spec.ts` |
| 040-AC17 | ✅ | tests `[040-AC17]`: browser `web/e2e/accounts.spec.ts` |
| 040-AC18 | ✅ | tests `[040-AC18]`: server `backend/test/browserLogout.test.ts`, browser `web/e2e/accounts.spec.ts` |
| 040-AC19 | ✅ | tests `[040-AC19]`: server `backend/test/browserLogout.test.ts`, browser `web/e2e/accounts.spec.ts` |
| 040-AC20 | ✅ | tests `[040-AC20]`: server `backend/test/browserAccounts.test.ts`, browser `web/e2e/accounts.spec.ts` |
| 040-AC21 | ✅ | tests `[040-AC21]`: server `backend/test/browserAccounts.test.ts`, server `backend/test/switchAccount.test.ts` |
| 040-AC22 | ✅ | tests `[040-AC22]`: browser `web/e2e/accounts.spec.ts` |

## Checks (27 December 2026)
The files of af7913b and of the merge 566de59 are the same.

- [x] server tests on 072590e: 1164 of 1164, without `files.test.ts`. The number is the lead's; the server has not changed since
- [x] typecheck of the site and lint of the whole site on af7913b; of the changed tests again after the last change
- [x] unit tests of the site on af7913b: 195 of 195
- [x] browser tests on 072590e, 15 files: 117 of 121. One failure was a mistake of the site: after Esc in the windows of accounts and of a problem the focus did not return to «More» (`[040-AC22]`), repaired in 63fbf96. Three were mistakes of the tests (`[040-AC13]`, `[040-AC16]`, `[016-AC11]`), repaired in af7913b
- [x] browser tests on af7913b: `accounts` three times, 36 of 36; `highlights`, `more-menu`, `activity`, `problems`, `session`, 41 of 41
- [x] browser tests on 566de59 with the two checks below: `accounts`, `highlights`, `menu-look`, `login`, `register`, `auth-screens`, `settings`, `profile-like-sample`, `private-account`, `reels-menu`, `reel-report`, 91 of 91
- [x] added while this file was written, for the tests did not prove the whole of the criterion: 1920 px in `[040-AC22]`, a closed account in `[040-AC4]`

## Not done
- pictures of the screens
- `backend/test/files.test.ts`, which writes to the real storage
- the whole browser run on the shared branch
- the Delta to specs: `specs/app-shell.md` («More»), `specs/profiles.md` (the archive and Highlights) and the new `specs/activity.md` are not written; `specs/accounts.md` tells of the server only
- «a post is published from the new account» after a switch, which the plan promised to show in the browser: `[040-AC17]` checks that the other tab goes Home

## Unsure about
- the windows and `/settings/activity` were measured with an empty list of activity and one account
- a real phone and other browsers than Chromium
