# ADR-0019: One active session and up to four held sessions in browser cookies

- **Status:** accepted by the approved plan 040 (D1–D4, D8)
- **Date:** 2026-12-27
- **Amends:** ADR-0005, the scope of logout (CR-027, 040-AC19)

## Context
An account switch must not ask for a password again, expose session tokens to scripts, or open an account whose session the browser does not hold. Up to five accounts can stay in one browser. Logout must end all of their sessions while leaving other devices logged in. The existing `Session` table and `requireAccount` remain unchanged.

## Decision
- `session` remains the active account's random token. `others` holds the other tokens separated by periods, which do not occur in base64url. Both use `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/` and the existing 30 day cookie lifetime. No password is stored. The database stores only SHA-256 token hashes, as in ADR-0005.
- The list is read only through the tokens from those cookies. Missing and expired sessions do not participate; duplicate tokens/accounts do not create duplicate rows. The active account comes first. Listing never renews an inactive session's database expiry.
- Adding an account uses the same `checkPassword` and the same login/address limits as ordinary login. A correct password opens that account and keeps the previous active session in `others`. A held session is reused when that account is added again. Five distinct active/held accounts occupy all slots; a sixth is refused with `too_many_accounts`. A failed password check changes neither session cookie.
- Switching searches only among the valid held sessions. It swaps the selected token into `session`, moves the former active token into `others`, renews the selected session's lifetime, and returns the normal account preferences. A foreign username, expired session or the active account itself gets `not_found`. Having only `others` does not authenticate a request.
- Removal also searches only the held sessions. It deletes that token's hash from `Session` and removes it from `others`; the active account and sessions on other devices stay valid. Unknown, expired and active-account targets get `not_found`.
- Logout requires the active login, deletes the exact active and held token hashes supplied by this browser (including expired held rows), and clears both cookies. It never deletes all sessions by account id.
- Successful ordinary login and registration revoke leftover `others` sessions and clear that cookie before starting a fresh active session (D4). Failed login/registration leaves those sessions intact.
- Account-list responses contain only `{ username, avatar, current }`. Add/switch responses use the existing `{ username, locale, theme }` shape and preference cookies. No response body contains email, session tokens, hashes or internal account ids. Tokens travel only in protected cookies.

## Alternatives considered
- Keeping tokens in page state or local storage would expose them to scripts and contradict 040-AC21.
- Replacing the session system or adding a browser-session table would change `requireAccount` and the schema without a need in the approved design.
- Ending every session of an account on logout would log out other devices, contrary to 040-AC19.

## Consequences
- No migration, new package or change to the existing active-session contract is needed.
- Cookie lifetime does not revive an expired database session. An unavailable held session needs its password again.
- Clients must pass `others` alongside `session` and preserve all `Set-Cookie` headers. The account-switch UI, page reload and other-tab coordination belong to T5; this ADR records the T4 server contract.
- `browserAccounts.test.ts`, `switchAccount.test.ts` and `browserLogout.test.ts` cover the contract, including foreign names, expiry, capacity, duplicate additions, shared password limits and isolation from other devices.
