// Mapping: the map opens, the layer list shows the made-up layers, and switching a layer on asks for its features and draws them.
// A basic check only: selection, the records table, pop-ups, saved views, 3D and AR have no kept tests yet.
const eos = require("../eos.js"), D = require("../data/base.js");
module.exports = { about: "Mapping (basic): the map opens, layers are listed, switching layers on loads and draws their features, nothing is cut off.",
  start: () => ({ page: "map", now: D.NOW, functions: D.functions, grants: [...eos.ALL_GRANTS, "settings.manage"], fixtures: D.fixtures({ v_gis_maps: [] }) }),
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
    await t.check("map view on"); await t.shot("view-on"); } };
