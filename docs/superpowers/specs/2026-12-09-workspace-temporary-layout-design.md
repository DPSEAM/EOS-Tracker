# Work space: temporary windows, expand, reset and save (design)

Approved in conversation, Dec 9 2026. Applies to work spaces, Money Mode and Meeting Mode.

## Intent
While working, a person wants to look at another module in a window (e.g. Mapping in place of Projects) or give one
window more room (e.g. Tasks across the whole right side) without changing their saved settings. The change lasts until
they reset it, and they can keep a layout they like as a named work space.

## Goals
- A button on every window header to change that window's module (module, then its tab/view).
- A button on every window header to expand the window over the space of its neighbours, and restore it.
- A "Modified" marker with **Reset to default** (back to the saved space for the current mode) and **Save this workspace**.
- Saved layouts appear in My profile › Work spaces like any other and can be made the active one.

## Non-goals / anti-goals
- Nothing about the temporary layer is written to the profile until the person saves.
- No new design standard; headers keep the existing look.
- Other monitors: the main monitor only for now (monitor windows are separate pages).

## Approaches considered
1. **Temporary layer over the active space (chosen).** A `WS.tmp` object holds the layout rectangles and zones; `wsScreenOf`
   returns it for monitor 0. Everything that already reads the space (render, tabs, record routing) keeps working.
2. Rewrite the active space in place and offer Undo. Rejected: risks overwriting the saved space; reset is unclear.
3. Only allow the preset layouts. Rejected: "Tasks across the whole right side" from "1 large + 2 stacked" is "2 side by side",
   but expanding any window in 6- or 4-window presets produces shapes no preset has.

## Design
- `WS.tmp = { base, r:[[x,y,w,h]…], zones:{i:{m,c}} }` per mode (work space id, "money" or "meeting"), kept in `sessionStorage`
  (survives refresh in this tab, gone when the tab closes). A layout of exact rectangles is "custom"; saved spaces may now
  carry `layout:"custom"` with `rects`. `wsLayout` returns `{r}` for it; the settings editor shows it as "Custom (saved from a live layout)".
- Change: header button opens a small menu of modules (grouped, same list as the editor); picking one sets `tmp.zones[i].m`;
  only that window's frame is rebuilt.
- Expand: the window's rectangle grows to the largest area free of windows that are not wholly inside it; the windows it
  covers are hidden (kept in `tmp` so Restore returns them with their modules). Restore on the expanded window undoes it.
- Top bar: when `WS.tmp` differs from the saved space, show "Modified", **Reset to default**, **Save this workspace**.
- Save: asks for a name; appends `{id,name,layout:"custom",rects,zones,monitors:1}` (or a preset id when the rectangles match one)
  to `workspaces.list` through `wsStore`, makes the layer clean. In Money/Meeting Mode, Save also offers
  "Use as my Money Mode / Meeting Mode windows" (writes `d.money` / `d.meeting`).
- Reset: drops `WS.tmp` for the current mode and re-renders from the saved space.
- Turning a mode on or off, or switching the active work space, starts from the saved space (temporary layer for that space is discarded).

## Left to the builder
Exact menu styling (match existing `.ws-h` buttons), keyboard access, and the geometry helper for Expand.
