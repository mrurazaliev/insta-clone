---
status: done
change: "001"
---

# 001 — Evidence

## Evidence
<!-- Status cell starts with ✅ (proven), ⚠️ (done, not verified) or ❌ (not done). -->
| AC | Status | Evidence |
|---|---|---|
| 001-AC1 | ✅ | test `[001-AC1]` in web/e2e/menu.spec.ts; evidence/001-AC1.png |
| 001-AC2 | ✅ | test `[001-AC2]` in web/e2e/menu.spec.ts; evidence/001-AC2.png |
| 001-AC3 | ✅ | test `[001-AC3]` in web/e2e/menu.spec.ts; evidence/001-AC3.png |
| 001-AC4 | ✅ | test `[001-AC4]` in web/e2e/layout.spec.ts; evidence/001-AC4.png |
| 001-AC5 | ✅ | test `[001-AC5]` in web/e2e/layout.spec.ts; evidence/001-AC5.png |
| 001-AC6 | ✅ | test `[001-AC6]` in web/e2e/layout.spec.ts; evidence/001-AC6.png |
| 001-AC7 | ✅ | test `[001-AC7]` in web/e2e/sweep.spec.ts; evidence/001-AC7-1920.png, evidence/001-AC7-360.png |
| 001-AC8 | ✅ | test `[001-AC8]` in web/e2e/layout.spec.ts; evidence/001-AC8.png |
| 001-AC9 | ✅ | test `[001-AC9]` in web/e2e/language.spec.ts; evidence/001-AC9.png |
| 001-AC10 | ✅ | test `[001-AC10]` in web/e2e/language.spec.ts; evidence/001-AC10.png |
| 001-AC11 | ✅ | test `[001-AC11]` in web/e2e/language.spec.ts; evidence/001-AC11.png |
| 001-AC12 | ✅ | test `[001-AC12]` in web/test/i18n.test.ts |
| 001-AC13 | ✅ | test `[001-AC13]` in web/e2e/theme.spec.ts; evidence/001-AC13.png |
| 001-AC14 | ✅ | test `[001-AC14]` in web/e2e/theme.spec.ts; evidence/001-AC14.png |
| 001-AC15 | ✅ | test `[001-AC15]` in web/e2e/theme.spec.ts; evidence/001-AC15.png |
| 001-AC16 | ✅ | test `[001-AC16]` in web/e2e/sweep.spec.ts; evidence/001-AC16.png |
| 001-AC17 | ✅ | test `[001-AC17]` in web/e2e/section.spec.ts; evidence/001-AC17.png |
| 001-AC18 | ✅ | test `[001-AC18]` in web/e2e/section.spec.ts; evidence/001-AC18-explore.png, evidence/001-AC18-home.png, evidence/001-AC18-messages.png, evidence/001-AC18-notifications.png, evidence/001-AC18-profile.png, evidence/001-AC18-reels.png, evidence/001-AC18-search.png |
| 001-AC19 | ✅ | test `[001-AC19]` in web/e2e/section.spec.ts; evidence/001-AC19.png |
| 001-AC20 | ✅ | test `[001-AC20]` in web/e2e/section.spec.ts; evidence/001-AC20.png |
| 001-AC21 | ✅ | test `[001-AC21]` in web/e2e/section.spec.ts; evidence/001-AC21.png |
| 001-AC22 | ✅ | test `[001-AC22]` in web/e2e/offline.spec.ts; evidence/001-AC22.png |
| 001-AC23 | ✅ | test `[001-AC23]` in web/e2e/offline.spec.ts; evidence/001-AC23.png |
| 001-AC24 | ✅ | test `[001-AC24]` in web/e2e/offline.spec.ts; evidence/001-AC24.png |
| 001-AC25 | ✅ | test `[001-AC25]` in web/e2e/offline.spec.ts; evidence/001-AC25.png |
| 001-AC26 | ✅ | test `[001-AC26]` in web/e2e/broken.spec.ts; evidence/001-AC26.png |
| 001-AC27 | ✅ | test `[001-AC27]` in web/e2e/broken.spec.ts; evidence/001-AC27.png |
| 001-AC28 | ✅ | test `[001-AC28]` in web/e2e/broken.spec.ts; evidence/001-AC28.png |
| 001-AC29 | ✅ | test `[001-AC29]` in web/e2e/broken.spec.ts; evidence/001-AC29.png |
| 001-AC30 | ✅ | test `[001-AC30]` in backend/test/health.test.ts, backend/test/databaseHost.test.ts
| 001-AC31 | ✅ | test `[001-AC31]` in backend/test/health.test.ts |
| 001-AC32 | ✅ | test `[001-AC32]` in web/e2e/protection.spec.ts |
| 001-AC33 | ✅ | test `[001-AC33]` in web/e2e/protection.spec.ts |
| 001-AC34 | ✅ | test `[001-AC34]` in web/e2e/protection.spec.ts |
| 001-AC35 | ✅ | test `[001-AC35]` in web/e2e/protection.spec.ts; walk 2026-12-23: `frame-ancestors 'none'` and `X-Frame-Options: DENY` in the headers of :3000 |
| 001-AC36 | ✅ | test `[001-AC36]` in web/test/lint.test.ts |
| 001-AC37 | ✅ | test `[001-AC37]` in backend/test/lint.test.ts |
| 001-AC38 | ✅ | test `[001-AC38]` in backend/test/requests.test.ts; walk 2026-12-23: POST /api/health with a 110 KB body → 413 `{"code":"too_large"}` |
| 001-AC39 | ✅ | test `[001-AC39]` in backend/test/requests.test.ts; walk 2026-12-23: body `{broken` → 400 `{"code":"bad_request"}`, next GET → 200 `{"ok":true}` |
| 001-AC40 | ✅ | test `[001-AC40]` in backend/test/serverError.test.ts |

