// Documents: parcels drawn on the Documents map (lines when zoomed in, lot numbers closer still, a switch that is remembered),
// and the Uploads view (each upload as a row, its files, and what did not upload and why).
const D = require("../data/base.js");
const C = [42.5584, -70.8801];
const PTS = Array.from({ length: 60 }, (_, i) => ({ id: "d" + i, display_title: "Plan " + (i + 1), filename: "p" + i + ".pdf", file_type: "pdf", document_category: "Plans", department: "Engineering", doc_date: "2020-01-05", latitude: C[0] + (((i * 7919) % 200) - 100) / 40000, longitude: C[1] + (((i * 6271) % 200) - 100) / 30000, location_status: "in_storage", location_text: "Cabot St" }));
/* a made-up grid of lots covering whatever box the map asks for */
const parcels = (u, q, b) => { const dx = 0.00055, dy = 0.00035, out = [];
  for (let i = Math.floor(b.p_w / dx); i * dx < b.p_e; i++) for (let j = Math.floor(b.p_s / dy); j * dy < b.p_n; j++) { const x = i * dx, y = j * dy, g = .00004;
    out.push([`${Math.abs(i) % 98 + 1}-${Math.abs(j) % 300 + 1}`, +(x + dx / 2).toFixed(6), +(y + dy / 2).toFixed(6), [[[[x + g, y + g], [x + dx - g, y + g], [x + dx - g, y + dy - g], [x + g, y + dy - g], [x + g, y + g]]]]]); if (out.length >= (b.p_max || 3000)) return out; }
  return out; };
const B1 = "app-2026-12-08-aaaa1111", B2 = "app-2026-12-01-bbbb2222", B3 = "app-2026-11-20-cccc3333";
const up = (i, b, o = {}) => ({ id: "u" + b.slice(-4) + i, display_title: o.read ? `Plan and profile, Elm Street sheet ${i + 1}` : `sheet_${i + 1}.pdf`, title: o.read ? `Plan and profile, Elm Street sheet ${i + 1}` : null, filename: `sheet_${i + 1}.pdf`, file_type: "application/pdf", file_size_bytes: 400000 + i * 1300,
  source_folder_id: b, source_folder_name: o.folder || "Numbered plans/Set 12", uploaded_by_name: o.by || "Test Person", created_at: o.at || "2026-12-08T15:0" + (i % 10) + ":00Z", drive_file_id: o.drive ? "dr" + i : null, drive_url: null, location_status: o.drive ? "in_drive" : "in_storage",
  text_processed_at: o.read ? "2026-12-08T18:00:00Z" : null, latitude: o.map ? 42.55 : null, document_category: o.read ? "Plans" : null, doc_date: o.read ? "1964-05-01" : null, dwg_plan_set: null });
const UPLOADS = [...Array.from({ length: 42 }, (_, i) => up(i, B1, { drive: i < 30, read: i < 12, map: i < 10 })), ...Array.from({ length: 6 }, (_, i) => up(i, B2, { drive: true, read: true, map: i < 5, at: "2026-12-01T13:00:00Z", by: "Pat Field", folder: "Uploaded in the EOS app" })),
  ...Array.from({ length: 350 }, (_, i) => up(i, B3, { drive: true, read: true, map: true, at: "2026-11-20T10:00:00Z", folder: "Water tie cards" }))];
const RUNS = [{ batch: B1, at: "2026-12-08T15:12:00Z", by: "Test Person", n: 47, c: { done: 42, fail: 2, big: 1, dup: 1, skip: 1 }, folders: ["Numbered plans"], miss: [
  { n: "sheet_43.pdf", p: "Numbered plans/Set 12", s: 812000, st: "fail", m: "The file did not finish uploading — try again" }, { n: "sheet_44.pdf", p: "Numbered plans/Set 12", s: 912000, st: "fail", m: "Failed to fetch" },
  { n: "overall_site_plan.tif", p: "Numbered plans/Set 12", s: 88000000, st: "big", m: "Over 50 MB — use the EOS Import folder" }, { n: "sheet_01_copy.pdf", p: "Numbered plans/Set 12", s: 400000, st: "dup", m: "Already in EOS" }, { n: "Thumbs.db", p: "Numbered plans/Set 12", s: 9000, st: "skip", m: "System file" }] }];
