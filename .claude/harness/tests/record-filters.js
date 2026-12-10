// Administration › Record Filter Administration, and the Shared views a list's Views menu gets from it.
// Every size: the shared filters are listed with the list they belong to, who they are shared with and what they set; a list's
// Views menu shows the ones shared with everyone or with this person's role, and picking one sets the list up that way.
// Desktop: a new filter is saved with the list's state, a name and who it is for; Change keeps the filter and its id; Stop
// sharing asks first and then removes it. The made-up filters are in data/base.js.
const eos = require("../eos.js"), D = require("../data/base.js");
const saved = b => ({ id: b.p_id || "shf-made-up-new", name: b.p_name, st: b.p_state, to: b.p_to, by: D.people[1].id, at: D.NOW });
module.exports = { about: "Record Filter Administration: shared filters listed, added, changed and removed; Shared views in a list's Views menu for everyone or one role.",
  start: () => ({ page: "system/filters", now: D.NOW, grants: [...eos.ALL_GRANTS, "settings.manage", "roles.manage", "directory.manage"], me: { role_id: D.roles[1].id },
    fixtures: D.fixtures({ v_settings: D.settingsWith({ shared_filters: D.sharedFilters }),
      "rpc:eos_shared_filter_save": (url, req) => { const b = JSON.parse(req.postData()); return { id: b.p_id || "shf-made-up-new", list: [...(D.sharedFilters[b.p_page] || []).filter(x => x.id !== b.p_id), saved(b)] }; },
      "rpc:eos_shared_filter_delete": (url, req) => { const b = JSON.parse(req.postData()); return (D.sharedFilters[b.p_page] || []).filter(x => x.id !== b.p_id); } }) }),
  run: async t => { const p = t.page; await p.settle();
    t.eq(await p.evaluate(() => document.querySelector("h1").textContent.trim()), "Administration › Record Filter Administration", "the page title");
    const list = () => p.evaluate(() => [...document.querySelectorAll("#shfBody tbody tr")].map(tr => [...tr.children].slice(0, 5).map(td => td.innerText.replace(/\s+/g, " ").trim()).join(" | ")));
    const rows = await list(); t.eq(rows.length, 2, "shared filters listed");
    t.eq(rows[0], "Hydrant work by due date | Tasks | Everyone | search “hydrant” · sorted by due | " + D.people[1].full_name, "a filter shared with everyone");
    t.eq(rows[1], "Foreman board | Work orders | Role: Foreman | 2 statuses · sorted by title · grid layout | " + D.people[1].full_name, "a filter shared with one role");
    await t.check("record filters"); await t.shot("list");
    await p.click("#shfNew"); await p.settle();
    const form = await p.evaluate(() => ({ h: document.querySelector("#shfF h4").textContent, lists: [...document.querySelectorAll("#shfPage option")].map(o => o.textContent).join(), to: [...document.querySelectorAll("#shfTo optgroup")].map(g => g.label + ":" + g.children.length).join(), src: [...document.querySelectorAll("#shfSrc option")].map(o => o.textContent).join() }));
    t.eq(form.h, "New shared filter", "the form's heading"); t.eq(form.lists, "Tasks,Work orders,Projects,Directory,Documents,Meetings,Requests,Assets", "the lists a filter can be shared for");
    t.eq(form.to, `One role:${D.roles.length},One security profile:${D.permSets.length}`, "who a filter can be shared with, besides everyone"); t.eq(form.src, "Tasks as I have it set up now", "the filter to share, with no saved views of my own");
    await t.check("record filters › new"); await t.shot("new");
    if (t.size === "desktop" && t.theme === "light") {
      // no name: nothing is sent
      await p.click("#shfSave"); await p.settle(); t.eq(p.sent("rpc:eos_shared_filter_save").length, 0, "saving with no name should send nothing"); t.ok(/name/i.test(await p.evaluate(() => document.querySelector("#shfErr").textContent)), "saving with no name should say so");
      // a saved view of my own can be the filter that is shared
      await p.evaluate(() => { localStorage.setItem("eos_views_projects", JSON.stringify([{ name: "Made-up view", st: { q: "culvert", sort: "title", dir: 1, cols: ["priority"] } }])); });
      await p.selectOption("#shfPage", "projects"); await p.settle(); await p.selectOption("#shfSrc", "v0");
      t.eq(await p.evaluate(() => document.querySelector("#shfSum").textContent), "search “culvert” · sorted by title · 1 column hidden", "what the picked saved view sets");
      await p.fill("#shfName", "Culvert projects"); await p.selectOption("#shfTo", "role:" + D.roles[2].id); await p.click("#shfSave"); await p.settle();
      const sv = p.sent("rpc:eos_shared_filter_save")[0];
      t.ok(sv && sv.p_page === "projects" && sv.p_id === null && sv.p_name === "Culvert projects" && sv.p_to === "role:" + D.roles[2].id && sv.p_state && sv.p_state.q === "culvert", "a new shared filter sent " + JSON.stringify(sv));
      const after = await list(); t.ok(after.some(r => /^Culvert projects \| Projects \| Role: Technician/.test(r)), "the new filter is not in the list: " + after.join(" / ")); t.eq(await p.evaluate(() => !!document.querySelector("#shfF")), false, "the form closes after a save");
      await p.evaluate(() => localStorage.removeItem("eos_views_projects"));
      // Change keeps the filter itself and its id
      await p.click('[data-shfe="workorders|shf-made-up-2"]'); await p.settle();
      const ch = await p.evaluate(() => ({ h: document.querySelector("#shfF h4").textContent, fixed: document.querySelector("#shfPage").disabled, src: document.querySelector("#shfSrc").value, name: document.querySelector("#shfName").value }));
      t.eq(ch.h, "Change a shared filter", "the form's heading when changing"); t.ok(ch.fixed && ch.src === "keep" && ch.name === "Foreman board", "changing a filter starts from what is shared: " + JSON.stringify(ch));
      await p.selectOption("#shfTo", "all"); await p.click("#shfSave"); await p.settle();
      const cv = p.sent("rpc:eos_shared_filter_save")[1]; t.ok(cv && cv.p_id === "shf-made-up-2" && cv.p_page === "workorders" && cv.p_to === "all" && cv.p_state.view === "board", "changing who a filter is for sent " + JSON.stringify(cv));
      // Stop sharing asks first
      await p.click('[data-shfd="tasks|shf-made-up-1"]'); await p.settle();
      t.ok(/Stop sharing this filter/.test(await p.evaluate(() => (document.querySelector(".k-ask") || {}).innerText || "")), "Stop sharing should ask first"); t.eq(p.sent("rpc:eos_shared_filter_delete").length, 0, "nothing is removed before the answer");
      await p.click('.k-ask [data-ka="yes"]'); await p.settle();
      const dl = p.sent("rpc:eos_shared_filter_delete")[0]; t.ok(dl && dl.p_page === "tasks" && dl.p_id === "shf-made-up-1", "Stop sharing sent " + JSON.stringify(dl));
      t.ok(!(await list()).some(r => /^Hydrant work/.test(r)), "the filter that stopped being shared is still listed");
      await p.to("system"); await p.settle();
      const card = await p.evaluate(() => { const a = document.querySelector('[data-sysk="filters"]'); return a ? { planned: /Planned/.test(a.innerText), href: a.getAttribute("href") } : null; });
      t.ok(card && !card.planned && card.href === "#/system/filters", "the Administration card should open the page, not a planned task: " + JSON.stringify(card)); }
    // the Views menu of a list: shared with this person's role, and with everyone
    await p.evaluate(() => { SHF_ALL = null; UI.shf.form = null; }); await p.to("workorders"); await p.settle();
    t.eq(await p.evaluate(async () => { await shfLoad(true); return shfMine("workorders").map(f => f.name).join(); }), "Foreman board", "the shared views a Foreman gets on Work orders");
    t.eq(await p.evaluate(() => { const r = ME.role_id; ME.role_id = "someone-else"; const n = shfMine("workorders").length; ME.role_id = r; return n; }), 0, "a filter shared with one role should not reach another role");
    t.eq(await p.evaluate(() => shfMine("tasks").map(f => f.name).join()), "Hydrant work by due date", "the shared views everyone gets on Tasks");
    await p.evaluate(() => { const m = document.querySelector(".hd-mbtn"); if (m && m.offsetParent) m.click(); }); await p.settle({ quiet: 200 });
    await p.evaluate(() => { const b = document.querySelector(".lk-views"); if (b && b.offsetParent) b.click(); else lkViewsMenu(document.querySelector(".hd-mbtn") || document.body, "workorders"); }); await p.settle({ quiet: 200 });
    const menu = await p.evaluate(() => { const m = document.querySelector("#lkPop"); return m ? { heads: [...m.querySelectorAll(".exp-s")].map(x => x.textContent).join(), shared: [...m.querySelectorAll("[data-shf]")].map(b => b.textContent.trim()).join() } : null; });
    if (t.ok(menu, "the Views menu did not open")) { t.ok(/Shared views.*My saved views/i.test(menu.heads), "Shared views should sit above My saved views: " + menu.heads); t.eq(menu.shared, "Foreman board", "the shared views in the menu");
      await t.check("views menu"); await t.shot("views-menu");
      await p.click("#lkPop [data-shf]"); await p.settle();
      const ui = await p.evaluate(() => ({ view: UI.workorders.view, st: [...UI.workorders.statuses].sort().join(), sort: UI.workorders.sort, pop: !!document.querySelector("#lkPop") }));
      t.eq(ui.view, "board", "the layout after picking the shared view"); t.eq(ui.st, "In Progress,Scheduled", "the statuses after picking the shared view"); t.eq(ui.sort, "title", "the sort after picking the shared view"); t.ok(!ui.pop, "the menu should close after a pick");
      await t.check("list after a shared view"); } } };
