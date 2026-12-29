# Continuous integration

**Applies to**: every pull request and every push to `main`. **Spec**: `specs/017-ci-github-workflow`. **Workflow file**: `.github/workflows/ci.yml`.

CI runs the same commands you run on your machine, on a clean Linux runner. It exists so that a mis-totalled bill or a broken installer never reaches `main` (constitution VI).

## 1. The pipeline

```
Pull request or push to main
        |
        v
  Quick checks ------------+
        |                  |
        v                  v
  Tests and coverage      Build
        |                  |
        +--------+---------+
                 v
            End-to-end

  Alongside, never waited on:  PR size, Dependency audit, Secret scan
```

Example: you open a PR titled `feat(core): round bill total`. Quick checks runs first (about 45 s). Tests and coverage and Build start together when it passes. End-to-end starts when both are done. A new push to the same PR cancels the older run.

## 2. Each check, and how to fix it

| Check (name on GitHub) | What it runs | Fix it locally |
|---|---|---|
| **Quick checks** | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test:scripts`, `pnpm check:migrations`, and on a PR `node scripts/ci/check-pr-title.mjs` | `pnpm format` for formatting; read the lint or type error; for migrations run `pnpm --filter @shopos/desktop db:generate` and commit the result; rename the PR to `type(scope): summary`, 72 characters or fewer |
| **Tests and coverage** | `pnpm test:coverage` (Vitest for `packages/core` and `apps/desktop`), then a coverage table in the run summary, then the SonarQube Cloud scan (section 8) | `pnpm test`; open `apps/desktop/coverage/index.html` for the uncovered lines |
| **Build** | `pnpm build`, then uploads `apps/desktop/out` for the next job | `pnpm build` |
| **End-to-end** | Playwright for Electron under a virtual display (`xvfb-run`), one retry | `pnpm build && pnpm test:e2e`; download the `playwright-report` artifact for the trace and screenshot |
| PR size (informational) | `scripts/pr-size.sh`, red over 800 changed lines unless the PR has the `mechanical` label | `pnpm pr:size`; split the PR |
| Dependency audit | `pnpm audit --prod` and `pnpm audit`, high severity and above; then `tar` must not be in the production graph (its audit exceptions are build-time only, spec 017 research F13) | Upgrade the package. A new advisory can turn this red with no code change; never silence the job. If `tar` reaches production, remove that dependency or drop the `tar` exceptions |
| Secret scan (informational) | TruffleHog over the commit range | Remove the secret and rotate it; the history still has it |

## 3. Run everything locally

```
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test:scripts \
  && pnpm check:migrations && pnpm test:coverage && pnpm build && pnpm test:e2e
```

Then the Dependency audit job's two commands, which need the network:

```
pnpm audit --prod --audit-level high && pnpm audit --audit-level high
```

Not run locally: the PR title check (it reads the PR, so run `node scripts/ci/check-pr-title.mjs "your title"` by hand), PR size (`pnpm pr:size` after pushing) and the Secret scan (TruffleHog, CI only).

### Pre-commit hook

`pnpm install` turns on `.githooks/pre-commit` (the `prepare` script sets `git config core.hooksPath .githooks`). It checks only the staged `.ts`, `.tsx`, `.mjs` and `.js` files, so a commit takes seconds, not the full Quick checks run.

```
git commit
   |
   v
staged code files --> prettier --check --> eslint
                          |                  |
                     fail: blocked      error: blocked
                     (pnpm format)      warning: shown, commit goes on
