// Every screen in the app, filled with the standard made-up data: each one must draw, with no error, nothing cut off and no sideways scroll.
// The list of screens is read from index.html each run (PAGES and the Administration sections), so a new screen is covered without editing this file.
const fs = require("fs"), path = require("path"); const eos = require("../eos.js"), D = require("../data/base.js");
function screens() { const src = fs.readFileSync(path.join(eos.ROOT, "index.html"), "utf8");
  const pages = JSON.parse(src.match(/const PAGES = (\[[^\]]+\])/)[1]);
  const sys = [...src.slice(src.indexOf("const SYS_SECTIONS = ["), src.indexOf("const sysIcon")).matchAll(/\{ key:"([a-z]+)"/g)].map(m => "system/" + m[1]);   // sections that exist today (planned ones start with _)
  return { pages, sys }; }
/* open one screen and say what is wrong with it */
async function visit(t, route, label) { const p = t.page; await p.to(route, { quiet: 350 });
  const s = await p.evaluate(() => { const c = document.querySelector("#content"), d = document.querySelector("#detail"), open = document.querySelector("#body").classList.contains("open");
    return { blank: !c || (!c.childElementCount && !(c.innerText || "").trim()), err: [...document.querySelectorAll("#content .err, #detail .err, #partialWarn")].map(e => e.innerText.replace(/\s+/g, " ").slice(0, 140)).filter(Boolean),
      panel: open ? (d.innerText || "").trim().length : -1 }; });
  t.ok(!s.blank, `${label}: the screen is blank`); t.ok(!s.err.length, `${label}: shows an error — ${s.err.join(" | ")}`);
  await t.check(label); return s; }
async function tour(t, records) { const p = t.page, { pages, sys } = screens();
  for (const pg of pages) await visit(t, pg, pg);
  for (const r of sys) await visit(t, r, r);
  await p.to("budget");
  for (const tab of ["overview", "lines", "pos", "log", "vendors", "commitments", "invoices", "recon"]) { await p.evaluate(x => { UI.budget.tab = x; }, tab); await visit(t, "budget", "budget › " + tab); }
  for (const [route, label] of records || []) { const s = await visit(t, route, label); t.ok(s.panel > 20, `${label}: the record window did not open`); } }
module.exports = { about: "Every screen, with made-up data: draws, no errors, nothing cut off, no sideways scroll; record windows open.", timeout: 300, screens, visit, tour,
  start: () => ({ fixtures: D.fixtures(), functions: D.functions, now: D.NOW, me: { home_layout: null }, grants: [...eos.ALL_GRANTS, "settings.manage", "records.delete"] }),
  run: t => tour(t, [["tasks/" + D.mine[0].id, "task window"], ["workorders/" + D.wos[0].id, "work order window"], ["projects/" + D.projects[0].id, "project window"], ["people/" + D.P("Pat Field").id, "person window"],
    ["meetings/" + D.meetings[0].id, "meeting window"], ["documents/" + D.documents[0].id, "document window"], ["budget/" + D.budget.poLog[3].id, "purchase order window"]]) };
