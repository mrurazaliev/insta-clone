# ADR-0015: A saved view is what hides a Story

- **Status:** accepted
- **Date:** 2026-12-25

## Context
A Story disappears for a viewer when they close the viewer (CR-007), but stays for its author and for those who have not seen it. While the viewer is open, the person can go back, like and comment. The server cannot know whether a viewer is open: a tab can be closed, reloaded or lose the internet at any moment. Links to files work for 15 minutes (ADR-0010).

## Decision
- The view is saved the moment a Story is shown. From then on the row, `/stories/{name}` and new links leave this Story out for this person. Nothing has to be reported when the viewer closes.
- The open viewer keeps its own copy of the list and of the links it was given. That is what going back works on.
- The list of Stories has no links. A link is asked for one Story at a time, when it is about to be loaded. So it is fresh, and only two Stories are loaded at once.
- Likes and comments are accepted for a watched Story as long as it is active. The server does not try to guess whether the viewer is still open.
- One row holds the view and the like of one person for one Story. A like is a mark in this row, so it always comes with a view, and there can be only one of each.
- Which Stories exist for whom is decided by two conditions in one file: `available` and `unseen` in `story.service.ts`. 004 and 008 narrow them there.

## Alternatives considered
- **Tell the server when the viewer closes** — the message is lost exactly when a tab is closed or the internet is gone, and the Story would come back.
- **Hide watched Stories only on the site** — another device or a direct request would show them again.
- **Separate tables for views and likes** — two rows to keep in step, and the list with hearts would have to join them.

## Consequences
- Whoever closes a Story after a second does not see it again.
- If the view could not be saved at all, the Story comes back once more.
- Coming back to a watched Story after more than 15 minutes can fail: it gets no new link.
- 009, 016 and 017 have to decide what a watched Story shows in a chat, in Highlights and behind a notification.
