# ADR-0002: Language and theme live in cookies, and every page is rendered per request

- **Status:** accepted
- **Date:** 2026-12-23

## Context
The chosen language and theme must be right from the first paint (001-AC11, 001-AC15). The browser must refuse every script that is not ours (001-AC32, 001-AC33). `localStorage`, used in the task manager, is readable only after the page has loaded, so it needs an inline script or shows a flash of the wrong language.

## Decision
- The choice is stored in the cookies `locale` and `theme`. The root layout reads them on the server and sends HTML that is already right.
- "Device" theme is plain CSS (`color-scheme` and `light-dark()`), without any script.
- `proxy.ts` gives each response a Content-Security-Policy with a fresh nonce: `script-src 'self' 'nonce-…'`, without `'strict-dynamic'` and without `'unsafe-inline'`.

## Alternatives considered
- **`localStorage` plus an inline script** — fixes the theme, but not the language: the server would still send English text.
- **Language in the address (`/ru/...`)** — two addresses for every post and profile; the TZ does not ask for it.
- **`'strict-dynamic'`, as in the Next.js guide** — our own code could then load scripts from other sites, which breaks 001-AC33.

## Consequences
- Pages cannot be prebuilt as static files; the server renders each one.
- A library that loads a script from another site will not work until its address is allowed on purpose.
- Feature 002 copies the two cookies into the account at registration.
