---
status: review
change: "033"
---

# 033 — Evidence

## Evidence
Browser tests: `web/e2e/menu-look.spec.ts` (AC1–AC8), `web/e2e/search-field.spec.ts` (AC9–AC13).

| AC | Status | Evidence |
|---|---|---|
| 033-AC1 | ✅ | tests `[033-AC1]`; [wide](evidence/wide-more.png), [phone](evidence/phone-explore.png) |
| 033-AC2 | ✅ | tests `[033-AC2]`; [wide](evidence/wide-people.png) |
| 033-AC3 | ✅ | tests `[033-AC3]` |
| 033-AC4 | ✅ | tests `[033-AC4]`, `[017-AC6]` |
| 033-AC5 | ✅ | tests `[033-AC5]`; [wide](evidence/wide-more.png), [phone](evidence/phone-more.png) |
| 033-AC6 | ✅ | tests `[033-AC6]` |
| 033-AC7 | ✅ | tests `[033-AC7]`; [phone](evidence/phone-appearance.png) |
| 033-AC8 | ✅ | tests `[033-AC8]` |
| 033-AC9 | ✅ | tests `[033-AC9]`; [wide](evidence/wide-explore.png) |
| 033-AC10 | ✅ | tests `[033-AC10]`; [wide](evidence/wide-people.png) |
| 033-AC11 | ✅ | tests `[033-AC11]`; [wide](evidence/wide-people.png) |
| 033-AC12 | ✅ | tests `[033-AC12]`; [wide](evidence/wide-explore.png), [phone](evidence/phone-explore.png) |
| 033-AC13 | ✅ | tests `[033-AC13]`: both themes and languages, 360 to 1920 px; at 375 px every button is at least 44 px and inside the screen |

## Checks (27 December 2026, on ae798dd)
- [x] typecheck and lint of the site
- [x] unit tests of the site: 179 of 179. One run before it, beside the lint and the typecheck, took 57 seconds instead of 5 and had one failure, whose name was not kept; the next run was clean
- [x] browser tests around the change, in three runs: 162 of 169; the files of the seven failures again, 75 of 76; after the last repairs menu-look, search-field, more-menu, preferences, theme and language, 46 of 46
- Four of the seven failures went away after `prisma generate`: the tables had changed in the joined branch. Three were tests: two did not press «Back», one pressed a key before the focus had moved

## Not proven
- The whole browser run: it belongs to the lead, after the join.
- The joined result with 034 and 035: those branches remain separate.
- Other browsers than Chromium, a real phone.

## Lead review and verification — 27 December 2026

Reviewed the changes on `926804b` against the approved spec and plan: the custom icons, active state, own photo and its cache updates, notification dot and accessible count, the pages of «More» and their focus, search clearing and its address, people rows and the optional tall grid. No blocking code findings in this scope. No application code was changed during this review.

One documentation correction: the opening description of `specs/app-shell.md` still promised a visible number at Notifications. It now agrees with 033-AC4: a dot is visible and the number is heard by screen readers.

### Separate test runs

Windows, Node.js 24.15.0, Playwright 1.66.1, Chromium Headless Shell revision 1260. Each browser file ran in a separate command, `npm.cmd run e2e -- <file> --workers=1`, from this worktree's `web` directory. The files were run sequentially; no skipped tests or retries. Results are also recorded in [verification.json](evidence/verification.json).

| File | Passed | Failed |
|---|---:|---:|
| `menu-look.spec.ts` | 7 | 0 |
| `search-field.spec.ts` | 9 | 0 |
| `more-menu.spec.ts` | 14 | 0 |
| `preferences.spec.ts` | 10 | 0 |
| `theme.spec.ts` | 3 | 0 |
| `language.spec.ts` | 3 | 0 |
| `layout.spec.ts` | 4 | 0 |
| `notifications-new.spec.ts` | 7 | 0 |
| `offline.spec.ts` | 5 | 0 |
| `waking-menu.spec.ts` | 14 | 0 |
| `search-look.spec.ts` | 3 | 0 |
| `search.spec.ts` | 7 | 0 |
| `search-posts.spec.ts` | 5 | 0 |
| `explore.spec.ts` | 7 | 0 |
| **Browser total** | **98** | **0** |
| `test/i18n.test.ts` (Vitest, `--maxWorkers=1`) | 8 | 0 |
| **Total** | **106** | **0** |

`npm.cmd --prefix web run typecheck`, `npm.cmd --prefix web run lint` and `git diff --check` passed. Backend files did not change in 033, and backend tests were not rerun. The rest of the web unit suite and the full browser suite were not rerun in this pass.

The worktree has no `backend/.env`. Existing settings from the main working directory were loaded into process memory for each browser command. The database URL was restricted to localhost and a name ending in `_test`; environment files were not copied, edited or printed. PowerShell used `npm.cmd`, without changing the script execution policy.

### Pictures

The six pictures linked above were refreshed from the passing `search-field.spec.ts` run and inspected. `phone-more.png` and `phone-appearance.png` are 375 × 700 px, English/light; `phone-explore.png` is 375 × 800 px, Russian/dark; `wide-*` are 1280 × 800 px, Russian/dark. Two phone pictures are byte-identical to the earlier captures. The people and solid-colour pictures are test fixtures, with no personal data. The private reference pictures were read locally and were not copied into this change.

### Before joining

- Read-only merge preview: common branch `34f30fe`, 033 source `926804b`, merge base `da39324c34ff27da558a49a1ab7d69701176fe65`. `git merge-tree <base> <common> <033>` produced no conflict markers. Both sides changed the two translation files; the preview combined them without conflicts. This is a textual preview, not a build or test of joined code, and does not include uncommitted changes in the common worktree.
- The common worktree's existing edits in `web/e2e/posts.ts` and `web/e2e/reel-publish.spec.ts` were preserved. The unrelated `.workflow/`, `docs/GUIDE.md` and `web/AGENTS.md` were not touched.
- When 035 is joined later, `menu-look.spec.ts` `[033-AC3]` must follow the new Edit profile link to settings: 033 currently tests the earlier form button. The Settings row in «More» belongs to the integration step after the branches are joined.
- No push or merge was performed. 034 and 035 were not reviewed or joined in this pass. 036 was not started.

Real phone hardware, Safari, Firefox and the published site remain unverified. Status stays `review`, pending the author's separate permission to join the branch.
