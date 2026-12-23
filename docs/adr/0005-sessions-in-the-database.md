# ADR-0005: A session is a random number in an HttpOnly cookie, and its hash is a row in the database

- **Status:** accepted
- **Date:** 2026-12-23

## Context
Logging out must end the session on this device and leave the others (002-AC28, 002-AC30), and an ended session must stop working at once (002-AC29). Scripts must not read the session (002-AC48), and a stolen copy of the database must not let anyone in (002-AC52). The task manager uses JWT access and refresh tokens that the page's code holds.

## Decision
- The cookie `session` holds 32 random bytes: `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, 30 days.
- The table `Session` holds the SHA-256 of that number, the account and the end date. Every request that needs login looks the row up; logging out deletes it.
- `GET /api/account`, which every section asks, moves the end date and the cookie 30 days ahead.
- Passwords are hashed with argon2id (19 MiB, 2 passes, 1 thread, own salt), the library the author used before.

## Alternatives considered
- **JWT** — cannot be cancelled before it expires without a table of cancelled tokens, which is the same database request with more code.
- **`express-session`** — works, but needs one more store library and hides the rules this feature is about.
- **An auth library or Neon Auth** — less code, but the author's goal is to write and understand it, and feature 013 adds only Google and letters.

## Consequences
- Every request with login makes one extra small database request.
- `Secure` cookies work on `http://localhost`, checked in Chromium. They do not work on `http://192.168…`, so trying the site on a phone waits for HTTPS in feature 003.
- `SameSite=Lax` alone is not the protection against other sites: the backend also refuses changes that do not come from our own pages (plan 002, D5).
- Feature 013 creates a session with the same function after Google or a new password, and makes `passwordHash` optional.
