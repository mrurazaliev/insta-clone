# ADR-0010: All files are private and are opened by a link that works for 15 minutes

- **Status:** accepted
- **Date:** 2026-12-24

## Context
Photos and videos live in Neon Object Storage, which speaks the S3 protocol (CR-003). Files of closed accounts, chats and the archive must not open by a guessed or an old link (R-053). An account can be closed at any moment, and then its earlier public files must become closed too.

## Decision
- One private bucket, `files`. Nothing in it is public, whoever the author is.
- `file.service.ts` is the only code that knows about the storage: `saveFile`, `deleteFile`, `fileLink`. The database keeps the key of a file, never a link.
- A key is a random UUID. It says nothing about the author or the post.
- The feature that shows a file first checks the access, then asks for a link. The link is signed on our server without a request to the storage.
- The browser may load images and videos only from our site and from this bucket (`img-src`, `media-src`).
- Packages: `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner`. They read the settings under the names Neon gives them (`AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`).

## Alternatives considered
- **A public bucket for open accounts** — closing an account would mean moving its files, and old links would keep working.
- **Files through our server** — free Render is slow, and every photo would use its memory and traffic.
- **Neon's own `files-sdk`** — one more layer over the same packages, tied to one company.

## Consequences
- Every link is new, so the browser does not reuse a photo it loaded by an earlier link. Downloads are limited to 5 GB a month together with the database: feature 005 should send small copies of photos.
- A page that stays open longer than 15 minutes must ask for its data again to show photos it has not loaded yet.
- Tests of files need the internet and the keys of `insta-clone-dev`.
