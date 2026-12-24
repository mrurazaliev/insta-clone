# ADR-0007: Limits are counted in the server's memory, and the visitor's address comes only from proxies we trust

- **Status:** accepted
- **Date:** 2026-12-23

## Context
Wrong passwords, new accounts and requests are limited per IP address (002-AC56 to 002-AC65), and a forged address must not help (002-AC62). The backend never sees the visitor directly: requests come through the site (ADR-0001). We checked Next.js 16.5: it passes the header `X-Forwarded-For` on exactly as the visitor sent it and adds nothing. So the header alone can be a lie.

## Decision
- Counters live in the memory of the backend process: `express-rate-limit` for all requests, and one small class of our own, `AttemptLimit`, for wrong passwords and new accounts.
- The setting `TRUST_PROXY` says how many proxies in front of the backend add an address by themselves. Express reads that many addresses from the right end of the header and ignores the rest. By default it is `0`: the header is not read at all.
- IPv6 addresses are counted by network (`/56`), because one person owns the whole network and could change the address for every try.

## Alternatives considered
- **Counters in PostgreSQL** — survive a restart, but every login and every request would write to the database.
- **Redis** — one more service for one server.
- **`express-rate-limit` for passwords too** — it counts from the first try and blocks from the sixth, while the spec closes the login for 15 minutes from the fifth wrong password and forgets wrong tries after a right one.
- **A Next.js server of our own that adds the real address** — more code and a different way to start the site, needed only on a developer's computer.

## Consequences
- A restart clears the counters. Free Render sleeps after 15 minutes without visitors, which is the length of the longest password block.
- It works for one backend process. A second one would need Redis.
- On a developer's computer everyone shares one address, so the limits are common.
- **Feature 003 must do two things.** Look at what Render really puts into the header and set `TRUST_PROXY` (we expect `2`). Refuse requests that reach the backend without the site, for example with a shared secret: otherwise a visitor who calls the backend directly can forge the address.
