# Two-version deployment

- Item: two-version deployment (Model A: one branch, live and playtest builds).
- Branch and worktree: `main` (the `playtest` branch and its worktree were retired 2026-12-04).
- Earlier notes: none.

## 2026-12-04 checkpoint

- Task: Build live and playtest from the same branch. Live keeps `1.51.28b`. Playtest reads the candidate and counter from `dev/app/index.html` and builds `1.51.29-playtest.1`.
- Checkout: `public` tracks `origin/main` and started at `8ee16ae`. Changes are in the working tree.
- Changes: `make-deploy.sh` allows both channels on `public` and `main`, validates the channel version, strips candidate metadata from live HTML, and compares repeat playtest versions against the committed deployment. The generated `deploy/playtest/app/` was refreshed from a temporary copy of the checkout. The temporary build omitted deployment configuration and the checkout retained its existing playtest Drive configuration, which matches `deploy-config/drive-config.js`.
- Verification: Strict release consistency passed 3 checks each for live, playtest with the live changelog heading, and playtest with a bare candidate heading in a temporary copy. Deploy content passed 57 checks. An isolated live rebuild hit the existing version gate with both the baseline and updated builders because the live sources already differ from the released output.
- `make-deploy.test.js` passed 24 checks. Channel suites passed 5 checks each across all three files. Transaction suites passed 6, 3, 6, 5, and 4 checks in file order. All final runs reported zero failures. Only targeted tests were run.
- Next step: Review the builder and regenerated playtest diff. The owner controls any commit or publication.

Codex usage, 2026-12-04 15:55 EST: weekly usage and reset unavailable (`/status` not provided).

## Closed 2026-12-05

- Closed by the owner on 2026-12-05. Index row moved to Closed in docs/handoff.md.
