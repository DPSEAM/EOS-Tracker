// The side window of a task, a work order and a project: one layout for all three.
// Close at the top right, the title under the row of window controls, then one row of actions that starts with Add update,
// everything inside the window, and the More menu opening inside it.
const D = require("../data/base.js");
module.exports = { about: "Task, work order and project windows: same header order, Add update first, nothing outside the window, More menu opens inside.",
  start: () => ({ fixtures: D.fixtures(), functions: D.functions, now: D.NOW }),
  run: async t => { const p = t.page;
    for (const [route, k] of [["tasks/" + D.tasks[0].id, "task"], ["workorders/" + D.wos[0].id, "work order"], ["projects/" + D.projects[0].id, "project"]]) { await p.to(route);
      const r = await p.evaluate(() => { const d = document.getElementById("detail"), dh = d.querySelector(".dh.rec-top"); if (!dh) return null;
        const R = e => e.getBoundingClientRect(), q = s => dh.querySelector(s), vis = e => e && R(e).width > 0;
        const x = q(".rec-x") || q(".dh-actions > button[title^='Close']"), h2 = q(".dh-what h2"), tw = q(".tw-l"), dr = R(d);
        const acts = [...dh.querySelectorAll(".dh-actions > *")].filter(e => vis(e) && !e.matches(".rec-x,.lk-exp,.tw-view,button[title^='Close']")), tops = acts.map(e => Math.round(R(e).top));
        return { title: (h2.innerText || "").trim(), xTop: Math.abs(R(x).top - R(tw).top) < 26, xRight: Math.round(dr.right - R(x).right), titleBelow: R(h2).top >= R(tw).bottom - 2, actsBelow: Math.min(...tops) >= R(h2).bottom - 2, left: Math.round(Math.min(...acts.map(e => R(e).left)) - R(h2).left),
          first: (acts.sort((a, b) => R(a).left - R(b).left)[0].innerText || "").trim(), inside: [...dh.querySelectorAll(".dh-actions > *")].every(e => !vis(e) || (R(e).left >= dr.left - 1 && R(e).right <= dr.right + 1)), tabs: d.querySelectorAll(".dtabs [data-dtab], .dtabs button").length,
          tabClip: [...d.querySelectorAll(".dtabs button")].filter(b => b.scrollWidth > b.clientWidth + 1).length }; });
      if (!t.ok(r, `${k}: the window did not open with the standard header`)) continue;
      t.ok(r.title.length > 2, `${k}: no title`); t.ok(r.xTop, `${k}: Close is not on the top row`); t.ok(r.xRight < 40, `${k}: Close is ${r.xRight}px from the right edge`);
      t.ok(r.titleBelow, `${k}: the title is not under the window controls`); t.ok(r.actsBelow, `${k}: the actions are not under the title`); t.ok(Math.abs(r.left) <= 4, `${k}: the actions start ${r.left}px from the title's left edge`);
      t.ok(/Add update/.test(r.first), `${k}: the first action is "${r.first}", not Add update`); t.ok(r.inside, `${k}: an action sits outside the window`); t.ok(r.tabs >= 5, `${k}: only ${r.tabs} tabs`); t.ok(!r.tabClip, `${k}: ${r.tabClip} tab labels are cut short`);
      await p.click("#detail .tw-more > button"); await p.waitForTimeout(250);
      const menu = await p.evaluate(() => { const m = document.querySelector("#detail .tw-more .tw-pop"), d = document.getElementById("detail").getBoundingClientRect(); if (!m || m.hidden) return "did not open"; const b = m.getBoundingClientRect(); return (b.left >= Math.max(0, d.left) - 1 && b.right <= innerWidth + 1) ? "" : `runs from ${Math.round(b.left)} to ${Math.round(b.right)}`; });
      t.ok(!menu, `${k}: the More menu ${menu}`); await t.check(k + " with More open"); if (k === "work order") await t.shot("work-order");
      await p.keyboard.press("Escape"); await p.evaluate(() => document.body.click()); } } };
