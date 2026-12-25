---
status: approved
change: "023"
spec: changes/023-comments-look/spec.md
created: 2026-12-26
---

# 023 — Plan

## Approach
One component, `PostView`, draws an open post in two columns or one. It stands in two places: on the page `/p/<id>` and in a window. The window is an intercepted route of Next.js: a link to `/p/<id>` fills the slot `@window` of the sections' layout, so the page below stays mounted with its scroll; the address opened directly gives the page. The comments become small parts that know nothing about the post's window.

## Decisions
- D1 — `(main)/@window/(.)p/[id]/page.tsx`, not a provider with state as for Stories: links, «Back» and the address then work by themselves. The slot also needs `default.tsx` and `[...rest]/page.tsx`, both empty: without the second one the window would stay when a link leads to a profile.
- D2 — Every way of closing goes one step back in the history. So the question about unsent text (`useLeaveQuestion`, made for the chats) hears all of them, and there is one path to test.
- D3 — The window is Radix `Dialog` with its own frame: the shared `Dialog` has a title line and a narrow width that this window does not want. Its name for a screen reader is hidden text.
- D4 — `PostCard` stays the card of the feed. Header, time and carousel are shared; `PhotoCarousel` learns to fit a given height.
- D5 — «Follow» uses `FollowButton` and `useGetProfileQuery(author)`: no change of the server. Until the profile is known the button is not there.
- D6 — `sendOnEnter(event, send)` in `shared/lib`: Enter without Shift and not while composing (`nativeEvent.isComposing`). The fields of posts and Stories use it; the chats can take it later.
- D7 — After deleting from the window we go back instead of to Home; on the page it stays as it is (005-AC70).
- D8 — `useBackGuard.leave()` goes back in the history, and the browser reports it later. A window opened before that must not take this report for its own: `enter()` waits with its step until the report has come.

## Files
Create: `web/src/app/(main)/@window/default.tsx`, `web/src/app/(main)/@window/[...rest]/page.tsx`, `web/src/app/(main)/@window/(.)p/[id]/page.tsx`, `web/src/features/posts/components/post-view.tsx`, `web/src/features/posts/components/post-window.tsx`, `web/src/features/posts/components/post-header.tsx`, `web/src/features/posts/components/post-time.tsx`, `web/src/features/reactions/components/comment-item.tsx`, `web/src/shared/lib/send-on-enter.ts`, `web/e2e/post-window.spec.ts`, `web/e2e/comment-enter.spec.ts`, `web/e2e/back-guard.spec.ts`.
Modify: `web/src/shared/lib/use-back-guard.ts`; `web/src/app/(main)/layout.tsx` (the slot), `post-screen.tsx`, `post-card.tsx`, `photo-carousel.tsx`, `post-windows.tsx` of posts; `comments.tsx`, `comment-form.tsx`, `post-actions.tsx` of reactions; own block of `en.ts` and `ru.ts`; `features/stories/viewer/comment-form.tsx` (T4); tests of the post's page where the look or a text has changed.

## Contracts
None: no new requests, no data, no packages.

