# ADR-0004: The site uses Redux Toolkit with RTK Query for data and shadcn/ui for basic components

- **Status:** accepted
- **Date:** 2026-12-23

## Context
The author asked for RTK Query and shadcn/ui and has used both in other projects. The first version of the plan had axios and TanStack Query, which do the same job as RTK Query.

## Decision
- RTK Query is the only way the site asks the backend. axios, TanStack Query and zustand are not installed.
- The Redux store is created once per page visit in a client provider (`useState(makeStore)`), never as a shared constant.
- shadcn/ui components (Radix version) are copied into `web/src/shared/ui`, one by one, when a screen needs them.

## Alternatives considered
- **TanStack Query with axios** — as in the task manager; equally good, but two tools for one job if RTK Query is also there.
- **All shadcn/ui components at once** — dozens of files nobody uses.

## Consequences
- A store shared by all requests on the server could show one visitor's data to another, so the provider is the only place that creates it.
- Each feature adds its requests with `baseApi.injectEndpoints` in its own folder, so two people do not edit one file.
- shadcn/ui gives behaviour (menus, dialogs, keyboard); colours and sizes are ours, to look like Instagram.
