---
status: review
change: "004"
---

# 004 — Evidence

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 004-AC1 | ✅ | tests `[004-AC1]` in backend/test/grid.test.ts, backend/test/profile.test.ts, web/e2e/grid.spec.ts, web/e2e/profile.spec.ts; screenshot [laptop-004-AC9-person](evidence/laptop-004-AC9-person.png) |
| 004-AC2 | ✅ | tests `[004-AC2]` in backend/test/profile.test.ts, web/e2e/follow.spec.ts; screenshot [phone-004-AC9-person](evidence/phone-004-AC9-person.png) |
| 004-AC3 | ✅ | tests `[004-AC3]` in backend/test/profile.test.ts, web/e2e/follow.spec.ts |
| 004-AC4 | ✅ | tests `[004-AC4]` in web/e2e/follow.spec.ts, web/e2e/profile.spec.ts |
| 004-AC5 | ✅ | tests `[004-AC5]` in backend/test/profile.test.ts, web/e2e/profile.spec.ts |
| 004-AC6 | ✅ | tests `[004-AC6]` in backend/test/profile.test.ts, web/e2e/profile.spec.ts |
| 004-AC7 | ✅ | tests `[004-AC7]` in backend/test/profile.test.ts |
| 004-AC8 | ✅ | tests `[004-AC8]` in web/e2e/profile.spec.ts |
| 004-AC9 | ✅ | tests `[004-AC9]` in backend/test/follow.test.ts, web/e2e/follow.spec.ts; screenshot [phone-004-AC9-person](evidence/phone-004-AC9-person.png) |
| 004-AC10 | ✅ | tests `[004-AC10]` in backend/test/follow.test.ts |
| 004-AC11 | ✅ | tests `[004-AC11]` in backend/test/follow.test.ts, web/e2e/people.spec.ts; screenshot [phone-004-AC11-followers](evidence/phone-004-AC11-followers.png) |
| 004-AC12 | ✅ | tests `[004-AC12]` in web/e2e/follow.spec.ts, web/e2e/grid.spec.ts, web/e2e/people.spec.ts, web/e2e/profile.spec.ts |
| 004-AC13 | ✅ | tests `[004-AC13]` in backend/test/avatar.test.ts, backend/test/follow.test.ts, backend/test/grid.test.ts, backend/test/profile.test.ts |
| 004-AC14 | ✅ | tests `[004-AC14]` in backend/test/profile.test.ts |
| 004-AC16 | ✅ | tests `[004-AC16]` in backend/test/avatar.test.ts |
| 004-AC17 | ✅ | tests `[004-AC17]` in backend/test/avatar.test.ts |
| 004-AC18 | ✅ | tests `[004-AC18]` in backend/test/avatar.test.ts |
| 004-AC19 | ✅ | tests `[004-AC19]` in backend/test/post.test.ts, web/e2e/author.spec.ts, web/e2e/avatar.spec.ts; screenshot [laptop-004-AC19-my-profile](evidence/laptop-004-AC19-my-profile.png) |
| 004-AC20 | ✅ | tests `[004-AC20]` in web/e2e/avatar.spec.ts; screenshot [phone-004-AC20-form](evidence/phone-004-AC20-form.png) |
| 004-AC21 | ✅ | tests `[004-AC21]` in web/e2e/avatar.spec.ts; screenshot [dark-004-AC21-refused](evidence/dark-004-AC21-refused.png) |
| 004-AC22 | ✅ | tests `[004-AC22]` in web/e2e/avatar.spec.ts |
| 004-AC23 | ✅ | tests `[004-AC23]` in web/e2e/avatar.spec.ts |
| 004-AC24 | ✅ | tests `[004-AC24]` in backend/test/feed.test.ts, web/e2e/author.spec.ts, web/e2e/feed.spec.ts; screenshot [laptop-004-AC24-home](evidence/laptop-004-AC24-home.png) |
| 004-AC25 | ✅ | tests `[004-AC25]` in backend/test/feed.test.ts |
| 004-AC26 | ✅ | tests `[004-AC26]` in backend/test/feed.test.ts, web/e2e/author.spec.ts |
| 004-AC27 | ✅ | tests `[004-AC27]` in web/e2e/author.spec.ts; screenshot [phone-004-AC27-post](evidence/phone-004-AC27-post.png) |
| 004-AC28 | ✅ | tests `[004-AC28]` in web/e2e/guest.spec.ts; screenshot [phone-004-AC28-guest](evidence/phone-004-AC28-guest.png) |

There is no 004-AC15: the number was skipped before the spec was written.

## Checks (25 December 2026)
- [x] typecheck and lint, backend and web
- [x] backend tests: 313 passed. `files.test.ts` (9 tests) did not run: it needs the `AWS_…` keys of `insta-clone-dev`, which are not on this computer
- [x] web unit tests: 116 passed
- [x] browser tests: the whole suite, 350 of 352 passed. The two others (`name.spec.ts`, 003-AC35) expected a single link in every section; they were changed and passed when run again with the sweep, profile and follow tests. The whole suite was not run again after that and after a smaller gap between the numbers of the profile
- [x] walk with screenshots at 390 and 1280 px, Russian and English, light and dark: `evidence/screenshots.spec.ts`, no screen scrolls sideways
- [ ] review (gate 4): the diff was read once by its own author, Claude. The reviewers of `aw` did not run, the plugin is not installed. The other developer has to review it

The browser tests ran in Microsoft Edge 159, not in the Chromium of Playwright, which is not installed here.

## Review findings
None blocking. Optional:
- `backend/src/services/profile.service.ts`, `changeAvatar`: when the server stops between saving the file and writing the row, the file stays in the storage. Photos of posts are safe from this (ADR-0013), avatars are not.
- New avatars have no limit per hour, only the 300 requests a minute of an account.
- `web/src/proxy.ts`: every new one-word page for guests, such as the password reset of 013, must be added to `guestPaths`, otherwise it is taken for a username.

## Changed tests of other features
- 005-AC36 (`feed.test.ts`, `feed.spec.ts`): my own posts come first now, as spec 005 announced.
- 005-AC57 (`edit-post.spec.ts`), 001-AC7 and 001-AC16 (`sweep.spec.ts`), 003-AC35 (`name.spec.ts`): they expected a single link in a post or a section. What they check did not change.

## Not done
- A real phone, Safari and Firefox, the real storage of Neon.

## Unsure about
- How the feed behaves with many thousands of posts: the second group is found without an index of its own.
