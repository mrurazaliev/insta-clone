# ADR-0009: The server answers only requests that carry the site's key

- **Status:** accepted
- **Date:** 2026-12-24

## Context
Free Render has no private services, so the server has a public address. Whoever calls it directly could write any visitor's address into `X-Forwarded-For` and pass every limit (ADR-0007). We tried it on Next.js 16.5: a header set in `proxy.ts` reaches the server through the rewrite of ADR-0001, replaces the same header sent by the visitor, and is not shown to the browser. Cookies, the body and the visitor's address pass unchanged.

## Decision
- The site and the server share a random `SITE_KEY`, made by Render. `proxy.ts` puts it into the header `X-Site-Key` of every `/api` request and of its own session check.
- The server refuses a request without the right key with `forbidden`, before limits, sessions and the body are looked at. Only `GET /api/health` is open.
- The published server does not start when `SITE_KEY`, `TRUST_PROXY` or another needed setting is missing. It writes the names of the missing settings, never their values. On a developer's computer the key is not needed.
- `TRUST_PROXY` is measured, not guessed: the request log says how many addresses came in `X-Forwarded-For` (the number, not the addresses). Render's documentation does not say it.

## Alternatives considered
- **A list of allowed addresses** — free Render shares its outgoing addresses with other customers.
- **`NextResponse.rewrite` to the server instead of the rewrite in `next.config.ts`** — works too, but shows the server's address to the browser in `x-middleware-rewrite`.
- **Believing the first address of the header** — a visitor can write it.

## Consequences
- `proxy.ts` now runs for `/api` too. Next.js keeps at most 10 MB of the body of such a request, so feature 005 must check this limit before it sends photos this way.
- A new key means updating both services.
- Replaces in ADR-0007 the expected value `2` of `TRUST_PROXY`, and its sentence that Next.js adds nothing to the header: it adds the caller's address when the header is absent.
