---
status: review
change: "035"
---

# 035 — Evidence

## Evidence

| AC | Status | Evidence |
|---|---|---|
| 035-AC1 | ✅ | tests `[035-AC1]`: profile-like-sample; pictures |
| 035-AC2 | ✅ | tests `[035-AC2]`: profile-like-sample. While I have Stories there is no camera: a press opens them |
| 035-AC3 | ✅ | tests `[035-AC3]`: profile-like-sample, 2 tests |
| 035-AC4 | ✅ | tests `[035-AC4]`: profile-like-sample; logging out is proven up to the request, for the account is shared by the tests |
| 035-AC5 | ✅ | tests `[035-AC5]`: profile-like-sample; `[032-AC20]` first-steps |
| 035-AC6 | ✅ | tests `[035-AC6]`: settings |
| 035-AC7 | ✅ | tests `[035-AC7]`: settings |
| 035-AC8 | ✅ | tests `[035-AC8]`: settings |
| 035-AC9 | ✅ | tests `[035-AC9]`: settings |
| 035-AC10 | ✅ | tests `[035-AC10]`: settings |
| 035-AC11 | ✅ | tests `[035-AC11]`: private-account, 2 tests; backend website |
| 035-AC12 | ✅ | tests `[035-AC12]`: close-friends |
| 035-AC13 | ✅ | tests `[035-AC13]`: settings |
| 035-AC14 | ✅ | tests `[035-AC14]`: settings: both addresses lead to the login with the way back |
| 035-AC15 | ✅ | tests `[035-AC15]`: settings; backend website |
| 035-AC16 | ✅ | tests `[035-AC16]`: settings; backend website |
| 035-AC17 | ✅ | tests `[035-AC17]`: settings, 5 tests: all four language/theme combinations, contrast and overflow at 360, 375, 767, 768, 1024 and 1920 px; at 375 px what is pressed is at least 44 px high; keyboard: closer-look, private-account; pictures: zz-look |

## Runs

- Backend, 6655d83: website, profile, followRequests, messageRequests, accountTable green; types and lint clean.
- Site: unit tests 179 of 179 (one waited too long under load, green alone), types and lint clean.
- Browser, 60fa595: 92 of 98. The six are repaired and green in the next run.
- Browser, 07f1567: 131 of 132, with sweep, more-menu, tray, recommendations and other neighbours. The one is `[001-AC16]`: it knew one link in the profile, now there are four; repaired.
- Browser after b78aae6, on b64a40d with the completion changes: verified on 2026-12-27, see the separate runs below.
- The whole run is the lead's.

## Verification — 2026-12-27

Branch `work/2026-12-27-035-profile-and-settings`, base `b64a40d` plus the fixes in this completion commit. Windows, Node.js 24.15.0, Playwright 1.66.1, Chrome Headless Shell 161.0.8219.4 (revision 1260). Each row below was a separate command, with `--workers=1`; no test files ran together.

| File in `web/e2e/` | Passed | Failed |
|---|---:|---:|
| `settings.spec.ts` | 13 | 0 |
| `profile-like-sample.spec.ts` | 6 | 0 |
| `private-account.spec.ts` | 10 | 0 |
| `closer-look.spec.ts` | 3 | 0 |
| `sweep.spec.ts` | 13 | 0 |
| `close-friends.spec.ts` (after the link fix) | 4 | 0 |
| `zz-look.spec.ts` (`CAPTURE_035=1`, pictures) | 1 | 0 |
| **Final runs total** | **50** | **0** |

49 functional tests and one picture scenario. Repeated attempts are not added to the total. The five files named for the correction after b78aae6 account for 45 passed tests.

Checks after the changes: `npm.cmd --prefix web run typecheck` and `npm.cmd --prefix web run lint` passed. After the final readiness adjustments, typecheck and lint of `e2e/settings.spec.ts` and `e2e/zz-look.spec.ts` passed again. `git diff --check` is clean.

