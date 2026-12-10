// Administration › Layout Manager: the Tabs card. At every size the card fits; at desktop the whole round trip is checked:
// reorder, hide and rename tabs, save, and the work order window follows while the task window is unchanged.
const eos = require("../eos.js"), D = require("../data/base.js");
module.exports = { about: "Layout Manager: Tabs card fits at every size; reorder, hide, rename and save, and the record window follows the saved layout.",
  start: () => ({ page: "system/layouts", grants: [...eos.ALL_GRANTS, "settings.manage"], now: D.NOW, functions: D.functions,
    fixtures: D.fixtures({ "rpc:eos_set_layout": (u, q, b) => ({ [b.p_target]: b.p_layout }) }) }),
  run: async t => { const p = t.page, show = async tb => { await p.evaluate(async tb => { Object.assign(UI.lay, { table: tb, target: "default", view: true, mode: "page", draft: null, fdraft: null, fopen: null }); await renderSystem(); window.scrollTo(0, 0); }, tb); await p.settle({ quiet: 300 }); };
    for (const tb of ["tasks", "work_orders", "projects"]) { await show(tb);
      const r = await p.evaluate(() => { const c = document.querySelector(".lay-tabs"); if (!c) return null; return { n: c.querySelectorAll("tbody tr").length, pv: !!document.querySelector(".lay-pv-tabs"),
        overlap: [...c.querySelectorAll(".lay-sh")].some(l => { const a = l.getBoundingClientRect(), b = l.closest("tr").querySelector(".lay-lb").getBoundingClientRect(); return a.right > b.left + 1; }) }; });
      if (!t.ok(r, `${tb}: no Tabs card`)) continue; t.ok(r.n >= 12, `${tb}: the Tabs card lists only ${r.n} tabs`); t.ok(r.pv, `${tb}: the preview shows no tabs`); t.ok(!r.overlap, `${tb}: a tab's name runs into its label box`); await t.check("Layout Manager › " + tb); }
    await p.evaluate(() => document.querySelector(".lay-tabs").scrollIntoView({ block: "start" })); await t.shot("tabs-card");
    if (t.size !== "desktop" || t.theme !== "light") return;
    await show("work_orders"); const idx = lbl => p.evaluate(l => UI.lay.draft.tabs.findIndex(x => x.orig === l), lbl);
    for (let i = await idx("Documents"); i > 0; i--) { await p.click(`[data-mv="tabs:${i}:-1"]`); await p.waitForTimeout(100); }
    await p.uncheck(`[data-sh="tabs:${await idx("Time")}"]`); await p.fill(`[data-lb="tabs:${await idx("Maps")}"]`, "Map views"); await p.waitForTimeout(200);
    await p.click("#laySave"); await p.settle();
    const sent = p.sent("rpc:eos_set_layout")[0], L = sent && sent.p_layout;
    if (t.ok(L, "Save sent nothing")) { t.eq(sent.p_table, "work_orders", "saved for"); t.ok(L.order.indexOf("t:documents") < L.order.indexOf("t:activity"), "Documents was not saved ahead of Activity"); t.ok(L.hidden.includes("t:time"), "Time was not saved as hidden"); t.eq(L.labels["t:map"], "Map views", "the new name for Maps"); }
    const tabsOf = async route => { await p.to(route); return p.evaluate(() => [...document.querySelectorAll("#detail .dtabs [data-dtab], #detail .dtabs button")].map(b => b.textContent.replace(/\d+/g, "").trim()).filter(Boolean)); };
    let w = await tabsOf("workorders/" + D.wos[0].id); t.ok(w[0] === "Documents" && !w.includes("Time") && w.includes("Map views"), "the work order window does not follow the saved layout: " + w.join(" | "));
    const k = await tabsOf("tasks/" + D.tasks[0].id); t.ok(k[0] === "Activity" && k.includes("Time"), "the task window changed too: " + k.join(" | "));
    await p.evaluate(() => { D.layouts.work_orders = { default: { order: [], hidden: REC_TABS.work_orders.map(x => "t:" + x[0]), labels: {} } }; }); await p.to("workorders");
    w = await tabsOf("workorders/" + D.wos[0].id); t.ok(w[0] === "Activity" && w.length >= 10, "with every tab hidden the window should fall back to the standard tabs: " + w.join(" | ")); } };
