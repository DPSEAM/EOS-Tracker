# Work space temporary layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In a work space, Money Mode or Meeting Mode, let a person change a window's module, expand a window over its neighbours, reset to the saved space, or save the current arrangement as a named work space.

**Architecture:** A temporary layer `WS.tmp` (rectangles, hidden zones, zone modules) sits over the saved space returned by `wsActive()`. `wsScreenOf(w, 0)` returns the layer's view of monitor 0 when it exists, so render, tabs, and record routing keep working. The layer lives in `sessionStorage` and is never written to the profile until Save.

**Tech Stack:** Single file `index.html` (vanilla JS), Supabase RPC `eos_set_my_profile` via existing `wsStore`, test harness `.claude/harness/eos.js` (Playwright).

**Spec:** `docs/superpowers/specs/2026-12-09-workspace-temporary-layout-design.md`

## Global Constraints

- Ship as one commit `vNNN: <what>` with `const BUILD` bumped to `vNNN · 2026-12-09` (fetch and rebase on latest `main` first, then push to `main`). Task T-27-03774 (`55024047-7c45-4acc-a1a4-6365979369fc`), assignee Eric.
- Match the look of the existing `.ws-h` header and `#wsTopBar` controls; no restyling, no design standard.
- Nothing about the temporary layer reaches the profile until the person presses Save.
- Main monitor only (`WS.screen===0`); monitor windows and `PANE` pages never show the new controls.
- Money Mode and Meeting Mode must work the same way as a work space (their saved space comes from `wsModeSpace()`).
- Zone indexes stay stable: a hidden (covered) zone keeps its index so its module returns on Restore.

## Review Focus

- A refresh while a layer is active keeps the arrangement (same tab); closing the tab drops it.
- Switching the active work space, or turning a mode on/off, discards the old layer instead of applying it to the wrong space.
- Changing the module of the window that holds the active record clears that window's breadcrumb trail and the active record.
- Expanding over the window that holds the active record clears the active record rather than leaving a hidden window as the filter source.
- Save with an empty name is refused; saving a layout equal to a preset stores the preset id; "Modified" disappears when the layer equals the saved space.
- In Tabs view, Expand is not offered (every window is already full size); Change still works.

---

## File Structure

Only `index.html` changes (the app is one file): a new block of pure geometry helpers next to `WS_LAYOUTS` (~line 39683), edits to `wsScreenOf`, `wsRender`, `wsTop`, the click handler (~39917), and `wsEditor` (~40191). Tests are throwaway harness scripts in the scratchpad, not committed.

### Task 1: Geometry helpers and the temporary layer

**Files:**
- Modify: `index.html` (after `wsLayout`, ~39684; `wsScreenOf` ~39717)
- Test: scratchpad `ws/t1.js` (harness, evaluates the helpers in the page)

**Interfaces:**
- Produces:
  - `wsRectsOf(SC) -> [[x,y,w,h]…]` : rectangles of a screen object (`SC.rects` if `SC.layout==="custom"`, else `wsLayout(SC.layout).r`).
  - `wsExpand(rects, hidden:number[], i) -> {rects, hidden}` : grows rectangle `i` to the largest axis-aligned rectangle containing it that overlaps no visible window that is not fully inside the grown area; windows fully inside become hidden. Returns inputs unchanged when nothing can be absorbed.
  - `wsPresetFor(rects) -> string|null` : id of a `WS_LAYOUTS` entry whose rectangles equal `rects` (order-insensitive, tolerance 0.001).
  - `WS.tmp` : `null | { base:string, rects:[[x,y,w,h]…], hidden:number[], zones:{[i]:{m?,c?}} }`, where `base` is `"<mode>|<space id>"` (mode is `ws`, `money` or `meeting`).
  - `wsTmpGet() -> WS.tmp|null` (returns null and clears it when `base` no longer matches the current space), `wsTmpSet(t|null)` (writes `sessionStorage["eos_ws_tmp"]`, calls `wsRender()`).
  - `wsScreenOf(w,0)` returns `{ layout:"custom", rects, zones, hidden }` when `wsTmpGet()` exists.