### What was corrected

- Kept the existing `profile-like-sample.spec.ts` change: wait for the row to reach the end before pressing the arrow again.
- Kept the existing `sweep.spec.ts` change: select the first matching action when a profile has several links.
- The first functional settings run had 9 passed and 2 failed. The theme test expected a CSS class, while the application uses `data-theme`; the assertion now checks that attribute. The close-friend username link was too low on a phone; it now has a minimum height of 44 px, covered by `[035-AC17]`.
- Expanded settings checks to all four language/theme combinations, with contrast checked at every tested width, including 375 px. The checks wait for the loaded fields, switch, list or profile header before measuring the page.
- The existing picture script now has an AC number, waits for visible controls instead of fixed sleeps, and includes close friends. Its first run expected an h1 on the mobile list, which has an h2; corrected the heading locator. Visual inspection also caught a privacy picture taken during loading; the script now waits for the switch. The final 13 pictures were inspected.
- Picture regeneration is opt-in with `CAPTURE_035=1`, so ordinary test runs leave the committed images alone.

### Environment and reproduction

The worktree has no `backend/.env`. A plain launch used fallback database credentials and stopped during setup. The existing settings from the main working directory were loaded into process memory, restricted to localhost and a database name ending in `_test`; no environment files were copied or edited. The initial browser attempt then reported 11 failures before test bodies because Chromium was absent. Installing the browser with `npx.cmd playwright install chromium --only-shell` resolved that prerequisite. PowerShell uses `npm.cmd` here because its script policy blocks `npm.ps1`.

Example from the main working directory; change only the test filename for each separate run:

```powershell
@'
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
process.loadEnvFile('backend/.env');
const url = new URL(process.env.DATABASE_URL);
if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) throw new Error('Expected a local test database');
if (!url.pathname.endsWith('_test')) url.pathname += '_test';
process.env.DATABASE_URL = url.href;
// For zz-look.spec.ts only: process.env.CAPTURE_035 = '1';
const run = spawnSync('npm.cmd run e2e -- settings.spec.ts --workers=1', {
  cwd: resolve('.claude/worktrees/work-2026-12-25-010-final/web'),
  shell: true, stdio: 'inherit', env: process.env,
});
process.exitCode = run.status ?? 1;
'@ | node --input-type=module
```

### Not verified in this completion pass

- The whole browser suite, backend tests and web unit tests were not rerun; earlier results above remain historical.
- Real phone hardware, Safari and Firefox were not tested. Phone checks used a Chromium viewport.
- No live-site checks or migration of the working/live database. The test server applied migrations only to the local test database.
- Full branch code review, integration with 033/034/016 and merging are separate steps. No push or merge was performed; 036 was not started.

## Pictures

13 pictures in `evidence/`: `phone-*` at 375 × 900 px, `wide-*` at 1440 × 900 px, Russian, dark. Only generated test accounts and an example.com website are shown; no private reference pictures are included.

| Screen | Phone | Computer |
|---|---|---|
| Profile and first steps | [phone](evidence/phone-profile.png) | [computer](evidence/wide-profile.png) |
| Gear menu | [phone](evidence/phone-gear.png) | [computer](evidence/wide-gear.png) |
| Settings | [list](evidence/phone-settings.png) | [list and form](evidence/wide-settings.png) |
| Edit profile | [form](evidence/phone-form.png) | [form](evidence/wide-settings.png) |
| Privacy | [phone](evidence/phone-privacy.png) | [computer](evidence/wide-privacy.png) |
| Close friends | [phone](evidence/phone-close-friends.png) | [computer](evidence/wide-close-friends.png) |
| Language and theme | [phone](evidence/phone-look.png) | [computer](evidence/wide-look.png) |

## For the lead

- A new migration: `20261227010000_website`.
- The row «Settings» of the menu «More» leads to `/settings`; the text `settings.open` is ready.
- Room for «View archive» is left under the header (016).
