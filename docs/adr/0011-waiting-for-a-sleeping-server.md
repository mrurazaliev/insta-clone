# ADR-0011: `base-api.ts` waits for a sleeping server, once for all requests

- **Status:** accepted
- **Date:** 2026-12-24

## Context
The free server needs about a minute to wake up (R-098). Until then the hosting holds the request, refuses it or answers with a page of its own. Reading can be repeated safely; a registration cannot. Two people add requests, and none of them should have to think about sleep.

## Decision
- An answer is **the server's own** when it is JSON of ours: a success, or an error with a `code`. Silence, a refused connection, a page of the hosting or an error without a `code` is not.
- **Reading** (`query`) repeats itself until the server answers, for 90 seconds at most.
- **A change** (`mutation`) is sent once. If the last answer of the server is older than 10 minutes, `GET /api/health` is repeated first, and the change is sent after its answer. A change that was sent is never repeated.
- The wait ends at once when the internet is lost or the request is cancelled.
- The store keeps two moments: when the server last answered, and when the person last opened a page. The message about waking up is shown by one hook, `useWaking(active)`, after 5 seconds.

## Alternatives considered
- **`retry` of RTK Query** — repeats by count and not by time, and would repeat changes too.
- **Waiting in every form** — each new feature would have to remember it.
- **Making requests with an idempotency key** — safe repeats, but a new table and more code for every change.

## Consequences
- Likes, comments and messages of the next features wait for the server without any code of their own.
- A server that is broken, not asleep, also shows the message about waking up, and the error comes after 90 seconds instead of 10.
- A test that wants an error at once must answer with JSON and a `code`.
