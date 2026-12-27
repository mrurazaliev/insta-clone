# ADR-0020: Letters go through Brevo over HTTPS, and the secret of a link stands after #

- **Status:** accepted by the approved plan 043 (D1–D9)
- **Date:** 2026-12-27

## Context
A person who forgot the password sets a new one by a link from a letter (R-004). The free server of Render cannot use the ports of ordinary mail (25, 465, 587). There is no domain of our own and no money for one. The answer must not say whether there is such an account, and a stolen database or log must not give a working link.

## Decision
- `lib/mail.ts` sends plain text to the API of Brevo with `fetch`; no new package. It is on when `BREVO_API_KEY`, `MAIL_FROM` and `SITE_URL` are set. Without them the server starts, and the form says that letters are not sent now.
- The link is `SITE_URL/reset/new#secret`. A browser sends the part after `#` to nobody, so it is in no log and in no Referrer. The page sends it in the body of the request. The address of the site never comes from a request.
- The table `PasswordReset` has one row for an account: the SHA-256 of the secret and the end, 30 minutes later. A new link replaces the previous one.
- The server answers first and looks for the account after that, so the time of the answer says nothing.
- A new password deletes every `Session` of the account in the same transaction. Tokens that other browsers still hold in `others` (ADR-0019) stop working with their rows. A login creates its session only if the password hash is still the one it has checked.

## Alternatives considered
- **Resend** — without a domain of one's own it sends only to the owner of the key.
- **SMTP of Gmail** — closed on the free plan of Render, and it needs a password of a personal mailbox.
- **A code instead of a link** — short, so it can be guessed, and needs more rules about tries.

## Consequences
- Brevo replaces a sender at `gmail.com` with a technical address of its own, and such letters more often land in spam. A domain of our own would cure both; only `MAIL_FROM` would change.
- Brevo sees the email of the person and the text of the letter.
- Brevo begins to refuse unknown addresses 30 days after the last new one, and the address of a free server changes: this protection has to be off.
- 300 letters a day are shared by the whole site. A failure is seen only in the log of the server.
