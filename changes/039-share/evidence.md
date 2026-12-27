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

The pictures were taken before the shared branch was joined.

## Checks (27 December 2026)
On 7771614, joined with 038, 040 and 037:
- [x] typecheck of the site; lint of the chats, the profile, `shared` and the tests of the window
- [x] unit tests of the site: 196 of 196
- [x] browser tests of the window, the chats, notes, the profile, the archive, Highlights, the editing of a post, Instants, Stories and reports: 257 of 259

On 066d87c, before 037:
- [x] browser tests of the window, the chats, a post in a Story, Reels, private accounts, menus, accounts, activity and problems: 165 of 167. Of these only the window, the chats and a post in a Story ran again after 037
- [x] unit tests: `lint.test.ts` failed once, beside other checks; alone, and in the next runs, it passed

Four old tests fail, and they fail without 039 too:

| Test | Without 039 | What is known |
|---|---|---|
| `post-menu.spec.ts:54` | 5 of 18 on `f0a994a` | the lead gave it to another branch |
| `reels.spec.ts:165` | 2 of 9 on `f0a994a` | the lead gave it to another branch |
| `profile-look.spec.ts:64` | 5 of 5 on `dbf150e` | it waits for one button in one's own profile, and «Archive» stands beside it now |
| `story-look.spec.ts:128` | 1 of 10 on `dbf150e` | the cause is not known |

## Not proven
- The sending in Facebook, WhatsApp, Threads, X and the mail program: it needs an account there. Facebook does not describe its address.
- The browser tests were not seen failing before the code was written.
- The whole browser run on the joined code: it belongs to the lead.
- Other browsers than Chromium, a real phone.
