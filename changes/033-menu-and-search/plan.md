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

- [ ] T1 — The menu: icons, the open section, the own photo, the red point · AC: 033-AC1, 033-AC2, 033-AC3, 033-AC4
- [ ] T2 — «More» with rows, and the pages of appearance and language · AC: 033-AC5, 033-AC6, 033-AC7, 033-AC8
- [ ] T3 — The field, the rows of people, the tall grid; the look of everything, evidence · AC: 033-AC9, 033-AC10, 033-AC11, 033-AC12, 033-AC13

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