module.exports = { about: "Documents: parcels on the map (lines, lot numbers, the switch is remembered, pins still show) and the Uploads view (uploads, their files, what did not upload).",
  start: () => ({ now: D.NOW, functions: D.functions, fixtures: D.fixtures({ v_documents: u => /source_folder_id=like/.test(u.search) ? UPLOADS : [], "rpc:eos_doc_points_json": PTS, "rpc:eos_parcels_in": parcels, v_document_counts: [{ total: 398 }], "rpc:eos_known_md5": [] }) }),
  run: async t => { const p = t.page;
    /* ── parcels on the map ── */
    await p.evaluate(() => { UI.documents.mode = "map"; }); await p.to("documents"); await p.waitForTimeout(600);
    const st = () => p.evaluate(() => ({ lines: DOC_PCL.lyr ? DOC_PCL.lyr.getLayers().length : -1, labs: DOC_PCL.labs ? DOC_PCL.labs.getLayers().length : -1, on: (document.getElementById("docPclBtn") || { getAttribute: () => null }).getAttribute("aria-pressed") }));
    const view = async z => { await p.evaluate(([c, z]) => { docMap.setView(c, z, { animate: false }); }, [C, z]); await p.waitForTimeout(500); await p.settle({ quiet: 400 }); return st(); };
    const far = await st(); t.eq(far.on, "true", "the Parcels switch starts"); t.eq(far.lines, 0, "parcel lines drawn at city scale");
    const mid = await view(16.5); t.ok(mid.lines > 0, "no parcel lines at street scale"); t.eq(mid.labs, 0, "lot numbers shown before the lots are big enough to read");
    const near = await view(18), calls = p.sent("rpc:eos_parcels_in").length; t.ok(near.lines > 0 && near.labs > 0, `zoomed right in: ${near.lines} lots and ${near.labs} lot numbers`);
    const overlaps = await p.evaluate(() => { const r = [...document.querySelectorAll(".doc-pcl-lab span")].map(e => e.getBoundingClientRect()); let n = 0; for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) { const a = r[i], b = r[j]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) n++; } return n; });
    t.eq(overlaps, 0, "lot numbers that overlap each other"); await t.shot("parcels");
    await p.evaluate(() => { docMap.panBy([60, 40], { animate: false }); }); await p.waitForTimeout(600); t.eq(p.sent("rpc:eos_parcels_in").length, calls, "a small pan should not ask the database for parcels again; calls");
    await p.click("#docPclBtn"); await p.waitForTimeout(400); const off = await st(); t.ok(off.lines === 0 && off.labs === 0 && off.on === "false", "switching Parcels off left them on the map"); t.eq(await p.evaluate(() => localStorage.getItem("eos_doc_parcels")), "0", "the switch is remembered as");
    await p.click("#docPclBtn"); await p.waitForTimeout(300); await p.settle({ quiet: 400 }); t.ok((await st()).lines > 0, "switching Parcels back on drew nothing");
    await view(15); t.ok(await p.evaluate(() => document.querySelectorAll("#docMap .leaflet-marker-icon:not(.doc-pcl-lab)").length) > 0, "the document pins are gone"); await t.check("Documents map");
    /* ── the Uploads view ── */
    await p.evaluate(r => { localStorage.setItem("eos_up_runs", JSON.stringify(r)); UI.documents.mode = "list"; render(); }, RUNS); await p.settle();
    await p.click('#docView [data-dv="uploads"]'); await p.settle();
    const ut = () => p.evaluate(() => ({ cards: [...document.querySelectorAll("#upTrack .card .ch h3")].map(h => h.innerText), b: document.querySelectorAll('[data-stroot="upb"] tr.st-r').length, f: document.querySelectorAll('[data-stroot="upf"] tr.st-r').length,
      hits: (() => { const a = document.querySelector("#docView").getBoundingClientRect(); let n = 0; document.querySelectorAll("#bar .hd-new, #bar .hd-ib, #meBtn, #bar .hd-s").forEach(e => { const r = e.getBoundingClientRect(); if (r.width && r.left < a.right - 1 && a.left < r.right - 1 && r.top < a.bottom - 1 && a.top < r.bottom - 1) n++; }); return n; })() }));
    const s0 = await ut(); t.eq(s0.cards.length, 2, "cards on the Uploads view"); t.eq(s0.b, 3, "uploads listed"); t.eq(s0.f, 300, "files shown at first (300 at a time)"); t.eq(s0.hits, 0, "top bar buttons sitting on the List | Map | Uploads switch"); await t.check("Uploads"); await t.shot("uploads");
    await p.click(`[data-stroot="upb"] tr.st-r[data-id="${B1}"] td.st-fx`); await p.settle({ quiet: 400 });
    const s1 = await ut(), run = await p.evaluate(() => { const e = document.querySelector(".upt-run"); return e ? e.querySelector(".upt-sum").innerText + " || " + [...e.querySelectorAll("details")].map(d => d.querySelector("summary").innerText).join(", ") : ""; });
    t.eq(s1.f, 42, "files listed for the chosen upload"); t.ok(/42 of 47/.test(run), "the upload's summary should say 42 of 47 uploaded; it says: " + run); t.ok(/did not|not upload|fail/i.test(run), "what did not upload is not listed: " + run); await t.check("one upload"); await t.shot("one-upload", true); } };
