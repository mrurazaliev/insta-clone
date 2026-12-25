# ADR-0016: New messages are found by one short question every three seconds

- **Status:** accepted
- **Date:** 2026-12-25

## Context
A new message, a reaction, a deletion and «Seen» must reach the other person within 5 seconds (R-023). The number of chats with new messages stands in the menu of every page. The browser talks only to the site (ADR-0001), and the server answers only the site (ADR-0009). The free server falls asleep after 15 minutes without incoming requests (ADR-0011). One account may send 300 requests a minute, one address 600 (ADR-0007).

## Decision
- While a tab is visible and online, it asks `GET /api/chats/news` 3 seconds after the last answer, on every page, and at once when the tab is shown again or the internet returns. A hidden tab is silent.
- The answer is two numbers: `unread`, the chats with new messages, and `mark`, which grows with every change in any chat of this person. Nothing else is asked until `mark` changes.
- Every chat has one counter, `version`. A change of any kind takes the next number while the row of the chat is locked, and writes it on the message. So two changes never have the same number, and a smaller one never appears after a bigger one was read. `mark` is the sum of the counters.
- When `mark` changes, the open list is read again, and the open chat asks for the changes after the last `version` it has. A lost answer changes nothing: the next question starts from the same place.
- The question is sent once and is never repeated by the wait of ADR-0011. It neither shows an error nor leads to the login page: the person did not ask for it.

## Alternatives considered
- **Server-Sent Events** — almost instant. But the site has to let an open answer through without holding or cutting it, a server without incoming requests falls asleep under an open chat, and what was missed has to be caught up separately, that is, by the same counter.
- **WebSocket** — almost instant both ways. A rewrite of the site may not pass it. Then the browser needs its own way to the server, which breaks ADR-0001 and ADR-0009. The most new code.
- **Asking for the list and the chat themselves every 3 seconds** — no counter, but every page would read all the data just for a number, and a chat with a long history would be read whole.

## Consequences
- A change is seen after 0–3 seconds plus two short requests, not at once.
- One visible tab makes about 20 requests a minute. One address has room for about 30 visible tabs with their other requests left out: people behind one address share it.
- A visible tab keeps the server and the database awake, also when nobody looks at it, and this uses the free hours.
- The number of requests on every page grows: tests that count requests or hold the server silent must know about this one.
- 017 can add its number of notifications to the same answer.
