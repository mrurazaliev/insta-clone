# ADR-0001: The browser talks only to the site; the site passes `/api/*` to the backend

- **Status:** accepted
- **Date:** 2026-12-23

## Context
`web` (Next.js) and `backend` (Express) are two programs. On Render each gets its own `*.onrender.com` address, and browsers treat those as two unrelated sites. The login of feature 002 needs a cookie, and browsers restrict cookies between unrelated sites.

## Decision
The browser calls `/api/...` on the site's own address. A Next.js rewrite passes these requests to `BACKEND_URL` (default `http://localhost:4000`). The backend sends no CORS headers.

## Alternatives considered
- **The browser calls the backend directly, with CORS** (as in the notes project) — the login cookie would be a third-party cookie on Render, which some browsers block.
- **API routes inside Next.js, no separate backend** — the author asked for separate `web` and `backend`.

## Consequences
- Login cookies stay first-party, and other sites cannot read the API from a browser.
- `BACKEND_URL` is read when the site is built, so on Render it must be set before the build.
- Every request makes one extra hop. Photos and videos should not take this route; feature 005 decides how they are uploaded.
- Features 14 and 17 (instant messages and notifications) must first check that their connection works through the rewrite.
