// Administration › Asset Data: the Load new assets chooser, and the Documents section on an equipment record kept in EOS.
const eos = require("../eos.js"), D = require("../data/base.js");
const PUMP = { id: "00000000-0000-4000-8000-00000000a001", class_key: "facility_component", asset_type: "facility_component", class_name: "Facility component", class_group: "Facilities", spatial: false,
  asset_id: "SWRPMP-990001", name: "Test St PS — Pump 1", status: "Active", department: "Sewer", tags: [], parent_asset_id: "SWRPST-990001", facility_asset_id: "SWRPST-990001" };
const LINK = { id: "00000000-0000-4000-8000-00000000b001", document_id: "00000000-0000-4000-8000-00000000c001", layer: "eos:facility_component", asset_key: PUMP.asset_id, asset_id: PUMP.asset_id, oid: null,
  ref: { layer: "eos:facility_component", id: PUMP.asset_id, eos_id: PUMP.id }, basis: "manual", state: "confirmed", relation: "at", doc_title: "Made-up vibration report" };
module.exports = { about: "Asset Data: Load new assets offers a map layer or a spreadsheet; an equipment record lists the documents tied to it.",
  start: () => ({ page: "system/gisdata", now: D.NOW, functions: D.functions, grants: [...eos.ALL_GRANTS, "settings.manage"],
    fixtures: D.fixtures({ "rpc:gis_layer_list": [], v_document_assets: [LINK], v_assets: url => /id=eq\./.test(url) ? [PUMP] : [PUMP] }) }),
  run: async t => { const p = t.page; await p.settle();
    t.ok(await p.evaluate(() => !!document.querySelector('[data-gd="ln-open"]')), "Load new assets is not on the Asset Data page"); await t.check("asset data");
    await p.click('[data-gd="ln-open"]'); await p.settle();
    t.ok(await p.evaluate(() => !!document.querySelector('[data-gd="ln-layer"]') && !!document.querySelector('[data-gd="ln-type"]')), "the chooser did not offer a map layer and a new asset type");
    await t.check("load new assets open"); await t.shot("load-new");
    await p.click('[data-gd="ln-layer"]'); await p.settle();
    t.ok(await p.evaluate(() => !document.querySelector('[data-gd="ln-layer"]') && !!document.querySelector('[data-gd="upload-cancel"]')), "Upload a layer did not open the layer upload");
    await p.to("assets/" + PUMP.id); await p.settle();
    t.ok(await p.evaluate(() => { const b = document.querySelector("#astDocs"); return !!b && b.textContent.includes("Made-up vibration report"); }), "the equipment record does not list its document");
    await t.check("equipment record"); await t.shot("equipment-docs"); } };
