---
status: review
change: "020"
---

# 020 — Evidence

Written on 28 December 2026 for the archive.

## Evidence
`demoSite` is `backend/test/demoSite.test.ts`: the script runs on the test database with the storage in memory. `demo` is `backend/test/demo.test.ts`: where it may run.

| AC | Status | Evidence |
|---|---|---|
| 020-AC1 | ✅ | test `[020-AC1]`: demoSite |
| 020-AC2 | ✅ | test `[020-AC2]`: demoSite |
| 020-AC3 | ✅ | tests `[020-AC3]`: demoSite, 2 tests |
| 020-AC4 | ✅ | tests `[020-AC4]`: demoSite, the feed and the row of Stories |
| 020-AC5 | ✅ | test `[020-AC5] [020-AC18]`: demoSite |
| 020-AC6 | ✅ | test `[020-AC6]`: demoSite |
| 020-AC7 | ✅ | test `[020-AC7] [020-AC18]`: demoSite |
| 020-AC8 | ✅ | test `[020-AC8]`: demoSite |
| 020-AC9 | ✅ | tests `[020-AC9]`: demo, the new wording of 26 December |
| 020-AC10 | ✅ | test `[020-AC10]`: demo; the command stands in `render.yaml`. A real publication was not watched, see below |
| 020-AC11 | ✅ | tests `[020-AC11]`: demo, demoSite |
| 020-AC12 | ✅ | tests `[020-AC12]`: demo |
| 020-AC13 | ✅ | test `[020-AC13]`: demoSite. Three Reels, the criterion allows up to 6: in the others people could be recognised |
| 020-AC14 | ✅ | test `[020-AC14]`: demoSite |
| 020-AC15 | ✅ | test `[020-AC15]`: demoSite |
| 020-AC16 | ✅ | test `[020-AC16]`: demoSite |
| 020-AC17 | ✅ | test `[020-AC17]`: demoSite |
| 020-AC18 | ✅ | tests `[020-AC18]`: demoSite, 3 tests |
| 020-AC19 | ✅ | test `[020-AC19]`: demoSite |

## Walk
Two runs of the command by hand on an empty test database with the storage in memory, 26 December: 11.2 s and 3.8 s, 13 Stories, nothing twice (the log of the plan).

## The joined code (4bd744f, quoted from the common run of 28 December 2026)
- [x] the server: 1212 of 1212, both files above among them

## Not proven
- The publication on Render with this command, and whether Render makes `DEMO_PASSWORD` for a service that exists already: nobody wrote down such a check.
- The real storage of `insta-clone-dev`.
- `specs/` does not change, as the spec says: the command is in `README.md`.