## Checks
Run on 2026-12-23: backend tests 25/25, web unit tests 17/17, browser tests 36/36 (after the review fixes); typecheck and lint exit 0 in both packages.
Screenshots come from the test build (port 3100), made by evidence/screenshots.spec.ts: the crash page /broken exists only there.

- [x] typecheck
- [x] lint
- [x] tests
- [x] review (gate 4)

## Review (gate 4)
Four lenses on 2026-12-23, then one combined lens on the fixes: no open blocking findings.

Fixed (tests in 917176c, code in 9b0e284):
- AC30: with `localhost` in `DATABASE_URL` a stopped database gave 500 instead of 503.
- AC16: a hovered blue button had contrast 4.19 : 1; now about 6 : 1.
- AC32–AC35: the "Page not found" page at addresses such as `/icon.svgx` had no protection headers.
- AC36, AC37: the code rules missed `srcDoc`, `el['innerHTML']`, `Prisma.sql([text])`, `Prisma` under another name.

Optional, not done:
- The code rules can still be bypassed on purpose: `document['write']`, `setAttribute('srcdoc', …)`, `import * as db` and then `db.Prisma.raw`.
- `web/eslint.config.mjs`: an untranslated text in a prop (`title="Save"`) is not reported.
- `backend/src/prisma.ts`: only connecting has a time limit, a query has none.
- `web/playwright.config.ts`: the test build replaces the normal `.next`; run `build` again before `start`.
- Tests that check less than their name says: AC3 (only `aria-current`), AC10 (menu only), AC20 (no lower limit for the 10 seconds), a broken address in requests.test.ts (400 or 404).
- `section-screen.tsx`: after the first answer the sections share it, so a server that stops later shows the empty screen, not an error, until a feature brings its own request.
- `tw-animate-css` is imported and not used.
- "Try again" of the no-internet message does nothing on the "Page not found" page: there is nothing to load.

## Changed tests
- ↔ changed test [001-AC5], [001-AC6]: the checks were inexact (space for two buttons; a hidden name was matched).
- ↔ changed test [001-AC35]: it could not fail at first, Chromium blocked the frame for its own reason; later more addresses were added.
- ↔ changed test [001-AC16]: hovered buttons and half-transparent colours are checked too.
- ↔ passed before their code: [001-AC2], [001-AC9], [001-AC25]. T14 (AC7, AC16) has no red commit; AC16 has a built-in check that it can fail.

## Not done
- nothing

## Unsure about
- AC2: the browser tab title is not part of a screenshot; proven by the test.
- AC8: the hover tooltip is drawn by the operating system and is not in the screenshot; proven by the test.
