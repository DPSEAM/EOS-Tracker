// Administration › Asset Data: the Load new assets chooser, and the Documents section on an equipment record kept in EOS.
const eos = require("../eos.js"), D = require("../data/base.js");
const PUMP = { id: "00000000-0000-4000-8000-00000000a001", class_key: "facility_component", asset_type: "facility_component", class_name: "Facility component", class_group: "Facilities", spatial: false,
  asset_id: "SWRPMP-990001", name: "Test St PS — Pump 1", status: "Active", department: "Sewer", tags: [], parent_asset_id: "SWRPST-990001", facility_asset_id: "SWRPST-990001" };
const LINK = { id: "00000000-0000-4000-8000-00000000b001", document_id: "00000000-0000-4000-8000-00000000c001", layer: "eos:facility_component", asset_key: PUMP.asset_id, asset_id: PUMP.asset_id, oid: null,
  ref: { layer: "eos:facility_component", id: PUMP.asset_id, eos_id: PUMP.id }, basis: "manual", state: "confirmed", relation: "at", doc_title: "Made-up vibration report" };
/* two made-up layers kept in EOS, one filed under an asset class */
const LAYERS = [{ layer: "Made_Up_Hydrants", title: "Made-up hydrants", asset_type: null, is_asset: true, class_key: "water", geometry_type: "Point", features: 412, fields: 9, last_loaded_at: D.at(-3), last_status: "ok", last_detail: null, seen_by: ["Crew"], source_file: "hydrants.geojson" },
  { layer: "Made_Up_Wards", title: "Made-up wards", asset_type: null, is_asset: false, class_key: null, geometry_type: "Polygon", features: 6, fields: 4, last_loaded_at: D.at(-30), last_status: "ok", last_detail: null, seen_by: [], source_file: "wards.geojson" }];
module.exports = { about: "Asset Administration: the list is called Assets and shows each one's asset class; Load new assets offers a map layer or a spreadsheet; an equipment record lists the documents tied to it.",
  start: () => ({ page: "system/gisdata", now: D.NOW, functions: D.functions, grants: [...eos.ALL_GRANTS, "settings.manage"],
    fixtures: D.fixtures({ "rpc:gis_layer_list": LAYERS, v_document_assets: [LINK], v_assets: url => /id=eq\./.test(url) ? [PUMP] : [PUMP] }) }),
  run: async t => { const p = t.page; await p.settle();
    await p.evaluate(() => { D.assetHier = { classes: [{ key: "water", name: "Water" }], types: [] }; gdPaint(); }); await p.settle({ quiet: 200 });
    const pg = await p.evaluate(() => ({ h: document.querySelector("h1").textContent.trim(), tab: [...document.querySelectorAll("[data-gd-page]")].map(b => b.textContent.replace(/\d+/g, "").trim()), card: [...document.querySelectorAll("#gdRoot h3")].map(h => h.textContent.trim()),
      th: [...document.querySelectorAll("#gdRoot .gxd-t")][0] ? [...[...document.querySelectorAll("#gdRoot .gxd-t")][0].querySelectorAll("thead th")].map(x => x.textContent.trim()) : [], cls: [...document.querySelectorAll("#gdRoot .gxd-t tbody tr.r")].map(r => r.children[3] && r.children[3].textContent.trim()) }));
    t.eq(pg.h, "Administration › Asset Administration", "the page title"); t.ok(pg.tab[0] === "Assets" && pg.card.includes("Assets") && !pg.card.includes("Layers"), "the list should be called Assets: tabs " + pg.tab.join("|") + ", cards " + pg.card.join("|"));
    t.ok(pg.th.includes("Asset class") && pg.th.includes("Asset type"), "the Assets table has no Asset class column: " + pg.th.join("|")); t.eq(pg.cls.join("|"), "Water|Not classified", "the asset class on each row"); await t.shot("assets-list");
    t.ok(await p.evaluate(() => !!document.querySelector('[data-gd="ln-open"]')), "Load new assets is not on the Asset Data page"); await t.check("asset data");
    await p.click('[data-gd="ln-open"]'); await p.settle();
    t.ok(await p.evaluate(() => !!document.querySelector('[data-gd="ln-layer"]') && !!document.querySelector('[data-gd="ln-type"]')), "the chooser did not offer a map layer and a new asset type");
    await t.check("load new assets open"); await t.shot("load-new");
    await p.click('[data-gd="ln-layer"]'); await p.settle();
    t.ok(await p.evaluate(() => !document.querySelector('[data-gd="ln-layer"]') && !!document.querySelector('[data-gd="upload-cancel"]')), "Upload a layer did not open the layer upload");
    await p.to("assets/" + PUMP.id); await p.settle();
    t.ok(await p.evaluate(() => { const b = document.querySelector("#astDocs"); return !!b && b.textContent.includes("Made-up vibration report"); }), "the equipment record does not list its document");
    await t.check("equipment record"); await t.shot("equipment-docs"); } };
