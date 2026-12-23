# ADR-0003: The backend is TypeScript with Prisma 7, and raw SQL is allowed only in its safe form

- **Status:** accepted
- **Date:** 2026-12-23

## Context
The author chose Prisma instead of `pg` with plain SQL, and TypeScript for the backend, as in the task manager backend. Prisma 8.0.1 was published on 22 December 2026, one day before this plan, and works differently from 7. 001-AC37 requires the project check to fail when a query is glued together with data.

## Decision
- The backend is TypeScript: `tsx` runs it during development, `tsc` builds it for Render, `strict` is on.
- Prisma `7.10` with the generator `prisma-client` and the PostgreSQL adapter `@prisma/adapter-pg`. All Prisma packages have the same version. The generated code is not stored in the repository.
- Ordinary queries go through Prisma's methods. Raw SQL is written only as a tagged template, `` prisma.$queryRaw`… ${id}` ``, where Prisma sends the value separately from the query.
- ESLint refuses `$queryRawUnsafe`, `$executeRawUnsafe`, `Prisma.raw`, and `$queryRaw(…)` or `$executeRaw(…)` called with a ready string.

## Alternatives considered
- **`pg` with plain SQL** — more code for posts, likes and follows, and no ready tool for changing tables.
- **Plain JavaScript with Prisma 6** — the previous version of this plan. No types from the tables, and two major versions behind from the first day.
- **Prisma 8** — one day old, with a new way to describe tables; too risky before 26 December.

## Consequences
- Tables live in `backend/prisma/schema.prisma`, their changes in `backend/prisma/migrations`. The first ones come with feature 002.
- `prisma generate` must run after installing and after every change of the schema.
- `prisma migrate dev` needs a local PostgreSQL user that may create databases. On Render only `prisma migrate deploy` runs.
- Two people changing tables at once can conflict: take `main` first, then create the migration.
- Prisma 7 has not been tried on this computer yet. Task T3 checks it first; if it does not work, we return to 6.19 while there are no tables.
