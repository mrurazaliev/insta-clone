---
status: review
change: "039"
---

# 039 — Evidence

## Evidence
Browser tests: `web/e2e/share.spec.ts`. The addresses of the applications: `web/test/share-links.test.ts`.

| AC | Status | Evidence |
|---|---|---|
| 039-AC1 | ✅ | test `[039-AC1]`; [phone](evidence/phone-people-light.png), [wide](evidence/wide-people-light.png) |
| 039-AC2 | ✅ | tests `[039-AC2]`, one of them for ten people at most; [a person is chosen](evidence/phone-text-light.png) |
| 039-AC3 | ✅ | tests `[039-AC3]` |
| 039-AC4 | ✅ | test `[039-AC4]` |
| 039-AC5 | ✅ | test `[039-AC5]` |
| 039-AC6 | ✅ | test `[039-AC6]` |
| 039-AC7 | ✅ | test `[039-AC7] [039-AC8]`: the address that opens, not the sending there |
| 039-AC8 | ✅ | the same test and `web/test/share-links.test.ts` |
| 039-AC9 | ✅ | test `[039-AC9]` |
| 039-AC10 | ✅ | test `[039-AC10]` |
| 039-AC11 | ✅ | tests `[039-AC11]`; dark: [phone](evidence/phone-people-dark.png), [phone, a person is chosen](evidence/phone-text-dark.png), [wide](evidence/wide-text-dark.png) |

The pictures were taken before the shared branch with 038 and 040 was joined.

## Checks (27 December 2026), on 066d87c, joined with 038 and 040
- [x] typecheck of the site; lint of the chats, `shared` and the tests of the window
- [x] unit tests of the site: 196 of 196. In the run before it `lint.test.ts` failed once, beside other checks; alone it passed
- [x] browser tests of the window and its neighbours (chats, a post in a Story, Reels, private accounts, menus, accounts, activity, problems): 165 of 167
- [ ] browser tests of the other windows with the same cross: not run yet, it waits for the shared branch with 037

Two old tests fail from time to time. Without 039, on `f0a994a`, they fail too: `post-menu.spec.ts:54` 5 times of 18, `reels.spec.ts:165` 2 times of 9. The lead gave both to another branch.

## Not proven
- The sending in Facebook, WhatsApp, Threads, X and the mail program: it needs an account there. Facebook does not describe its address.
- The browser tests were not seen failing before the code was written.
- The whole browser run on the joined code: it belongs to the lead.
- Other browsers than Chromium, a real phone.
