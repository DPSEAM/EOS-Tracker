// Administration › Import / Export.
// Every size: Category, Type and Format pickers, the Jobs and Format Editor tabs, the Delete / Save / Save As / Import / Export
// buttons, the fields of the type on the left and the format's columns on the right; Jobs lists the loads on record.
// Desktop: a format is changed and saved, saved under a new name and deleted; a made-up sheet of tasks is previewed (rows with a
// problem are named and left out) and the rest are created through eos_create; an export writes the format's columns to CSV;
// a budget type opens the Budget Load window with the format matching the columns, and a match made there can be saved as a format.
// The spreadsheet library is not available in the harness (outside services are off), so a small stand-in reads the made-up file.
const eos = require("../eos.js"), D = require("../data/base.js"), fs = require("fs"), os = require("os"), path = require("path");
const READER = () => { window.XLSX = { read: buf => { const rows = new TextDecoder().decode(buf).split("\n").map(l => l.split("|").map(c => c === "" ? null : c)); return { SheetNames: ["Invoices"], Sheets: { Invoices: { "!ref": "A1", rows } } }; },
  utils: { decode_range: () => ({ s: { r: 0, c: 0 }, e: { r: 59, c: 20 } }), sheet_to_json: ws => ws.rows } }; };
const file = rows => ({ name: "made-up.xlsx", mimeType: "application/octet-stream", buffer: Buffer.from(rows.map(r => r.join("|")).join("\n")) });
module.exports = { about: "Import / Export: category, type and named format; Format Editor; Jobs; tasks imported from a sheet after a preview; export to CSV; budget files handed to the Budget Load window with a named format.",
  start: () => ({ page: "system/impexp", now: D.NOW, grants: [...eos.ALL_GRANTS, "settings.manage", "budget.load"],
    fixtures: D.fixtures({ v_settings: D.settingsWith({ io_formats: D.ioFormats, opengov_field_map: D.ogMap, editing: D.ioEditing }),
      "rpc:eos_io_format_save": (url, req) => { const b = JSON.parse(req.postData()); return { id: b.p_id || "fmt-made-up-new", list: [...(D.ioFormats[b.p_type] || []).filter(x => x.id !== b.p_id), { id: b.p_id || "fmt-made-up-new", name: b.p_name, cols: b.p_cols, by: D.ME, at: D.NOW }] }; },
      "rpc:eos_io_format_delete": (url, req) => { const b = JSON.parse(req.postData()); return (D.ioFormats[b.p_type] || []).filter(x => x.id !== b.p_id); },
      "rpc:eos_create": { id: D.uid(7777), batch: D.uid(7778) } }) }),
  run: async t => { const p = t.page; await p.settle();
    t.eq(await p.evaluate(() => document.querySelector("h1").textContent.trim()), "Administration › Import / Export", "the page title");
    const top = await p.evaluate(() => ({ cats: [...document.querySelectorAll("#ioCat option")].map(o => o.textContent).join(), types: [...document.querySelectorAll("#ioType option")].map(o => o.textContent).join(), fmts: [...document.querySelectorAll("#ioFmt option")].map(o => o.textContent).join("|"),
      tabs: [...document.querySelectorAll(".io-bar .k-seg button")].map(b => b.textContent).join(), acts: [...document.querySelectorAll(".io-acts button")].map(b => b.textContent.trim() + (b.disabled ? " (off)" : "")).join(", "),
      fields: document.querySelectorAll("#ioFl label").length, cols: document.querySelectorAll(".io-cols tbody tr").length, need: [...document.querySelectorAll("#ioFl label")].filter(l => /needed/.test(l.textContent)).map(l => l.querySelector("span").textContent).join() }));
    t.eq(top.cats, "Work,Budget,Directory,Assets,Records", "the categories"); t.eq(top.types, "Tasks,Work orders,Projects", "the types of Work");
    t.eq(top.fmts, "EOS standard (every field)|OpenGov field names|Field crew sheet|Someone else's sheet", "the formats of tasks: built in first, then the saved ones by name");
    t.eq(top.tabs, "Jobs,Format Editor", "the two tabs"); t.eq(top.acts, "Delete (off), Save (off), Save As, Import, Export", "the buttons, with a built-in format picked");
    t.ok(top.fields > 14 && top.cols === top.fields, `EOS standard should hold every field (fields ${top.fields}, columns ${top.cols})`); t.eq(top.need, "Instructions", "the field a task cannot be made without");
    await t.check("import / export"); await t.shot("standard");
    await p.selectOption("#ioFmt", "opengov"); await p.settle();
    t.eq(await p.evaluate(() => [...document.querySelectorAll(".io-cols .io-h")].map(i => i.value).sort().join()), "DueDateField,InstructionsField,PriorityField,StatusField", "OpenGov's names, for the fields that have a plain one");
    await p.selectOption("#ioFmt", "fmt-made-up-1"); await p.settle();
    t.eq(await p.evaluate(() => [...document.querySelectorAll(".io-cols .io-h")].map(i => i.value).join()), "Job,What to do,State,Due by,Crew,Work order,Hours,Vendor?", "a saved format's column headings, in order");
    t.eq(await p.evaluate(() => ["ioDel", "ioSave"].map(i => document.getElementById(i).disabled).join()), "false,true", "a saved format can be deleted; Save waits for a change");
    await t.check("import / export › saved format"); await t.shot("format");
    for (const [cat, type, n, imp] of [["budget", "invoice", 18, true], ["directory", "people", 0, false], ["assets", "assets", 0, false], ["records", "documents", 0, false]]) { await p.selectOption("#ioCat", cat); await p.settle(); await p.selectOption("#ioType", type); await p.settle();
      const s = await p.evaluate(() => ({ fields: document.querySelectorAll("#ioFl label").length, cols: document.querySelectorAll(".io-cols tbody tr").length, imp: !document.getElementById("ioImportBtn").disabled, exp: !document.getElementById("ioExportBtn").disabled }));
      t.ok(s.fields > 3 && s.cols === s.fields && (!n || s.fields === n), `${type}: fields ${s.fields}, columns ${s.cols}`); t.eq(s.imp, imp, `${type}: Import is offered`); t.ok(s.exp, `${type}: Export should be offered`); await t.check("import / export › " + type); }
    await p.click('.io-bar [data-kseg="jobs"]'); await p.settle();
    const jobs = await p.evaluate(() => [...document.querySelectorAll(".io-jobs tbody tr")].map(tr => tr.innerText.replace(/\s+/g, " ").trim()));
    t.eq(jobs.length, 1, "loads on record"); t.ok(/Purchase orders · import FY27 PO Log\.xlsx Tracy Example 35 new · 74 brought up to date/.test(jobs[0] || ""), "a load on record: " + jobs[0]);
    await t.check("import / export › jobs"); await t.shot("jobs");
    await p.click('.io-bar [data-kseg="editor"]'); await p.settle(); await p.selectOption("#ioCat", "work"); await p.settle(); await p.selectOption("#ioFmt", "fmt-made-up-1"); await p.settle();
    if (!(t.size === "desktop" && t.theme === "light")) return;
    // change a format: a heading, the order, a field taken out; then Save
    await p.fill('[data-ioh="0"]', "Job name"); t.eq(await p.evaluate(() => document.getElementById("ioSave").disabled), false, "Save should wake up when a heading changes");
    await p.click('[data-iod="0"]'); await p.settle(); await p.evaluate(() => document.querySelector('[data-iof="labor_hours"]').click()); await p.settle();
    t.eq(await p.evaluate(() => [...document.querySelectorAll(".io-cols .io-h")].map(i => i.value).join()), "What to do,Job name,State,Due by,Crew,Work order,Vendor?", "the columns after a move and a field taken out");
    // leaving with unsaved changes asks first
    await p.selectOption("#ioType", "projects"); await p.settle(); t.ok(/Leave without saving/.test(await p.evaluate(() => (document.querySelector(".k-ask") || {}).innerText || "")), "changing the type with unsaved changes should ask first");
    await p.click('.k-ask [data-ka="no"]'); await p.settle(); t.eq(await p.evaluate(() => document.getElementById("ioType").value), "tasks", "staying keeps the type"); t.eq(await p.evaluate(() => document.querySelectorAll(".io-cols tbody tr").length), 7, "staying keeps the unsaved columns");
    await p.click("#ioSave"); await p.settle();
    const sv = p.sent("rpc:eos_io_format_save")[0]; t.ok(sv && sv.p_type === "tasks" && sv.p_id === "fmt-made-up-1" && sv.p_name === "Field crew sheet" && sv.p_cols.length === 7 && sv.p_cols[1].f === "title" && sv.p_cols[1].h === "Job name", "Save sent " + JSON.stringify(sv));
    // Save As asks for a name
    await p.click("#ioSaveAs"); await p.settle(); await p.fill(".k-ask input", "Crew sheet two"); await p.click('.k-ask [data-ka="yes"]'); await p.settle();
    const sa = p.sent("rpc:eos_io_format_save")[1]; t.ok(sa && sa.p_id === null && sa.p_name === "Crew sheet two" && sa.p_cols.length === 7, "Save As sent " + JSON.stringify(sa));
    t.eq(await p.evaluate(() => document.getElementById("ioFmt").selectedOptions[0].textContent), "Crew sheet two", "the new format is the one picked");
    // Delete asks first
    await p.selectOption("#ioFmt", "fmt-made-up-1"); await p.settle(); await p.click("#ioDel"); await p.settle(); t.eq(p.sent("rpc:eos_io_format_delete").length, 0, "nothing is deleted before the answer");
    await p.click('.k-ask [data-ka="yes"]'); await p.settle();
    const dl = p.sent("rpc:eos_io_format_delete")[0]; t.ok(dl && dl.p_type === "tasks" && dl.p_id === "fmt-made-up-1", "Delete sent " + JSON.stringify(dl)); t.eq(await p.evaluate(() => document.getElementById("ioFmt").value), "std", "after a delete the standard format is picked");
    // import tasks: preview, problems named, the rest created
    await p.evaluate(fmts => { IO_FMT = fmts; IO.fmt = "fmt-made-up-1"; ioPick(); ioPaint(); }, D.ioFormats); await p.settle(); await p.evaluate(READER);
    const who = D.people[1].full_name, who2 = D.people[2].full_name, wo = D.wos[0];
    let [fc] = await Promise.all([p.waitForEvent("filechooser"), p.click("#ioImportBtn")]);
    await fc.setFiles(file([["Made-up crew sheet"], ["Job", "What to do", "State", "Due by", "Crew", "Work order", "Hours", "Vendor?", "Extra"], ["Flush hydrant 9", "Open slowly", "planned", "2026-12-20", who + "; " + who2, wo.project_name, "2.5", "no", "x"],
      ["Paint curb", "Yellow, 40 feet", "In Progress", "12/24/2026", who, "", "", "Yes", ""], ["No instructions here", "", "Planned", "", "", "", "", "", ""], ["Bad ones", "Do it", "Nearly done", "soon", "Nobody Atall", "No such order", "lots", "maybe", ""]])); await p.settle();
    const pre = await p.evaluate(() => ({ txt: document.querySelector("#ioImp").innerText, go: document.querySelector("#ioGo").textContent, rows: document.querySelectorAll(".io-pt tbody tr").length }));
    t.ok(/4 rows under the headings on row 2/.test(pre.txt) && /2 ready/.test(pre.txt) && /2 with a problem/.test(pre.txt) && /8 columns matched/.test(pre.txt), "the preview's counts: " + pre.txt.slice(0, 260).replace(/\s+/g, " "));
    t.ok(/In the file but not in the format, so not read: Extra/.test(pre.txt), "a column of the file that the format does not have should be named");
    for (const s of ["Row 5: Instructions is needed", "“Nearly done” is not one of the choices", "“soon” is not a date", "no one called “Nobody Atall”", "no work order called “No such order”", "“lots” is not a number", "“maybe” is not Yes or No"]) t.ok(pre.txt.includes(s), "the preview should say: " + s);
    t.eq(pre.go, "Import 2 tasks", "the import button says how many"); t.eq(pre.rows, 2, "rows shown as they will be created"); t.eq(p.sent("rpc:eos_create").length, 0, "nothing is created before Import is pressed");
    await t.check("import preview"); await t.shot("import-preview");
    await p.click("#ioGo"); await p.settle();
    const made = p.sent("rpc:eos_create"); t.eq(made.length, 2, "tasks created");
    t.ok(made[0] && made[0].p_table === "tasks" && JSON.stringify(made[0].p_values) === JSON.stringify({ title: "Flush hydrant 9", instructions: "Open slowly", status: "Planned", due_date: "2026-12-20", labor_ids: [D.people[1].id, D.people[2].id], work_order_id: wo.id, labor_hours: 2.5, vendor_performed: false }), "the first task was sent as " + JSON.stringify(made[0]));
    t.ok(made[1] && made[1].p_values.due_date === "2026-12-24" && made[1].p_values.vendor_performed === true && !("work_order_id" in made[1].p_values), "the second task was sent as " + JSON.stringify(made[1]));
    t.ok(/2 tasks created/.test(await p.evaluate(() => document.querySelector("#ioImp").innerText)), "the result after the import"); await p.click("#ioGo"); await p.settle();
    // export: the format's columns, as CSV
    await p.click("#ioExportBtn"); await p.settle();
    const [down] = await Promise.all([p.waitForEvent("download"), p.evaluate(() => [...document.querySelectorAll("#expMenu button")].find(b => /CSV/.test(b.textContent)).click())]);
    const out = path.join(os.tmpdir(), "eos-io-test-" + process.pid + ".csv"); await down.saveAs(out); const csv = fs.readFileSync(out, "utf8").replace(/^﻿/, "").split("\r\n"); fs.unlinkSync(out);
    t.ok(/^EOS_Tasks_.*\.csv$/.test(down.suggestedFilename()), "the export's file name: " + down.suggestedFilename()); t.eq(csv[0], "Job,What to do,State,Due by,Crew,Work order,Hours,Vendor?", "the export's first line is the format's headings");
    t.ok(csv.some(l => l.startsWith("Flush hydrant") && l.includes(wo.project_name)), "the export names the work order and the people, not their ids: " + csv[1]);
    // a budget type: the Budget Load window opens with the format, and a match made there can be saved as a format
    await p.selectOption("#ioCat", "budget"); await p.settle(); await p.selectOption("#ioType", "invoice"); await p.settle(); await p.selectOption("#ioFmt", "fmt-made-up-3"); await p.settle(); await p.click("#ioImportBtn"); await p.settle();
    t.ok(/Columns are matched with the format Invoice log, made-up layout/.test(await p.evaluate(() => (document.querySelector(".pv-sheet") || {}).innerText || "")), "the Budget Load window should say which format matches the columns");
    await p.setInputFiles("#ldFiles", file([["Purchase Order No", "Supplier", "Net Amt", "INVOICE NUMBER"], ["27001234", "Made-Up Paving Co", "1200.50", "INV-1"], ["27001235", "Invented Supply LLC", "88", "INV-2"]])); await p.settle();
    const found = await p.evaluate(() => (document.querySelector("#ldList tr[data-i] td:nth-child(4)") || {}).innerText || ""); t.ok(/2 rows/.test(found) && /fields matched/.test(found), "the made-up invoice tab, matched with the format: " + found);
    await p.click("#ldList .ldFields"); await p.settle();
    const map = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll("#ldMap .ldCol")].map(s => [s.dataset.k, s.selectedOptions[0].textContent])));
    t.ok(/Purchase Order No/.test(map.po) && /Supplier/.test(map.vendor) && /Net Amt/.test(map.net), "the format's headings chose the columns: " + JSON.stringify({ po: map.po, vendor: map.vendor, net: map.net }));
    t.eq(await p.evaluate(() => [...document.querySelectorAll("#ldFmt option")].map(o => o.textContent).slice(1).join()), "Invoice log, made-up layout", "the named formats offered in the Budget Load window");
    await t.check("budget load with a format"); await t.shot("budget-load");
    const before = p.sent("rpc:eos_io_format_save").length; await p.click("#ldFmtSave"); await p.settle(); await p.fill(".k-ask input", "Invoices, second layout"); await p.click('.k-ask [data-ka="yes"]'); await p.settle();
    const fs2 = p.sent("rpc:eos_io_format_save")[before]; t.ok(fs2 && fs2.p_type === "invoice" && fs2.p_id === null && fs2.p_name === "Invoices, second layout" && fs2.p_cols.some(c => c.f === "po" && c.h === "Purchase Order No"), "Save as a format, from the Budget Load window, sent " + JSON.stringify(fs2)); } };
