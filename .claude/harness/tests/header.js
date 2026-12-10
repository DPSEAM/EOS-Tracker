// The top bar: one row, inside the window, on every main screen and after moving between screens (a button that
// appears late, like Messages, once pushed the account button off the edge). Its menus open inside the window.
const D = require("../data/base.js");
module.exports = { about: "Top bar: fits on one row inside the window on every main screen and after moving between them; its menus open on screen.",
  start: () => ({ fixtures: D.fixtures(), functions: D.functions, now: D.NOW, me: { home_layout: null } }),
  run: async t => { const p = t.page;
    const bar = () => p.evaluate(() => { const h = hdHost(), me = document.getElementById("meBtn"), r = me ? me.getBoundingClientRect() : null;
      return { page: document.documentElement.scrollWidth - innerWidth, bar: h.scrollWidth - h.clientWidth, me: r && r.width ? Math.round(r.right - innerWidth) : 0, out: [...h.children, ...document.querySelectorAll("#bar > *")].filter(e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e), H = h.getBoundingClientRect();   // anything in the bar that has dropped below it
          return r.width > 0 && r.height > 0 && s.position !== "absolute" && s.position !== "fixed" && (r.top < H.top - 1 || r.bottom > H.bottom + 1); }).map(e => e.id || String(e.className).split(" ")[0]) }; });
    /* Messages answers a moment after the page is up, and its button appears then: make that happen now, so every check below runs with it showing */
    await p.evaluate(() => msgRefresh(true)); await p.waitForFunction(() => { const b = document.getElementById("msgBtn"); return b && !b.hidden; }, null, { timeout: 5000 }).catch(() => {}); await p.settle({ quiet: 300 });
    t.ok(await p.evaluate(() => { const b = document.getElementById("msgBtn"); return !!b && b.getBoundingClientRect().width > 0; }) || !t.wide, "the Messages button never appeared, so the late-button case was not tested");
    for (const pg of ["home", "workorders", "tasks", "projects", "budget", "documents", "people", "meetings", "assets", "messages", "home", "tasks"]) { await p.to(pg); const b = await bar();
      t.ok(b.page <= 1, `${pg}: the page is ${b.page}px wider than the window`); t.ok(b.bar <= 1, `${pg}: the top bar overflows by ${b.bar}px`); t.ok(b.me <= 1, `${pg}: the account button is ${b.me}px past the right edge`); t.ok(!b.out.length, `${pg}: the top bar wraps (${b.out.join(", ")} sits outside its row)`); }
    /* each menu opens, shows something, and stays inside the window (the automatic check catches anything cut off) */
    const count = () => p.evaluate(() => [...document.querySelectorAll("button,a[href],[role=menuitem]")].filter(e => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < innerHeight; }).length);
    for (const [sel, label] of [["#newMenuBtn", "+ New menu"], ["#appMenuBtn", "modules menu"], ["#modesBtn", "modes menu"], ["#meBtn", "account menu"]]) {
      if (!(await p.locator(sel).first().isVisible().catch(() => false))) continue;
      const n0 = await count(); await p.click(sel); await p.waitForTimeout(350); const n1 = await count();
      t.ok(n1 > n0, `${label}: nothing opened`); await t.check(label); if (label === "+ New menu") await t.shot("new-menu");
      await p.keyboard.press("Escape"); await p.mouse.click(Math.round(p.viewportSize().width / 2), Math.round(p.viewportSize().height * 0.8)); await p.waitForTimeout(200); }
    await p.to("home"); await t.shot("home"); } };