- [ ] **Step 1: Write the failing test** in `ws/t1.js`: start the harness with `me.workspaces` holding one space `{id:"w1",name:"Mine",layout:"1+2",zones:{0:{m:"projects"},1:{m:"workorders"},2:{m:"tasks"}}}`, then in the page assert: `wsExpand(wsLayout("1+2").r, [], 2)` returns rects whose index 2 is `[.5,0,.5,1]` and `hidden` equals `[1]`; `wsPresetFor([[0,0,.5,1],[.5,0,.5,1]])==="2"`; `wsPresetFor([[0,0,.3,1],[.3,0,.7,1]])===null`; expanding index 0 of layout `"3"` returns hidden `[1,2]` and rect `[0,0,1,1]`; restoring is just `wsTmpSet(null)`.
- [ ] **Step 2: Run it** (`node ws/t1.js`); expected FAIL: `wsExpand is not defined`.
- [ ] **Step 3: Implement** the helpers and `WS.tmp` plumbing in `index.html`. `wsExpand` tries growing right, left, down, up greedily while every window it would touch is fully inside the grown rectangle; then hides those windows. Restore a single expanded window by un-hiding the windows its original rectangle no longer overlaps and restoring its base rectangle (`wsRestore(rects, hidden, i, baseRects)`).
- [ ] **Step 4: Re-run** `node ws/t1.js`; expected `ALL_OK`, `page.errors` empty.
- [ ] **Step 5: Commit later with the build** (single `vNNN` commit at the end; no intermediate commits to `main`).

### Task 2: Render the layer; Change and Expand on each window header

**Files:**
- Modify: `index.html` `wsRender` (~39761), the `.ws-h` template (~39787), the click handler (~39917), CSS near `.ws-h` (~1766)
- Test: scratchpad `ws/t2.js`

**Interfaces:**
- Consumes: Task 1 (`wsRectsOf`, `wsExpand`, `wsTmpGet/Set`, `WS.tmp.hidden`).
- Produces: header buttons `data-wschg="<zone>"` (Change) and `data-wsexp="<zone>"` (Expand / Restore), a menu `#wsChgMenu` listing `wsGroups()` then the group's views from `wsModules()` (same labels as the editor), and `wsChangeZone(i, moduleKey)`.

- [ ] **Step 1: Write the failing test**: with the space above at 1400×900, assert `#wsDock .ws-z` has 3 zones; click `[data-wschg="0"]`, choose Mapping; assert zone 0's iframe `src` contains `#/map` and zones 1 and 2 iframes did not reload (same element identity); click `[data-wsexp="2"]`; assert zone 2 spans the right half (`width ≈ 50%`, `height ≈ 100%`) and zone 1 is hidden; click Expand again (now Restore) and assert zone 1 is back; assert `localStorage`/profile calls recorded in `page.asked` do not include `rpc:eos_set_my_profile`.
- [ ] **Step 2: Run it**; expected FAIL (no `[data-wschg]`).
- [ ] **Step 3: Implement.** `wsRender` computes `L={r:wsRectsOf(SC)}`, keeps the dock signature as `w.id` plus the base layout (not the changed rectangles) so frames are not rebuilt when a layer changes, adds `hidden` class (`display:none`) to hidden zones, and drops them from `WS.frames`-driven focus. In the header template add the two buttons (Expand shown only when `WS.mode!=="tabs"`). `wsChangeZone` clears `WS.view[key]`, the key's entries in `WS.stack`, calls `wsSetSel(key,null)`, then `wsTmpSet`. Expanding calls `wsSetSel` for each newly hidden key the same way.
- [ ] **Step 4: Re-run** `node ws/t2.js`; expected `ALL_OK`; then also run it with `me.workspaces` empty and Money Mode on (`moneyStart(null)` in the page) to check the same buttons appear on the Money Mode windows.
- [ ] **Step 5: Screenshot** (`page.shot`) and confirm the buttons sit in the existing header style.

