---
status: review
change: "036"
---

# 036 — Evidence

## Evidence
Browser tests: `web/e2e/splash.spec.ts` (the opening screen), `web/e2e/publish-circle.spec.ts` (the circle), `web/e2e/waking-*.spec.ts` (a sleeping server).

| AC | Status | Evidence |
|---|---|---|
| 021-AC2 | ✅ | tests `[021-AC2]` |
| 021-AC3 | ✅ | tests `[021-AC3]`; [phone](evidence/phone-waking.png), [wide](evidence/wide-waking.png) |
| 021-AC5 | ✅ | tests `[021-AC5]` |
| 021-AC8 | ✅ | tests `[021-AC8]` |
| 021-AC10 | ✅ | tests `[021-AC10]` |
| 010-AC106 | ✅ | tests `[010-AC106]`; [post](evidence/publish-post.png), [a post into a Story](evidence/publish-share.png) |

## Checks (27 December 2026)
- [x] typecheck and lint, on 7aaa004
- [x] unit tests of the site on 7aaa004: 194 of 195 in the first run, 195 of 195 in the next. The name of the test that failed once was not kept
- [x] browser tests before the join: 1105 of 1115. Ten old tests failed: seven looked behind the opening screen, two did not know the look of 033, one got an answer from a stand-in in place of the server. No code was wrong
- [x] browser tests on 7aaa004, after the join: a run of 404 was stopped at 322 (318 passed, 4 failed); a second run of 140 with everything that had not started: 136 passed, the same 4 failed

The four that fail belong to other changes, 036 touches neither their code nor their tests, and the lead repairs them on the shared branch: `archive.spec.ts:36`, `highlights.spec.ts:25` and `:59`, `follow-requests.spec.ts:128`.

## Not proven
- The whole browser run on the joined code: it belongs to the lead.
- That the four also fail on the shared branch without 036: not run there.
- Pictures in the dark theme, which the plan names: only the light one was taken.
- Other browsers than Chromium, a real phone, a real server that sleeps.
