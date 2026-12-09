# EOS Tracker

EOS is a single-page app: `index.html`, `sw.js` and `assets/`. Repo: DPSEAM/EOS-Tracker. Database: Supabase project `llwqcwrkbyniffjnwxym`. Claude project: Executive Operations System.

- Push straight to `main`. No pull request, review, reviewer or test branch.
- Versioning: each build is one commit titled `vNNN: <what changed>`, and `const BUILD` in `index.html` is set to `vNNN · YYYY-MM-DD`. Fetch and rebase on the latest `main` before choosing the number, so two sessions never ship the same one.
- What's new: with each build, add a `## vNNN · Mon D · title` entry with bullet points to the top of the `released` row in the `whats_new` table (just under the intro lines).