```

Example: you stage `schema.ts`. The hook prints `File has too many lines (303). Maximum allowed is 200` and the commit still goes through. You stage a file with `const x = 1` and the commit is blocked (`id-length` is an error). Skip the hook once with `git commit --no-verify`; CI still runs every check.

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:66cbc8d65e791ab5e6cfaace9d4dcf062789715bd429f36e43fbb28213dfa9dc -->

For a stacked PR, run `pnpm pr:size <target-branch>` after pushing, using the PR's actual target branch (the branch for the PR below it). Keep that branch available and up to date locally so changes from lower PRs are not counted.

<!-- /coderabbit-ai-generated:v1 -->

`pnpm test:e2e` needs `pnpm build` first. Run `pnpm test` (not `npx vitest`) because the tests run inside Electron's Node; see CLAUDE.md for the better-sqlite3 note. CI installs with `pnpm install --frozen-lockfile`: if you changed a dependency, commit `pnpm-lock.yaml`.

## 4. Which checks block a merge

The ruleset "main protection" on `main` (read on 2026-11-22) requires four status checks: **Quick checks**, **Tests and coverage**, **Build**, **End-to-end**. It also blocks deleting `main` and force pushes. PR size, Dependency audit and Secret scan are shown but not required.

Not set today, though spec 017 asks for them (task T037): requiring the branch to be up to date before merging, allowing squash merge only, and requiring a pull request. Until those are set, a stacked PR can merge without re-running on the new base, so use "Update branch" after the PR below it merges.

## 5. The 90% coverage gate

Coverage is measured on every run and shown in the run summary. The 90% threshold (lines, statements, functions, branches) is written in `config/coverage.ts` but **not enforced**: `COVERAGE_ENFORCE` is `false` until task T036 switches it on, in its own PR, after `main` measures 90% on every metric. Do not describe the gate as active before then.

## 6. Reading a run

Open the run on GitHub, then **Summary**. It lists:

- the coverage table per package (from `scripts/ci/coverage-summary.mjs`);
- **End-to-end flakes**: tests that failed once and passed on the retry (`scripts/ci/flaky-summary.mjs`). A green run can still list flakes. A test that flakes twice in a week needs an issue; see the weekly report if it is set up (task T041);
- the PR size table (pull requests only).

Artifacts on the run: `coverage-reports` and `playwright-report` (14 days), `app-build` (7 days).

## 7. Safety rules for the workflow files

- Third-party actions are pinned to a full commit SHA, with the release named in a comment.
- Workflows have read-only `contents` permission; `pull_request_target` is never used. The one secret, `SONAR_TOKEN`, is given only to the two SonarQube Cloud steps (the scan and the new-code coverage check).
- Add an exception or exclusion only with a written reason in the PR.

## 8. SonarQube Cloud (issues, hotspots and coverage of new code)

The last steps of **Tests and coverage** send the code and both `lcov.info` files to SonarQube Cloud, which then comments on the PR. Settings live in `sonar-project.properties`.

```
pnpm test:coverage --> packages/core/coverage/lcov.info  (SF:src/money.ts)
                   --> apps/desktop/coverage/lcov.info
      |
      v  sed: SF:src/money.ts --> SF:packages/core/src/money.ts
SonarQube Cloud scan (SONAR_TOKEN) --> PR comment: "Coverage on New Code"
```

The scan runs only when both reports were written and rewritten; a run whose tests crashed sends nothing, so `main` never gets a near-0% baseline. If you add a path to `COVERAGE_EXCLUDED_PATHS`, add it to `sonar.exclusions` too.

Sonar's "Coverage" is not Vitest's lines figure: it combines lines and branch conditions, so it reads lower (for example 95.7% in Sonar against 97.75% lines and 91.42% branches in Vitest).

Example: a PR adds `calculateLineAmount` with tests for 2 pcs x ₹120 = ₹240; the comment shows the share of its new lines that the tests ran.

### New code must reach 90% too

SonarQube Cloud's free gate ("Sonar way") passes new code at 80% and cannot be edited. So, on pull requests, a last step (`scripts/ci/check-new-code-coverage.mjs`) waits for the analysis, reads the PR's `new_coverage` and `new_lines_to_cover`, and fails below `COVERAGE_THRESHOLD_PERCENT` in `config/coverage.ts`. The Sonar comment still says "required ≥ 80%"; this step is the one that holds 90%.

| Pull request | New lines | Tested | Result |
|---|---|---|---|
| Docs or YAML only | 0 | 0 | Pass: nothing to cover |
| `calculateLineAmount`, good tests | 20 | 19 (95%) | Pass |
| Same, weaker tests | 20 | 17 (85%) | Fail: Sonar alone would pass it |

Fix a failure by testing the new lines; the job summary names the percentage and the line count. Run the rules' tests with `pnpm test:scripts`.

| Problem                                                           | Fix                                                                                     |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| "You are running CI analysis while Automatic Analysis is enabled" | SonarQube Cloud, project, Administration, Analysis Method: turn Automatic Analysis off  |
| "Not authorized" or a missing token                               | Make a new token (My Account, Security) and replace the `SONAR_TOKEN` repository secret |
| Coverage shows 0.0% while tests ran                               | Check the `SF:` lines in the `coverage-reports` artifact and the path rewrite step      |
| PR from a fork or Dependabot                                      | The Sonar steps skip there on purpose: GitHub does not give them the secret             |
