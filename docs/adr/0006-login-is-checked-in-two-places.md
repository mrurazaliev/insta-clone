# ADR-0006: The backend refuses everything without login by default, and `proxy.ts` sends guests to the login page

- **Status:** accepted
- **Date:** 2026-12-23

## Context
A guest must get neither the menu nor a section in the answer (002-AC2), the account's language and theme must be right from the first paint on any device (002-AC40), and a session that ended must be noticed when a person moves between sections (002-AC32). Next.js does not render a layout again on such moves, and its guide warns that a check in a layout does not keep the page out of the answer. Two people add pages and API addresses, and one of them may forget the check.

## Decision
- **Backend, the real protection.** In `app.ts` the open addresses come first: health, login, registration. After them `requireAccount` closes everything else, so a new route is closed unless someone opens it on purpose.
- **Site, first page.** When a page is opened or reloaded, `proxy.ts` asks the backend about the session, with a 3-second limit. A guest is redirected to `/login?next=…` before anything is rendered. For an account, its language and theme go to the root layout in a request header. The browser marks such requests with `Sec-Fetch-Dest: document`; only the loads made by the site's own scripts (`empty`) skip the question to the backend, and even they are redirected when there is no cookie at all.
- **Site, moving between sections.** Each section asks the backend for its data. The answer "login required" is handled once, in `base-api.ts`: the browser opens the login page.
- When the backend cannot answer, the person is not treated as logged out: the menu and the load error are shown.

## Alternatives considered
- **A check in the `(main)` layout** — runs once, not on every move, and the page can still be in the answer.
- **Only in the browser** — a guest would get the menu for a moment, and the language of another device could not be right from the first paint.
- **`proxy.ts` asks on every request** — the menu loads seven sections in advance, so each page would cost eight checks.

## Consequences
- A new API route needs no check of its own; the author of the request is always `req.account`.
- A new page that is not a menu section must be added to `closedPaths` in `proxy.ts`. If someone forgets, its data is still closed by the backend.
- Unknown API addresses answer a guest 401, not 404.
- Opening a page costs one extra request from the site to the backend.
- Feature 008 opens profiles and posts to guests on purpose, in both places.
