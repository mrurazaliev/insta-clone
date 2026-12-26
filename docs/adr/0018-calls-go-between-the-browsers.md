# ADR-0018: Calls go between the two browsers, the server only introduces them

- **Status:** accepted
- **Date:** 2026-12-26

## Context
Two people call each other from a chat (R-128, R-129). The server is one small free program, the browser talks only to the site (ADR-0001), and news comes by a question every 3 seconds (ADR-0016). There is no paid service and no TURN server: it needs an account and keys that only the author can make.

## Decision
- Sound and picture go straight between the browsers (WebRTC). Each browser asks a public STUN server of Google for its own address.
- The description of a connection is sent in one piece, after the browser has gathered its addresses, for at most 2 seconds. So a call needs two such pieces, one from each side, and no channel of its own.
- The answer of `GET /api/chats/news` gets `call`, the call that rings for this person. Whoever is in a call asks about it once a second until it is connected, then every 3 seconds, on a hidden tab too.
- A call lives in the memory of the server, not in the database. Only «Missed call» is written, as a message.

## Alternatives considered
- **A table of calls** — survives a restart. But the browsers write to it every second, both people must be locked for every call, and a call of 30 seconds is worth nothing after a restart.
- **WebSocket** — faster signals, but see ADR-0016.
- **A ready service of calls** — works in every network. It needs an account, keys and a package from another site.

## Consequences
- In mobile and office networks a call often does not connect: the site says so after 20 seconds. TURN is added later in one place, the list of servers of the connection.
- Google sees the address of the caller, and the two people can learn each other's address.
- A restart of the server ends the calls that are not connected yet, and their «Missed call» is lost. It works only while the server is one program, like the limits of ADR-0007.
