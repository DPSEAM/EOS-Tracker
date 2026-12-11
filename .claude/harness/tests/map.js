// Mapping: the map opens, the layer list shows the made-up layers, and switching a layer on asks for its features and draws them.
// A basic check only: selection, the records table, pop-ups, saved views, 3D and AR have no kept tests yet.
const eos = require("../eos.js"), D = require("../data/base.js");
module.exports = { about: "Mapping (basic): the map opens, layers are listed, switching layers on loads and draws their features, nothing is cut off.",
  start: () => ({ page: "map", now: D.NOW, functions: D.functions, grants: [...eos.ALL_GRANTS, "settings.manage"], fixtures: D.fixtures({ v_gis_maps: [], "rpc:eos_create": { id: "00000000-0000-4000-8000-00000000d001" },
      v_libraries: [{ key: "activities", name: "Activities", applies_names: { cgWaterHydrants: "Water Hydrants", Hydrants: "Hydrants", cgSigns: "Signs" } }],
      v_library_records: [{ value: "Made-up hydrant flush", code: null, applies_to: ["cgWaterHydrants", "Hydrants"] }, { value: "Made-up sign repair", code: null, applies_to: ["cgSigns"] }] }) }),
  run: async t => { const p = t.page; await p.waitForFunction(() => typeof gisMap !== "undefined" && !!gisMap, null, { timeout: 15000 }).catch(() => {}); await p.settle();
    t.ok(await p.evaluate(() => typeof gisMap !== "undefined" && !!gisMap && !!document.querySelector(".leaflet-container")), "the map did not start"); await t.check("map");
    const listed = await p.evaluate(() => [...document.querySelectorAll("input[data-ly]")].map(i => i.dataset.ly)); t.ok(["WAT_Hydrants", "WAT_Mains", "SE_Manhole"].every(n => listed.includes(n)), "the layer list is missing layers; it has: " + listed.join(", "));
    for (const n of ["WAT_Hydrants", "WAT_Mains"]) await p.evaluate(n => { const cb = document.querySelector(`input[data-ly="${n}"]`); if (cb && !cb.checked) cb.click(); }, n);
    await p.evaluate(() => { gisMap.setView([42.556, -70.88], 16, { animate: false }); }); await p.waitForTimeout(900); await p.settle({ quiet: 600 });
    const asked = p.sent("rpc:gis_query").map(b => b.p_layer); t.ok(asked.includes("WAT_Hydrants") && asked.includes("WAT_Mains"), "switching layers on did not ask for their features; asked for: " + [...new Set(asked)].join(", "));
    const drawn = await p.evaluate(() => Object.fromEntries(Object.entries(gisStore).map(([k, S]) => [k, S.feats ? (S.feats.size ?? Object.keys(S.feats).length) : (S.n || 0)])));
    t.ok(drawn.WAT_Hydrants > 0, "no hydrants drawn: " + JSON.stringify(drawn)); t.ok(drawn.WAT_Mains > 0, "no mains drawn: " + JSON.stringify(drawn)); t.ok(await p.evaluate(() => UI.map.on.has("WAT_Hydrants")), "the layer is not remembered as on");
    await t.check("map with layers on"); await t.shot("layers-on");
    // each layer row has its download button again, and it opens the menu of file kinds
    t.ok(await p.evaluate(() => ["WAT_Hydrants", "WAT_Mains", "SE_Manhole"].every(n => !!document.querySelector(`button[data-exp="${n}"]`))), "a layer row has no download button");
    await p.evaluate(() => document.querySelector('button[data-exp="WAT_Hydrants"]').click()); await p.waitForTimeout(900); await p.settle();
    t.ok(await p.evaluate(() => /GeoJSON/.test(document.body.innerText) && /Shapefile/.test(document.body.innerText)), "the download button did not open the menu of file kinds");
    await t.check("layer download menu"); await t.shot("download"); await p.keyboard.press("Escape"); await p.mouse.click(900, 500); await p.settle();
    // the Map views button: plain when no view is on, highlighted (no small picture card) when one is
    t.ok(await p.evaluate(() => { const b = document.querySelector("#mvBtn"); return !!b && !b.classList.contains("has") && b.getAttribute("aria-pressed") === "false"; }), "Map views reads as on with no view chosen");
    const on = await p.evaluate(() => { D.gisMaps = [{ id: "mv-test-1", name: "Made-up view", layers: [] }]; UI.map.mapId = "mv-test-1"; const b = document.querySelector("#mvBtn"); b.outerHTML = mvBtnHTML(); const n = document.querySelector("#mvBtn");
      return { has: n.classList.contains("has"), pressed: n.getAttribute("aria-pressed"), card: !!n.querySelector(".mv-ic"), name: n.textContent.trim(), bg: getComputedStyle(n).backgroundColor }; });
    t.ok(on.has && on.pressed === "true" && !on.card && on.name === "Made-up view", "Map views does not show the view that is on: " + JSON.stringify(on));
    await t.check("map view on"); await t.shot("view-on");
    // the list of views is only a list, with the open one marked; create, edit and delete are in the ⋯ menu beside the button
    await p.evaluate(() => mvToggle(document.querySelector("#mvBtn"))); await p.settle();
    const lst = await p.evaluate(() => { const q = document.querySelector("#mvPop"); return { open: !!q, foot: !!q.querySelector(".mv-ft"), cur: !!q.querySelector(".mv-cur"), on: [...q.querySelectorAll(".mv-r.on")].map(x => x.textContent.trim().slice(0, 12)), save: /Save this view/.test(q.textContent) }; });
    t.ok(lst.open && !lst.foot && !lst.cur && !lst.save && lst.on.length === 1 && lst.on[0].startsWith("Made-up view"), "the list of map views is not a plain list with the open view marked: " + JSON.stringify(lst));
    await t.check("map views list"); await t.shot("views-list"); await p.evaluate(() => mvClose());
    t.ok(await p.evaluate(() => !!document.querySelector("#mvMore")), "there is no ⋯ beside the Map views button");
    await p.evaluate(() => mvMenu(document.querySelector("#mvMore") || document.body)); await p.settle();
    const mm = await p.evaluate(() => [...document.querySelectorAll("#expMenu button")].map(b => [b.querySelector("span").textContent, b.disabled]));
    t.ok(["Create map view", "Edit map view", "Delete map view"].every(n => mm.some(x => x[0] === n)), "the map views menu is missing create, edit or delete: " + JSON.stringify(mm));
    await t.shot("views-menu"); await p.evaluate(() => closeExportMenu());
    // a City view (no owner) cannot be edited or deleted by someone who is not an administrator
    const city = await p.evaluate(() => { D.gisMaps = [{ id: "mv-city-1", name: "Made-up City view", layers: [], owner_id: null, can_edit: false }]; UI.map.mapId = "mv-city-1"; mvMenu(document.body); const o = Object.fromEntries([...document.querySelectorAll("#expMenu button")].map(b => [b.querySelector("span").textContent, b.disabled])); closeExportMenu(); UI.map.mapId = null; D.gisMaps = []; return o; });
    t.ok(city["Edit map view"] === true && city["Delete map view"] === true && city["Create map view"] === false, "a City view can be edited or deleted from the menu: " + JSON.stringify(city));
    // coordinates typed into the search box are found at once and the map goes there
    const co = await p.evaluate(() => [gisCoord("42.5584, -70.8800"), gisCoord("-70.88 42.5584"), gisCoord("42.5584 N 70.88 W"), gisCoord("42°33'30\"N 70°52'48\"W"), gisCoord("12 Made-up St"), gisCoord("42 70")].map(c => c && [+c.lat.toFixed(4), +c.lng.toFixed(4)]));
    t.ok(JSON.stringify(co) === JSON.stringify([[42.5584, -70.88], [42.5584, -70.88], [42.5584, -70.88], [42.5583, -70.88], null, null]), "coordinates are not read correctly: " + JSON.stringify(co));
    const sb = await p.evaluate(async () => { const i = document.querySelector("#gisSb .sb-in"); if (!i) return null; i.focus(); i.value = "42.5500, -70.8700"; i.dispatchEvent(new Event("input")); await new Promise(r => setTimeout(r, 120));
      const row = document.querySelector("#gisSb .sb-drop .sb-r"), txt = row ? row.textContent : ""; i.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); await new Promise(r => setTimeout(r, 300)); const c = gisMap.getCenter(); return { txt, lat: +c.lat.toFixed(3), lng: +c.lng.toFixed(3) }; });
    t.ok(sb && /42\.550000, -70\.870000/.test(sb.txt) && sb.lat === 42.55 && sb.lng === -70.87, "searching for coordinates did not take the map there: " + JSON.stringify(sb));
    await p.evaluate(() => { try { gisMap.closePopup(); } catch {} gisMap.setView([42.556, -70.88], 16, { animate: false }); }); await p.waitForTimeout(700); await p.settle({ quiet: 500 });
    // a record's page: the ⋯ menu holds the actions, Create task lists the activities for this kind of asset, and there is a Contains tab
    await p.evaluate(() => { const F = EDIT.cfg.tables.tasks.fields; Object.assign(F, { title: { label: "Title", type: "text" }, activity: { label: "Activity", type: "text" }, asset_refs: { label: "Assets", type: "json" }, asset: { label: "Asset", type: "text" }, asset_type: { label: "Asset type", type: "text" }, instructions: { label: "Instructions", type: "textarea" } });
      EDIT.cfg.tables.documents = { upload: true, fields: {} }; D.assetHier = { classes: [{ key: "water", name: "Water" }], types: [{ key: "water_hydrant", name: "Hydrants", class: "water", layer: "WAT_Hydrants", id_field: "Asset_ID" }] }; });
    const opened = await p.evaluate(() => { const S = gisStore.WAT_Hydrants, r = S && S.feats && [...S.feats.values()][0]; if (!r) return false; gmpOpen(L.stamp(r.lyr)); return !!document.querySelector("#gmp"); }); t.ok(opened, "a hydrant's page did not open");
    await p.waitForTimeout(500); await p.settle();
    const pg = await p.evaluate(() => { const g = document.querySelector("#gmp"); return { more: !!g.querySelector('[data-gmp="more"]'), row: !!g.querySelector(".gmp-acts"), tabs: [...g.querySelectorAll("[data-gmptab]")].map(b => b.dataset.gmptab), photo: !!g.querySelector('[data-gmp="photo"]'), files: !!g.querySelector('[data-gmp="files"]') }; });
    t.ok(pg.more && !pg.row && pg.tabs.includes("contains") && pg.photo && pg.files, "the record page is missing its ⋯ menu, Contains tab or the photo and file buttons: " + JSON.stringify(pg));
    await p.evaluate(() => gmpMenu(document.querySelector('#gmp [data-gmp="more"]'))); await p.settle();
    const am = await p.evaluate(() => [...document.querySelectorAll("#expMenu button")].map(b => b.querySelector("span").textContent));
    t.ok(["Create task", "Create work order", "Perform work", "Edit fields", "Take a photo", "Add photos or files", "Zoom to it"].every(n => am.includes(n)), "the record menu is missing actions: " + am.join(", "));
    await t.check("record menu"); await t.shot("record-menu");
    await p.evaluate(() => { [...document.querySelectorAll("#expMenu button")].find(b => b.querySelector("span").textContent === "Create task").click(); }); await p.waitForTimeout(600); await p.settle();
    const ts = await p.evaluate(() => ({ acts: [...document.querySelectorAll("#gtsList .gts-a")].map(b => b.textContent), title: (document.querySelector("#gtsTitle") || {}).value || "" }));
    t.ok(ts.acts.length === 1 && ts.acts[0] === "Made-up hydrant flush" && ts.title, "Create task does not list the activities for a hydrant: " + JSON.stringify(ts));
    await p.evaluate(() => document.querySelector("#gtsList .gts-a").click()); await p.settle();
    await t.check("create task"); await t.shot("create-task");
    await p.evaluate(() => document.querySelector(".pv-modal [data-save]").click()); await p.waitForTimeout(500); await p.settle();
    const made = p.sent("rpc:eos_create").filter(b => b.p_table === "tasks").pop();
    t.ok(made && made.p_values.activity === "Made-up hydrant flush" && Array.isArray(made.p_values.asset_refs) && made.p_values.title, "Create task did not save the task with its activity and asset: " + JSON.stringify(made && made.p_values));
    t.ok(await p.evaluate(() => !document.querySelector("#gtsList")), "the Create task page stayed open after the task was saved");
    // the records table's drag handle is the same pill as the side panels'
    const grip = await p.evaluate(async () => { if (window.innerWidth <= 700) return "phone"; await gtbOpen("WAT_Hydrants"); await new Promise(r => setTimeout(r, 500)); const g = document.querySelector("#gtb .gfl-grip"); if (!g) return null; const a = getComputedStyle(g, "::after"); return a.width + " " + a.height + " " + a.borderRadius; });
    t.ok(grip === "phone" || grip === "64px 10px 5px", "the table's drag handle is not the pill the side panels have: " + grip); await p.settle(); await t.shot("table-grip");
    // v710: square table, handle across its top edge, no summary strip above the tabs, no scroll bar on the side panels
    const sq = await p.evaluate(() => { const g = document.querySelector("#gtb"); if (!g) return null; const cs = getComputedStyle(g), gr = g.querySelector(".gfl-grip"), r = g.getBoundingClientRect(), q = gr.getBoundingClientRect();
      return { rad: [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomLeftRadius, cs.borderBottomRightRadius].join(" "), mid: Math.round((q.top + q.bottom) / 2 - r.top), panel: !!document.querySelector(".gis-panel"), wide: window.innerWidth > 700 }; });
    if (sq) { t.ok(sq.rad === "0px 0px 0px 0px", "the records table has a rounded corner: " + sq.rad); if (sq.wide) t.ok(Math.abs(sq.mid) <= 1, "the table's handle is not centred on its top edge: " + sq.mid); }
    const sbw = await p.evaluate(() => ["gis-panel", "gmp-b"].map(c => { const e = document.querySelector(".gis ." + c); return e ? c + ":" + getComputedStyle(e).scrollbarWidth : c + ":absent"; }).concat(["gtb-s:" + (document.querySelector(".gtb-s") ? getComputedStyle(document.querySelector(".gtb-s")).scrollbarWidth : "absent")]).join(" "));
    t.ok(!/gis-panel:(auto|thin)|gmp-b:(auto|thin)/.test(sbw) && !/gtb-s:none/.test(sbw), "side panels should hide their scroll bar and the table keep its own: " + sbw);
    t.ok(await p.evaluate(() => !document.querySelector("#gmp .glance")), "the record page still shows summary fields above its tabs");
    t.ok(await p.evaluate(() => !!document.querySelector("#gmp")), "the record page closed when the task was saved");
    await p.evaluate(() => { D.assetHier = { classes: [{ key: "water", name: "Water" }], types: [{ key: "water_hydrant", name: "Hydrants", class: "water", layer: "WAT_Hydrants", id_field: "Asset_ID" }] }; gmpPaint(); }); await p.settle();
    await p.evaluate(() => { document.querySelector('#gmp [data-gmptab="contains"]').click(); }); await p.settle(); await t.check("contains tab"); await t.shot("contains"); } };
