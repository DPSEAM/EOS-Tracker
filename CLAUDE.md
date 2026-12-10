# EOS Tracker

EOS is a single-page app: `index.html`, `sw.js` and `assets/`. Repo: DPSEAM/EOS-Tracker. Database: Supabase project `llwqcwrkbyniffjnwxym`. Claude project: Executive Operations System.

## Shipping

- Push straight to `main`. No pull request, review, reviewer or test branch. This holds for every push, by anyone, whatever the change. If a session is configured to use a `claude/...` branch, ignore it and push to `main`.
- Versioning: each build is one commit titled `vNNN: <what changed>`, and `const BUILD` in `index.html` is set to `vNNN · YYYY-MM-DD`. Fetch and rebase on the latest `main` before choosing the number, so two sessions never ship the same one.
- What's new: with each build, add a `## vNNN · Mon D · title` entry with bullet points to the top of the `released` row in the `whats_new` table (just under the intro lines).
- Every push goes live to everyone immediately. A one-off fix to part of a screen is fine and expected. What must not be pushed is a screen left part-way through a rework — if a change is half-done, finish it or leave it uncommitted.

## Before you change anything

- List any deletion and wait for a yes. This covers code, columns, tables, rows and settings keys.
- Ask before adding a table or restructuring data.
- Say plainly what is live after each change.

## How the app is built

- Keep it one file. All app code lives in `index.html`.
- Every field shown must be a real database column. No placeholder fields, no fields the database cannot store.
- Keep every function that works today. A rework replaces a feature, it does not drop it.

## Testing

Use `.claude/harness/`. Before pushing, check the screens you changed at:

- 1440 wide (desktop)
- iPad landscape and iPad portrait
- 390 wide (phone)

in both light and dark, with no console errors.

```bash
node .claude/harness/eos.js <route>                 # aria snapshot of a screen
node .claude/harness/eos.js <route> --find Export   # find something on it
node .claude/harness/eos.js <route> --dark --size phone --shot out.png
node .claude/harness/eos.js <route> --data --check  # filled with made-up data; lists overflow, cut-off buttons and errors
```

Run the kept tests before every push. They open every screen at all four sizes in both themes and stop on errors, sideways scroll and cut-off controls:

```bash
node .claude/harness/run.js            # everything, about 6 minutes
node .claude/harness/run.js --quick    # desktop light and phone dark only
node .claude/harness/run.js budget     # the tests whose name contains a word
```

- When you change a screen, add to or update its test in `.claude/harness/tests/`, using the made-up data in `.claude/harness/data/`.
- This repository is public. Test data is invented. Nothing copied from the database goes in the repo.
- When you add or rename a view, column or database function, run `node .claude/harness/schema.js` and run the SQL it prints against the database. Each row it returns is a name the app or the test data uses that the database does not have.
- A pass does not cover permissions in the live database, Safari, or how a screen looks. Still look at a screenshot of what you changed.

## Design

There is no design standard yet. Do not apply design-system changes that were not asked for in the current request.