## Tasks
- [ ] T0 — A window opened right after another one has closed stays open · AC: 023-AC19 · files: web/src/shared/lib/use-back-guard.ts, web/e2e/back-guard.spec.ts
- [ ] T1 — Enter publishes a comment, the look of a comment, the new texts · AC: 023-AC9, 023-AC12, 023-AC13, 023-AC14, 023-AC15 · files: web/src/shared/lib/send-on-enter.ts, web/src/features/reactions/components/comment-item.tsx, web/src/features/reactions/components/comments.tsx, web/src/features/reactions/components/comment-form.tsx, web/src/shared/lib/i18n/en.ts, web/src/shared/lib/i18n/ru.ts, web/e2e/comment-enter.spec.ts
- [ ] T2 — The page of a post in two columns, one on a phone · AC: 023-AC3, 023-AC7, 023-AC8, 023-AC10, 023-AC11, 023-AC17 · files: web/src/features/posts/components/post-view.tsx, web/src/features/posts/components/post-header.tsx, web/src/features/posts/components/post-time.tsx, web/src/features/posts/components/post-screen.tsx, web/src/features/posts/components/post-card.tsx, web/src/features/posts/components/photo-carousel.tsx, web/src/features/reactions/components/post-actions.tsx, web/src/features/reactions/components/comments.tsx, web/e2e/post-window.spec.ts
- [ ] T3 — The window above the page · AC: 023-AC1, 023-AC2, 023-AC4, 023-AC5, 023-AC6, 023-AC18 · files: web/src/app/(main)/@window/default.tsx, web/src/app/(main)/@window/[...rest]/page.tsx, web/src/app/(main)/@window/(.)p/[id]/page.tsx, web/src/app/(main)/layout.tsx, web/src/features/posts/components/post-window.tsx, web/src/features/posts/components/post-windows.tsx, web/e2e/post-window.spec.ts
- [ ] T4 — Enter in the comments of Stories, after 022 is merged or with Agent 3's word · AC: 023-AC16 · files: web/src/features/stories/viewer/comment-form.tsx, web/e2e/comment-enter.spec.ts
- [ ] T5 — The whole run and a look with one's own eyes on a phone and a computer · AC: all · files: changes/023-comments-look/evidence.md

## Coverage matrix
| AC | Task | Proven by |
|---|---|---|
| 023-AC1 | T3 | e2e: from the feed, Explore and a profile: a dialog, the address, the page below is still there |
| 023-AC2 | T3 | e2e: «Back», Escape, the cross, a click beside: address, scroll and focus as before |
| 023-AC3 | T2 | e2e: opened directly and reloaded: the same parts, no dialog |
| 023-AC4 | T3 | e2e: the name of the author and of a comment: the profile, no dialog |
| 023-AC5 | T3 | e2e: deleted from the window over a profile: still the profile, the post is gone |
| 023-AC6 | T3 | e2e: a post deleted meanwhile: the text in the window |
| 023-AC7 | T2 | e2e: 768, 1280 and 1920 px, three shapes of photo: places of the parts, only the list scrolls |
| 023-AC8 | T2 | e2e: 360 and 767 px: the order, the field in sight at the top and at the end of the list, no sideways scroll |
| 023-AC9 | T1 | e2e: name and text on one line, the age below; the bin only for those who may |
| 023-AC10 | T2 | e2e: follow and unfollow in the header; none on one's own post |
| 023-AC11 | T2 | e2e: the focus is in the field, from the post and from the feed |
| 023-AC12 | T1 | e2e: the list was scrolled down; the new comment is first and in sight |
| 023-AC13 | T1 | e2e: Enter sends once, Shift+Enter gives two lines |
| 023-AC14 | T1 | e2e: empty, too long, on its way: no request, no new line |
| 023-AC15 | T1 | e2e: a composing Enter is not sent |
| 023-AC16 | T4 | e2e: the same three checks in the viewer |
| 023-AC17 | T2 | e2e: Escape and a link with text in the field: the question, «Cancel» keeps the text |
| 023-AC19 | T0 | e2e: the `popstate` of the first window is held back until the second one is open: it stays, «Back» closes only it |
| 023-AC18 | T3 | e2e: Tab stays inside, name of the dialog, both languages and themes, contrast |

## Risks
- `layout.tsx` of the sections is also changed by the chats (Agent 1): our change is one slot, merged by hand if needed.
- Agent 3 changes the viewer (022); T4 waits for it and nothing else depends on it.
- Many tests open the post by a link from a list: they now meet a window. Their checks stay, only the way to the post may change.
- If the evening is too short: after T1 and T2 the look and Enter are complete on the page; T3 adds the window.

## Log
- 2026-12-26 — created.
- 2026-12-26 — approved: автор в чате, «Утверждаю 023 и 024».
- 2026-12-26 — T2: its tests are in `web/e2e/post-view.spec.ts`, apart from those of the window (T3).
- 2026-12-26 — T3 also needed files the list does not name: `post-options.tsx` and `post-screen.tsx` of posts, `p/[id]/page.tsx`, `@window/page.tsx`, and `hideFromProfile` in `features/profile/api.ts` (023-AC5: the grid below loses the deleted post).
