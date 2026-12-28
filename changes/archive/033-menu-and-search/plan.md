---
status: approved
change: "033"
spec: changes/033-menu-and-search/spec.md
created: 2026-12-27
---

# 033 — Plan

## Approach

Only the site changes: no server, no tables, no new packages. Three tasks, each a commit that can be joined alone.

## Decisions

- D1 — `shared/ui/menu-icons.tsx` holds our own simple SVGs with one shape of props: `filled` for the open section. lucide stays for the rest.
- D2 — The own photo comes from the layout, as the numbers do: `shared` does not know the features. `app/(main)/own-photo.tsx` reads the profile of the account with the query that the profile page uses, so a changed avatar is new here too.
- D3 — `NavCount` gets `dot`: the red point in place of the number, the label for screen readers stays. `new-count.tsx` of the notifications passes it, one word.
- D4 — «More» keeps `use-more-menu.ts` as it is. The menu remembers which of its three pages is open and begins with the rows each time.
- D5 — `PhotoGrid` and `GridPhoto` get one optional prop, `tall`. Without it nothing changes for the profile. These are files of Agent 2, a few lines, told to the lead.
- D6 — The field of the search is its own component in `features/search`: `TextField` belongs to the forms and shows its label.

## Files

Create: `web/src/shared/ui/menu-icons.tsx`, `web/src/app/(main)/own-photo.tsx`, `web/src/features/search/components/search-field.tsx`, `web/e2e/menu-look.spec.ts`, `web/e2e/search-field.spec.ts`.
Modify: `web/src/shared/layout/{app-shell,nav-link,nav-count,sections,more-menu}`, `web/src/app/(main)/layout.tsx`, `web/src/features/posts/create/create-button.tsx` (the icon), `web/src/features/notifications/components/new-count.tsx` (one word), `web/src/features/search/components/{search-screen,found}.tsx`, `web/src/features/explore/components/explore-grid.tsx`, `web/src/features/profile/components/{photo-grid,grid-photo}.tsx` (one prop), `web/src/shared/lib/i18n/{ru,en}.ts` (own block).
Old tests that change with the look: `more-menu.spec.ts`, `preferences.spec.ts`, `waking-menu.spec.ts`, `notifications-new.spec.ts` ([017-AC6]), `fixtures.ts` (`chooseInMore`), and those of the menu, search and Explore if they need it.

## Tasks

- [x] T1 — The menu: icons, the open section, the own photo, the red point · AC: 033-AC1, 033-AC2, 033-AC3, 033-AC4
- [x] T2 — «More» with rows, and the pages of appearance and language · AC: 033-AC5, 033-AC6, 033-AC7, 033-AC8
- [x] T3 — The field, the rows of people, the tall grid; the look of everything, evidence · AC: 033-AC9, 033-AC10, 033-AC11, 033-AC12, 033-AC13

## Coverage matrix

| AC | Task | Proven by |
|---|---|---|
| 033-AC1 to AC4 | T1 | browser tests `[033-ACn]`, screenshots beside the pictures of the author |
| 033-AC5 to AC8 | T2 | browser tests, and the old ones of «More» and of the choices |
| 033-AC9 to AC13 | T3 | browser tests at 360, 768 and 1920 px, the old ones of search, Explore and the profile's grid |

## Risks

- Two agents work beside this: the files of others named above change by a few lines only.
- The own photo is one more request when a page opens; the profile page uses the same answer.

## Log

- 2026-12-27 — created.
- 2026-12-27 — approved by the user in chat, with the spec: «Утверждаю всё».
- 2026-12-27 — T1 to T3 done. One red commit for all three (`ae07dd1`), because the old tests of «More» change with the first of them; the code came in two `wip` commits and `ae798dd`.
- 2026-12-27 — files of others, a few lines each: `new-count.tsx` (Agent 1), `photo-grid.tsx` and `grid-photo.tsx` (Agent 2).
- 2026-12-27 — old tests that changed with the look, beyond the list above: `layout.spec.ts`, `offline.spec.ts`, `search-look.spec.ts` (one more Tab). In `more-menu` and `waking-menu` «Back» stands before «Log out».
- 2026-12-27 — the lead asked to check a phone, 375 px: the buttons of the menu, «More» and the search are at least 44 px, a test `[033-AC13]` holds it. The window «More» stands 8 px from the edge.
