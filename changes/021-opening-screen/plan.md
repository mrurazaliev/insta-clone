---
status: approved
change: "021"
spec: changes/021-opening-screen/spec.md
created: 2026-12-25
---

# 021 — Plan

## Approach
One small component, `Splash`, stands in the root layout, so it is in the first HTML of every page and stays away when sections change. It renders until its first effect runs, which is the moment the site has started. When scripts never come, one CSS animation hides it after 5 seconds.

## Decisions
- D1 — The root layout, not the layout of the sections: the theme is already known there, and the login page gets the screen for free.
- D2 — The effect removes the element at once, without a fade: nothing is delayed and there is no motion to reduce. The CSS animation of the fallback has one step and no movement.
- D3 — No script of our own in the HTML, so the content policy stays as it is.
- D4 — `LogoIcon` gets the size from its place; the icon of the menu looks as before.

## Files
Create: `web/src/shared/layout/splash.tsx`, `web/e2e/splash.spec.ts`.
Modify: `web/src/app/layout.tsx`, `web/src/shared/ui/logo.tsx`, `web/src/app/globals.css` (the keyframes), `specs/app-shell.md` when the change is archived.

## Contracts
None: no requests and no data.

## Tasks
- [x] T1 — The opening screen: from the first HTML until the site has started, and its fallback without scripts · AC: 021-AC1, 021-AC2, 021-AC3, 021-AC4, 021-AC5, 021-AC6, 021-AC7, 021-AC8, 021-AC9 · files: web/src/shared/layout/splash.tsx, web/src/app/layout.tsx, web/src/shared/ui/logo.tsx, web/src/app/globals.css, web/e2e/splash.spec.ts

## Coverage matrix
| AC | Task | Proven by |
|---|---|---|
| 021-AC1 | T1 | e2e test `[021-AC1]`: scripts are held: the screen covers Home and the login page, also after a reload |
| 021-AC2 | T1 | e2e test `[021-AC2]`: the scripts are let go: the screen goes, no hydration error in the console |
| 021-AC3 | T1 | e2e test `[021-AC3]`: a sleeping server: no screen, the menu opens another section |
| 021-AC4 | T1 | e2e test `[021-AC4]`: the screen never comes back while sections change |
| 021-AC5 | T1 | e2e test `[021-AC5]`: without JavaScript the page is seen after 5 seconds |
| 021-AC6 | T1 | e2e test `[021-AC6]`: scripts are held: the colour of the background in light, dark and device |
| 021-AC7 | T1 | e2e test `[021-AC7]`: 360, 768, 1280 and 1920 px: the icon in the middle, the name below, no scrolling |
| 021-AC8 | T1 | e2e test `[021-AC8]`: one status «Loading», Tab reaches the page |
| 021-AC9 | T1 | e2e test `[021-AC9]`: with reduced motion the element goes without a transition |

## Risks
- On a fast computer the screen is seen for a moment only. That follows from «no artificial delay».

## Log
- 2026-12-25 — created.
- 2026-12-25 — T1: the code lies in the commit `57ae186`, made before a break, and was not changed after it. While the screen is there, `globals.css` also hides the «Loading» of the section behind it, so that a screen reader hears one. After the red commit the helper of the tests was corrected: it let the held scripts go twice. Tests of the screen: 10 passed; the tests of the layout, menu, themes, protection, offline and waiting: 91 passed. No whole browser run: that of 010, T20 comes after the merge.
