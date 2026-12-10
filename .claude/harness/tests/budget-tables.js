// Budget: the five tables (purchase orders, invoice log, vendors, contracts, invoices). Each fills, its Filter and Report
// sheets open, and a row opens its side window with tabs.
const D = require("../data/base.js"), B = D.budget;
module.exports = { about: "Budget tables: purchase orders, invoice log, vendors, contracts and invoices fill; Filter and Report open; a row opens its window.",
  start: () => ({ page: "budget", now: D.NOW, functions: D.functions, fixtures: D.fixtures() }),
  run: async t => { const p = t.page, close = async re => { await p.keyboard.press("Escape"); await p.evaluate(s => { const b = [...document.querySelectorAll("button")].find(b => new RegExp(s).test(b.textContent.trim())); if (b) b.click(); }, re); await p.waitForTimeout(250); };
    for (const [tab, key, id, name] of [["pos", "bpo", B.u(1003), "Purchase orders"], ["log", "bil", null, "Invoice log"], ["vendors", "bvn", "vn:1300", "Vendors"], ["commitments", "bcon", B.u(3001), "Contracts"], ["invoices", "binv", B.u(4003), "Invoices"]]) {
      await p.evaluate(x => { UI.budget.tab = x; if (route.id) go("budget"); render(); }, tab); await p.settle();
      const rows = await p.evaluate(k => document.querySelectorAll(`.st-tbl[data-st="${k}"] tr.st-r`).length, key); t.ok(rows > 0, `${name}: the table is empty`); await t.check(name); if (tab === "pos") await t.shot("purchase-orders");
      await p.click(`[data-stb="flt:${key}"]`); await p.waitForTimeout(350); t.ok(await p.evaluate(() => !!document.querySelector(".pv-dlg,.pv-sheet")), `${name}: Filter did not open`); await t.check(name + " › Filter"); await close("^(Close|Cancel)$");
      await p.click(`[data-stb="rep:${key}"]`); await p.waitForTimeout(600); t.ok(await p.evaluate(() => !!document.querySelector(".st-rep-o table")), `${name}: Report did not open`); await t.check(name + " › Report"); await close("^Close$");
      if (!id) continue;
      await p.evaluate(x => go("budget", x), id); await p.settle();
      const tabs = await p.evaluate(() => { const d = document.querySelector("#detail"); return (d.querySelector(".bd-dh h2") || {}).innerText ? d.querySelectorAll(".dtabs button").length : -1; });
      t.ok(tabs > 0, `${name}: the row's window did not open`); await t.check(name + " window"); if (tab === "pos") await t.shot("purchase-order-window");
      await p.evaluate(() => go("budget")); await p.waitForTimeout(300); } } };
