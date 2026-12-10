// Administration › Scheduled Processes.
// Every size: each process the database runs is listed with its schedule in plain words, its last run, whether it worked, the
// runs and failures of the last 24 hours, the next run and whether it is switched on. A failed run shows its message, a process
// that is switched off has no next run, and a schedule the page cannot put into words is shown as it is written. Opening a
// process asks for its runs and lists them. The made-up jobs are in data/base.js; none of this is copied from the database.
const eos = require("../eos.js"), D = require("../data/base.js");
module.exports = { about: "Scheduled Processes: schedule in plain words, last run and result, failures, next run, a process's last runs, Check again, and the card on the Administration page.",
  start: () => ({ page: "system/sched", now: D.NOW, grants: [...eos.ALL_GRANTS, "settings.manage"],
    fixtures: D.fixtures({ "rpc:eos_scheduled_processes": D.schedJobs, "rpc:eos_scheduled_process_runs": D.schedRuns }) }),
  run: async t => { const p = t.page; await p.settle();
    t.eq(await p.evaluate(() => document.querySelector("h1").textContent.trim()), "Administration › Scheduled Processes", "the page title");
    const rows = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll("#scBody tr[data-sc]")].map(tr => [tr.dataset.sc, [...tr.children].map(td => td.innerText.replace(/\s+/g, " ").trim())])));
    t.eq(Object.keys(rows).length, D.schedJobs.length, "processes listed");
    const cell = (n, i) => (rows[n] || [])[i] || "";
    t.ok(/^Find work addresses/.test(cell("eos-work-geocode", 0)) && /eos-work-geocode$/.test(cell("eos-work-geocode", 0)), "a process shows its plain name and its job name: " + cell("eos-work-geocode", 0));
    t.eq(cell("eos-work-geocode", 1), "Every 5 minutes", "a schedule that runs every few minutes");
    t.eq(cell("eos-recurring-daily", 1), "Every day at 4:10 AM", "a daily schedule, in the city's time");
    t.eq(cell("eos-notify-daily", 1), "Weekdays at 5:05 AM", "a weekday schedule");
    t.eq(cell("eos-forestry-nightly", 1), "Every day at 1:15 AM", "a schedule kept in UTC, shown in the city's time");
    t.eq(cell("eos-made-up-job", 1), "0 12 1 * *", "a schedule the page cannot put into words is shown as written");
    t.ok(/^Made up job/.test(cell("eos-made-up-job", 0)), "a job with no plain name gets one from its job name: " + cell("eos-made-up-job", 0));
    t.ok(/^Failed/.test(cell("eos-notify-daily", 3)) && /Made-up failure/.test(cell("eos-notify-daily", 3)), "a failed run shows Failed and its message: " + cell("eos-notify-daily", 3));
    t.ok(/1 failed/.test(cell("eos-notify-daily", 4)), "failures in the last 24 hours: " + cell("eos-notify-daily", 4));
    t.eq(cell("eos-work-geocode", 3), "Worked", "a run that worked"); t.eq(cell("eos-work-geocode", 4), "288", "runs in the last 24 hours");
    t.eq(cell("eos-forestry-nightly", 3), "No run on record", "a process that has not run"); t.eq(cell("eos-forestry-nightly", 5), "—", "a process that is switched off has no next run"); t.eq(cell("eos-forestry-nightly", 6), "Off", "a process that is switched off");
    t.eq(cell("eos-made-up-job", 5), "—", "no next run is worked out for a schedule the page cannot read");
    const next = await p.evaluate(jobs => jobs.map(j => { const d = schedNext(j); return d ? d.toISOString() : null; }), D.schedJobs);
    t.eq(next[0], "2026-12-10T15:05:00.000Z", "next run of an every-5-minutes job"); t.eq(next[1], "2026-12-11T09:10:00.000Z", "next run of the 4:10 AM job"); t.eq(next[2], "2026-12-11T10:05:00.000Z", "next run of the weekday 5:05 AM job");
    t.eq(await p.evaluate(() => { const d = schedNext({ schedule: "5 9,10 * * 1-5", active: true, local_hour: 5 }); return d && d.toISOString(); }), "2026-12-11T10:05:00.000Z", "a weekday job after its time on a Thursday runs next on Friday");
    t.ok(/5 processes · 1 switched off · 1 with a failed run/.test(await p.evaluate(() => document.querySelector("#scMeta").textContent)), "the count line above the table");
    t.ok(await p.evaluate(() => /Email ingest/.test(document.querySelector(".sc-o").innerText) && /Nightly check/.test(document.querySelector(".sc-o").innerText)), "the ingest and the nightly check are listed as run from outside the database");
    await t.check("scheduled processes"); await t.shot("list");
    // open a process: its runs are asked for and listed
    await p.click('#scBody tr[data-sc="eos-notify-daily"]'); await p.settle();
    const asked = p.sent("rpc:eos_scheduled_process_runs")[0]; t.ok(asked && asked.p_name === "eos-notify-daily", "opening a process asked for " + JSON.stringify(asked));
    const runs = await p.evaluate(() => ({ n: document.querySelectorAll("#scBody .sc-runs tbody tr").length, txt: (document.querySelector("#scBody .sc-x") || {}).innerText || "", open: document.querySelector('#scBody tr[data-sc="eos-notify-daily"]').getAttribute("aria-expanded") }));
    t.eq(runs.n, D.schedRuns.length, "runs listed for the open process"); t.ok(/Last 25 runs of Daily notifications/.test(runs.txt) && /Made-up failure/.test(runs.txt), "the runs list: " + runs.txt.slice(0, 120)); t.eq(runs.open, "true", "the open row says it is open");
    await t.check("scheduled processes › runs"); await t.shot("runs");
    await p.click('#scBody tr[data-sc="eos-notify-daily"]'); await p.settle();
    t.eq(await p.evaluate(() => document.querySelectorAll("#scBody .sc-x").length), 0, "picking the open process again closes it");
    if (t.size === "desktop" && t.theme === "light") {
      const before = p.calls.filter(c => c.name === "rpc:eos_scheduled_processes").length; await p.click("#scRun"); await p.settle();
      t.eq(p.calls.filter(c => c.name === "rpc:eos_scheduled_processes").length, before + 1, "Check again reads the list again");
      await p.to("system"); await p.settle();
      const card = await p.evaluate(() => { const a = document.querySelector('[data-sysk="sched"]'); return a ? { planned: /Planned/.test(a.innerText), href: a.getAttribute("href"), line: sysCardStatus("sched").line } : null; });
      t.ok(card && !card.planned && card.href === "#/system/sched", "the Administration card should open the page, not a planned task: " + JSON.stringify(card)); t.ok(card && /5 processes · 1 with a failed run/.test(card.line), "the card's line: " + (card && card.line)); } } };
