---
status: draft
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
| 035-AC17 | ✅ | tests `[035-AC17]`: settings, 3 tests: 360–1920 px, both languages and themes; at 375 px what is pressed is at least 44 px high; keyboard: closer-look, private-account |

## Runs

- Backend, 6655d83: website, profile, followRequests, messageRequests, accountTable green; types and lint clean.
- Site: unit tests 179 of 179 (one waited too long under load, green alone), types and lint clean.
- Browser, 60fa595: 92 of 98. The six are repaired and green in the next run.
- Browser, 07f1567: 131 of 132, with sweep, more-menu, tray, recommendations and other neighbours. The one is `[001-AC16]`: it knew one link in the profile, now there are four; repaired.
- Browser, b78aae6 (what the pictures showed: the frames of the choices, the circle of the avatar, the menu of the gear): ⏳ waits for its turn.
- The whole run is the lead's.

## Pictures

`evidence/`: `phone-*` at 375 px, `wide-*` at 1440 px, Russian, dark.

## For the lead

- A new migration: `20261227010000_website`.
- The row «Settings» of the menu «More» leads to `/settings`; the text `settings.open` is ready.
- Room for «View archive» is left under the header (016).
