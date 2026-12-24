# ADR-0013: Photos are sent first, then the post is created once

- **Status:** accepted
- **Date:** 2026-12-24

## Context
A post has up to 30 photos, and the connection can break at any moment. Nobody may see a post without some of its photos (005-AC23), a repeated sending must not create a second post (005-AC22), photos that never got into a post must be deleted within a day (005-AC24), and the limits must hold when many requests come at once (005-AC35). Two tables and the file storage cannot be changed in one transaction.

## Decision
- **Photos first.** Each photo is sent by its own request and gets a row in `Photo` without a post. Then one request creates the post and attaches the photos, in one transaction: all of it or nothing.
- **The row before the files.** The names of both files are chosen and written to the database before the files are saved. So the database knows about every file, even when the server stops halfway. A photo can join a post only after both files are saved.
- **One sending, one post.** The window makes a random `requestId` when it opens and sends it with the post. The pair of author and `requestId` is unique. When it already exists, the server answers with the post it has, before looking at limits and photos.
- **Limits in the database.** Posts and photos of the last hour are counted from their rows, deleted posts too. The request first locks the row of the account, so requests of one person go one after another. A restart does not reset these limits, unlike those of ADR-0007.
- **Cleaning.** When the server starts, and every hour after that, it deletes photos without a post that are older than 6 hours: first it marks them as not ready, then deletes the files, then the rows. What did not work out is repeated next time.
- **Deleting a post only hides it**: `deletedAt` is set, everything else stays for the archive (016).

## Alternatives considered
- **All photos and the caption in one request** — up to 30 photos at once in the server's memory, no progress, and everything again after a break.
- **A post in the state "draft", filled up photo by photo** — every query of every feature would have to remember to leave drafts out.
- **The browser chooses the number of the post itself** — the number is in the link `/p/…`, and a foreign number could be guessed at by trying to take it.
- **A scheduled job on Render** — free Render has none, and waking the server on a schedule is not allowed (ADR-0008).

## Consequences
- While the server sleeps nothing is deleted; it catches up after waking up.
- The author's window can stay open longer than 6 hours: then the server says that the photos are gone, and the window sends them again (005-AC87).
- 010 and 012 can use the same table of files or repeat this order in their own.
- Every new way to attach a photo must check the owner, the saved files and the absence of a post, as `post.service.ts` does.