### Task 3: Modified marker, Reset to default, Save this workspace

**Files:**
- Modify: `index.html` `wsTop` (~39806; both the bar and the strip variants), the click handler, `wsStore` callers
- Test: scratchpad `ws/t3.js`

**Interfaces:**
- Consumes: Tasks 1–2.
- Produces: `wsTmpDirty() -> boolean` (layer differs from the saved space), buttons `data-wsreset` and `data-wssave`, `wsSaveAs(name:string, asMode:boolean) -> Promise<void>` which builds `{id,name,layout:preset|"custom",rects?,zones,monitors:1}` (hidden windows dropped, zones reindexed), appends to `workspaces.list`, calls `wsStore`, then clears the layer. When `asMode` and the mode is money or meeting it writes `d.money` / `d.meeting` instead.

- [ ] **Step 1: Write the failing test**: change zone 0 to Mapping; assert `#wsTopBar` shows "Modified", Reset and Save; click Reset and assert zone 0 is back to Projects and the marker is gone; change again, click Save, enter "Map and tasks", capture the `rpc:eos_set_my_profile` request body and assert `workspaces.list` has 2 entries, the new one named "Map and tasks" with `zones[0].m==="map"`; assert Save with an empty name shows "Give the work space a name." and sends nothing; assert reload (`page.reload()`) after a change keeps "Modified" (sessionStorage) and a new tab (new context) does not.
- [ ] **Step 2: Run it**; expected FAIL.
- [ ] **Step 3: Implement.** Reuse `pvSheet` for the name prompt (same pattern as `wsEditor`) with a "Use as my Money Mode / Meeting Mode windows" checkbox shown only in those modes. `wsDirty` compares the layer's rectangles, hidden list and zone modules with the saved space.
- [ ] **Step 4: Re-run** `node ws/t3.js`; expected `ALL_OK`, `page.errors` empty.
- [ ] **Step 5: Money Mode check**: with `moneyStart(null)` on, change a window, assert Reset returns the standard Money Mode windows and Save-as-mode writes `workspaces.money`.

### Task 4: Settings editor understands saved custom layouts; ship

**Files:**
- Modify: `index.html` `wsEditor` (~40210, 40220–40225) and the three `wsLayout(SC.layout)` call sites (`wsRender`, `wsTop`, route helper ~40171) to use `wsRectsOf`
- Modify: `CLAUDE.md` is not changed; update task `next_steps` and set status `Completed` when shipped

**Interfaces:**
- Consumes: `wsRectsOf`, saved `{layout:"custom", rects}`.

- [ ] **Step 1: Write the failing test** (`ws/t4.js`): with a saved space `{layout:"custom",rects:[[0,0,.5,1],[.5,0,.5,1]],zones:{0:{m:"map"},1:{m:"tasks"}}}` active, turn the work space on, assert two windows render at half width each; open Account › Work spaces (`wsEditor()`), assert it lists the space, shows the window map with two cells, shows no error, and that choosing a preset layout replaces `layout` and removes `rects`.
- [ ] **Step 2: Run it**; expected FAIL (custom layout falls back to the first preset).
- [ ] **Step 3: Implement** `wsRectsOf` use in the editor (a "Custom" tile, selected, non-clickable when `layout==="custom"`; clicking any preset drops `rects`).
- [ ] **Step 4: Run all four tests plus the syntax check**: `node .claude/harness/check.js` prints `SYNTAX_OK`; `node ws/t1.js … t4.js` each print `ALL_OK`.
- [ ] **Step 5: Ship**: fetch and rebase on latest `main`, bump `BUILD`, commit `vNNN: Work space — change a window, expand, reset to default, save this workspace (T-27-03774)` with the attribution lines, push to `main` and to `claude/eager-feynman-2nima7`; write `next_steps` on T-27-03774 and set it `Completed`.
