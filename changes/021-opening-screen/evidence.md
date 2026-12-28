---
status: review
change: "021"
---

# 021 — Evidence

Written on 28 December 2026 for the archive. The screen was made in 021 and changed in 036 by CR-023 (AC2, AC3, AC5, AC8, AC10).

## Evidence
All browser tests are in `web/e2e/splash.spec.ts`.

| AC | Status | Evidence |
|---|---|---|
| 021-AC1 | ✅ | tests `[021-AC1]`: a section, after a reload too; the login page; nobody sees it before its styles; not again between sections |
| 021-AC2 | ✅ | tests `[021-AC2]`: it stays until every part of Home has its answer; the login page waits for no data |
| 021-AC3 | ✅ | test `[021-AC3] [021-AC5] [021-AC8]`: it waits for a sleeping server and says so once; pictures `phone-waking.png` and `wide-waking.png` in the evidence of 036 |
| 021-AC4 | ✅ | test `[021-AC1] [021-AC4]`: it does not come back while sections change |
| 021-AC5 | ✅ | tests `[021-AC5]`: 5 seconds when the scripts do not load and when they are off; with a sleeping server it stays longer |
| 021-AC6 | ✅ | test `[021-AC6]`: the chosen theme from the first paint |
| 021-AC7 | ✅ | test `[021-AC7]`: 360 to 1920 px |
| 021-AC8 | ✅ | tests `[021-AC8]`: a screen reader hears one «Loading», and the focus is free |
| 021-AC9 | ✅ | test `[021-AC9]`: nothing moves for those who asked for less motion |
| 021-AC10 | ✅ | tests `[021-AC10]`: after an error, and without internet |

## The joined code (4bd744f, quoted from the common run of 28 December 2026)
- [x] the server: 1212 of 1212, without `files.test.ts`, which needs the keys of the real storage
- [x] unit tests of the site: 196 of 196
- [x] the browser: 1271 of 1277; the 6 that failed passed when repeated. All 15 tests with an id of 021 are green.

## Not proven
- Other browsers than Chromium, a real phone, a real server that sleeps.
