---
status: review
change: "034"
---

# 034 — Evidence

"Server" is `backend/test/notificationFilters.test.ts`, "bell" is `web/e2e/notifications-filters.spec.ts`, "chats" is `web/e2e/chats-like-instagram.spec.ts`.

## Evidence
| AC | Status | Evidence |
|---|---|---|
| 034-AC1 | ✅ | bell `[034-AC1]` |
| 034-AC2 | ✅ | server `[034-AC2]`: each filter, its parts, an unknown one; bell `[034-AC2]` |
| 034-AC3 | ✅ | bell `[034-AC3]`: nothing, an error |
| 034-AC4 | ✅ | unit `web/test/groups.test.ts` `[034-AC4]`: the edges of the days; bell `[034-AC4]` |
| 034-AC5 | ✅ | server and bell `[034-AC5]`: an open and a private account, an error |
| 034-AC6 | ✅ | server and bell `[034-AC6]` |
| 034-AC7 | ✅ | bell `[034-AC7]` |
| 034-AC8 | ✅ | chats `[034-AC8]`: the page and the small window |
| 034-AC9 | ✅ | chats `[034-AC9]`; [requests](evidence/requests.png) |
| 034-AC10 | ✅ | chats `[034-AC10]` |
| 034-AC11 | ✅ | chats `[034-AC11]`; [new message](evidence/new-message.png) |
| 034-AC12 | ✅ | chats `[034-AC12]` |
| 034-AC13 | ✅ | chats `[034-AC13]` |
| 034-AC14 | ✅ | bell and chats `[034-AC14]`: 360 to 1920 px, themes, languages, the keyboard; [notifications](evidence/notifications.png) |

## Checks (27 December 2026, at `225b55c`, with the joined branch `34f30fe`)
- [x] typecheck, lint and build; unit 190 (one timed out beside the build and passed alone)
- [x] server: 56 of 56 in the seven files that the change touches; no migration
- [x] browser: 281 of 281, the new tests, all of the chats, the calls, the notifications, the menu, mentions, captions
- [ ] the whole run on the joined code: by the lead
- [ ] a walk by hand, on a phone too; review by the reviewers of `aw`

## Lead review, 27 December 2026

The review starts at `408db5e` on the 034 branch. The common branch is `79ff535`, already containing 033. No merge or push is part of this review. The earlier checks above are historical; the fresh per-file results and failed attempts are recorded separately in [verification.json](evidence/verification.json).

- Read the approved spec, plan and changed server/client code. No database schema, dependency or request-delivery rule changed during this review.
- Fixed 034-AC7: while a filter was open, arriving notifications stayed unread. The new regression failed with unread count 1 instead of 0 before the fix. The full list now stays active while the section is open; filtered lists refresh from its newest event instead of depending on a counter that may already have cleared.
- The first fix exposed a filtered-list refresh race (10 passed, 1 failed); the corrected version passed all 11 notification-filter tests. Another attempt lost the API connection near the end (9 passed, 2 failed); the unchanged repeat passed 11/11. The cause of that process interruption is not established.
- AC14 now checks all four English/Russian and light/dark combinations at 360, 375, 768, 1280 and 1920 px, with contrast and horizontal-overflow assertions.
- `[025-AC6]` initially timed out because the news poll could recover the list between removing the error route and clicking retry. That test now pauses background news to exercise the explicit retry deterministically; its whole file passed 6/6. The separate news and wake-up tests still exercise polling.
- A `chat-window.spec.ts` attempt passed eight scenarios, but its worker exited with Windows code `3221226505` before running the light-theme scenario (reported as failed, duration 0 ms). It is recorded as an interrupted attempt, not a passed check.
- The next window attempt passed five and failed four: the web server became unavailable during scenario 6 and subsequent fixtures received `ECONNREFUSED` on port 3100. A diagnostic repeat with unchanged source/tests and `DEBUG=pw:webserver` then passed 9/9. Windows showed about 3.32 GiB free during the investigation; memory was not sampled at the exact failure. After that passing repeat, the user asked to stop the unused repository dev servers: only the verified `next dev` and `tsx watch` trees were stopped, with about 3.00 GiB free at 03:04:23 +05:00 while the next test file was running. The user also closed other applications. Memory pressure is a possibility, not an established root cause.
- Updated the canonical notifications description and added the approved 034 message-screen behavior to `specs/messages.md`. Status stays `review`.

### Fresh demo screenshots

Captured from the tests after the AC7 correction, inspected locally beside the private reference images. Private originals were not copied into evidence. The menu in these pictures is the one on the unmerged 034 branch. All people and post pictures are test fixtures. These fresh captures are Russian/dark; all four language/theme combinations were tested, and the older light captures above are retained.

| Screen | 375 px | 1280 px |
|---|---|---|
| Notifications | [phone](evidence/review-notifications-375.png) | [desktop](evidence/review-notifications-1280.png) |
| Empty messages | [phone](evidence/review-empty-375.png) | [desktop](evidence/review-empty-1280.png) |
| Requests | [phone](evidence/review-requests-375.png) | [desktop](evidence/review-requests-1280.png) |
| New message | [phone](evidence/review-new-375.png) | [desktop](evidence/review-new-1280.png) |
| Empty chat | [phone](evidence/review-chat-375.png) | [desktop](evidence/review-chat-1280.png) |

### Final checks

- **250 passed, 0 failed in the final runs**: backend 63 in 7 files, web unit 19 in 2 files, Chromium 168 in 19 files. Each file ran separately with one worker; there were no concurrent test runs. Earlier failed/interrupted attempts remain in `verification.json` and are not included in these final totals.
- Backend and web `typecheck` and `lint`: all four commands exited 0, run sequentially after the tests. The browser files used the production build. Source hashes in `verification.json` identify the reviewed source/tests.
- Node `v24.15.0`. Backend settings were loaded from the main workspace into process memory only, with the database restricted to localhost and a name ending in `_test`. No `.env` was copied or edited; tests did not use the published site.
- No migration or dependency was added. The common branch stayed at `79ff535`; 035 was not started, no branch was merged or pushed. The four preserved foreign files in the main workspace still match their pre-review hashes.
- **Not checked**: the entire repository suite; behavior after joining 034 with 033/035/016; a real phone, Safari or Firefox; calls across different networks; an independent `aw` reviewer/manual acceptance. Local Chromium calling tests use test media. The intermittent process/server interruptions above remain a reliability limitation; their cause was not proved.
