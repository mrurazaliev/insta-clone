---
status: review
change: "033"
---

# 033 — Evidence

## Evidence
Browser tests: `web/e2e/menu-look.spec.ts` (AC1–AC8), `web/e2e/search-field.spec.ts` (AC9–AC13).

| AC | Status | Evidence |
|---|---|---|
| 033-AC1 | ✅ | tests `[033-AC1]`; [wide](evidence/wide-more.png), [phone](evidence/phone-explore.png) |
| 033-AC2 | ✅ | tests `[033-AC2]`; [wide](evidence/wide-people.png) |
| 033-AC3 | ✅ | tests `[033-AC3]` |
| 033-AC4 | ✅ | tests `[033-AC4]`, `[017-AC6]` |
| 033-AC5 | ✅ | tests `[033-AC5]`; [wide](evidence/wide-more.png), [phone](evidence/phone-more.png) |
| 033-AC6 | ✅ | tests `[033-AC6]` |
| 033-AC7 | ✅ | tests `[033-AC7]`; [phone](evidence/phone-appearance.png) |
| 033-AC8 | ✅ | tests `[033-AC8]` |
| 033-AC9 | ✅ | tests `[033-AC9]`; [wide](evidence/wide-explore.png) |
| 033-AC10 | ✅ | tests `[033-AC10]`; [wide](evidence/wide-people.png) |
| 033-AC11 | ✅ | tests `[033-AC11]`; [wide](evidence/wide-people.png) |
| 033-AC12 | ✅ | tests `[033-AC12]`; [wide](evidence/wide-explore.png), [phone](evidence/phone-explore.png) |
| 033-AC13 | ✅ | tests `[033-AC13]`: both themes and languages, 360 to 1920 px; at 375 px every button is at least 44 px and inside the screen |

## Checks (27 December 2026, on ae798dd)
- [x] typecheck and lint of the site
- [x] unit tests of the site: 179 of 179. One run before it, beside the lint and the typecheck, took 57 seconds instead of 5 and had one failure, whose name was not kept; the next run was clean
- [x] browser tests around the change, in three runs: 162 of 169; the files of the seven failures again, 75 of 76; after the last repairs menu-look, search-field, more-menu, preferences, theme and language, 46 of 46
- Four of the seven failures went away after `prisma generate`: the tables had changed in the joined branch. Three were tests: two did not press «Back», one pressed a key before the focus had moved

## Not proven
- The whole browser run: it belongs to the lead, after the join.
- After the last change of «More» (the distance from the edge, the higher rows) only the six files above ran again.
- Other browsers than Chromium, a real phone.
