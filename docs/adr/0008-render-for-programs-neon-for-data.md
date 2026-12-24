# ADR-0008: The site and the server run on Render, the database and files live in Neon, and `main` is published by itself

- **Status:** accepted
- **Date:** 2026-12-24

## Context
The site must open from the internet for free (R-066, CR-003). Free Render deletes a database after 30 days, has no disk, no shell and no command that runs between the build and the start. It sleeps after 15 minutes. Free Neon keeps a database without an end date, but gives 100 hours of computing a month, and a database that is asked something every few minutes never sleeps.

## Decision
- `render.yaml` in the repository describes both free services in Frankfurt. Secrets are not in it: Render asks for them once or makes them itself.
- A push to the published branch updates only the service whose folder changed.
- The server's tables are updated at the very end of its build (`prisma migrate deploy`). A failed build or start leaves the previous version running.
- **A migration must not break the version that is already running.** Between the build and the start, and after a failed start, the old server works on the new tables. So a migration only adds: a new column is optional or has a default. Something is removed or renamed one update later, when no running version uses it.
- `GET /api/health`, which Render asks every few seconds, says only that the server has started. It does not touch the database.
- Neon has two projects: the published one and `insta-clone-dev` for developers and tests. The keys of one do not open the other. Developers keep their own local PostgreSQL.

## Alternatives considered
- **The database on Render** — deleted with all accounts at the beginning of February.
- **One Neon project with a branch for development** — a branch starts as a copy of real accounts, and both share one monthly limit.
- **Services made by hand in the Render dashboard** — works, but the settings are not in the repository. It stays as the plan B.
- **Updating the tables when the server starts** — every waking up would take longer.

## Consequences
- `BACKEND_URL` is needed when the site is built, so the server's address is written in `render.yaml`.
- Render builds with development packages (`npm ci --include=dev`), because TypeScript and Prisma's tool are among them.
- The site and the server are updated separately and can differ for a few minutes.
- Nobody may keep the services awake on a schedule: 750 free hours a month are shared by both.
