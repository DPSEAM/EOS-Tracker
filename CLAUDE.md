# EOS Tracker — working agreement for Claude sessions

EOS is a single-page app (`index.html`, plus `sw.js` and `assets/`) backed by the Supabase
project `llwqcwrkbyniffjnwxym`. Three people develop it, each through their own Claude sessions:

| Developer    | people.id                              | Email                    |
|--------------|----------------------------------------|--------------------------|
| Sam Goodwin  | `0900c4fe-4d31-4277-bcca-e4ded278a758` | samgoodwin@beverlyma.gov |
| Eric Barber  | `70d3cc82-21cb-45a9-88b3-47dab68cf606` | ebarber@beverlyma.gov    |
| Mike Collins | `b2c3d4e5-0002-0002-0002-000000000002` | mcollins@beverlyma.gov   |

(There are other "Eric Barber" / "Eric" rows in `people`; the one above is the City employee with a login.
There are also other Mikes in `people` — Mike Burke, Mike Cahill, Mike Rotondo — the developer is Mike Collins.)

## The development backlog is a work order

All EOS development work is tracked as tasks on **WO #385 "EOS Software Development"**
(`work_orders.id = 6e39abee-f114-4db0-9d4b-142a98fee390`, also stored in `settings.eos_dev.work_order_id`).

- Sam, Eric and Mike are all people on the work order (`v_work_order_people`). Sam is owner and lead worker;
  change requests from What's new go to Sam for approval and become tasks here. A person appears on the work
  order by being a task's labor, so a new developer is added by giving them a task here.
- **Every task has exactly one assignee**: `tasks.labor_ids` holds a single id, Sam's, Eric's or Mike's.
- Open tasks appear in What's new → Coming, In Progress first.

## Record numbers (v313, task 27-01565)

- Tasks, work orders, projects, requests and work packages are numbered **fiscal year + 5 digits**, each with its letter:
  `T-27-01565`, `W-27-00385`, `P-27-00041`, `R-27-00001`, `WP-27-00004` (requests and work packages since v389).
  They are stored as one integer, `FY*100000 + number` (`tasks.task_number = 2701565`). The fiscal year
  starts July 1, so FY27 runs July 1, 2026 to June 30, 2027.
- New numbers come from the `ab_eos_number` insert trigger and the `id_counters` table, and the count
  restarts at 00001 every July 1. Never assign numbers yourself.
- To show a number, use `eos_ref()`, `eos_task_ref()`, `eos_wo_ref()`, `eos_project_ref()`, `eos_request_ref()` or
  `eos_package_ref()` in SQL, and `recRef()`, `taskRef()`, `woNum()`, `projRef()`, `rqRef()` or `pkRef()` in the app. Never use `lpad`/`padStart` with `W-` or `P-`.
- To find a record from typed text, use `refFind()`. It also understands old references like `#01565` or `W-0385`.
- WO #385 "EOS Software Development" is now `work_order_number = 2700385`; look it up by its id, as below.
  Assets keep their own ID convention, set per layer in GIS. Equipment inside a facility (a pumping station's pumps, motors, wetwell ...) follows the
  vertical hierarchy scheme in `settings.asset_id_scheme`: `SWRPST-380001` station, `SWRPMP-380001` pump, `SWRMOT-380001` motor. The database sets those IDs and the
  parent / top-level links; add equipment with `eos_asset_hierarchy_add`, never by typing an ID.

## Starting a session: "continue where I left off"

1. Work out who the session is for. A session is set up for one developer (the user says so, or it was
   recorded at the start of the conversation). If it isn't clear, ask: "Is this session for Sam, Eric or Mike?"
2. Look up that developer's open tasks on WO #385:

   ```sql
   select t.id, t.task_number, t.title, t.status, t.instructions, t.next_steps, t.last_modified
     from tasks t
    where t.work_order_id = '6e39abee-f114-4db0-9d4b-142a98fee390'
      and t.labor_ids = array['<developer people.id>']::uuid[]
      and t.status not in ('Completed','Complete','Canceled','Cancelled')
    order by (t.status = 'In Progress') desc, t.last_modified desc;
   ```

3. **Where they left off** = their task that is `In Progress` (most recently modified first). Read its
   `instructions`, `next_steps` and its notes (`notes` table, `work_order_id`/task link) before changing code.
   If nothing is In Progress, list their Planned tasks and ask which one to pick up.
4. Only work on tasks assigned to the developer this session is for. If a task assigned to another
   developer needs to change, say so instead of doing it.

## While working and at the end of a session

- When you start a task, set its `status` to `In Progress`.
- Before stopping, write `next_steps` on the task (what is done, what is left, any open questions) so the
  next session — yours or another developer's — can resume from the record alone.
- When the work is shipped, set `status` to `Completed`.
- New work found along the way becomes a new task on WO #385 assigned to the developer who will do it.

## Shipping a build

- Each release is one commit titled `vNNN: <what changed>`, and `const BUILD` in `index.html` is bumped to the
  same `vNNN · YYYY-MM-DD`.
- Sam, Eric and Mike all push to this repo. Fetch and rebase on the latest main before bumping the build number,
  so two sessions don't ship the same `vNNN`.

## Everything goes to main (Sam, Dec 2, 2026)

- `main` is the only branch that is kept. Finished work is pushed to `main` in the same session, without asking first:
  this is the standing permission to push to `main` for Sam's, Eric's and Mike's sessions. A build is shipped only when
  its `vNNN` commit is on `main`.
- A session may be handed a working branch of its own (`claude/...`). Use it only as a scratch copy: put the work on top
  of the latest `main`, push it to `main`, and never leave the only copy of a change on the working branch.
- Do not create other branches (`design/...`, `wip/...`, `release/...`, `test`). Work that is not ready for everyone is
  not pushed; its state is written in the task's `next_steps` instead.
- If a push to `main` is refused, say so plainly, name the branch that holds the work, and write that branch name in the
  task's `next_steps`.

## System documentation kept in step with the system

- The Knowledge Base entry **"Why documents are found where they are"** (`docs.key = document-location-guide`, System docs, level 6)
  explains how a document gets its place on the map and lists the ingest rules.
- Its counts and its ingest-rules section rebuild themselves every night (`eos_kb_location_guide_refresh()`, cron job
  `eos-kb-location-guide`). Never edit those two sections by hand; the next run replaces them.
- The rest is written by hand. The same nightly run fingerprints the placement functions, the triggers on `documents`,
  `document_locations` and `document_drawings`, and the two document cron jobs. When any of them changes it opens a task on
  WO #385 for Eric, naming what changed. If your work changes how a document is placed, update the entry in the same session
  and finish that task. To watch another function, add its name to the list inside `eos_kb_location_guide_refresh()`.

## Tools in the repo

- **Opening the app to check a change.** `.claude/harness/eos.js` opens the real `index.html` signed in as a made-up person
  with stand-in data, so a session can look at a screen, take screenshots and run checks without touching live records;
  `.claude/harness/check.js` is the syntax check. Real rows pulled for a test stay in a scratchpad, never in the repo.
- **No design standard for now (Sam, Dec 2, 2026).** The written design standard, the design check and the module list
  were removed while the app and its modules are still being decided. Match the look of the screen you are working on;
  do not restyle a screen to a standard. Sam will write the formatting, layout and styling standard once the modules settle.
