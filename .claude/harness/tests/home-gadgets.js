// Home with the standard gadgets: tiles fit their content and only ever grow, list titles keep their width in narrow tiles,
// rows open from the keyboard, the Fit height switch is saved, and the Notepad gadget hands its text to Add update.
const D = require("../data/base.js");
module.exports = { about: "Home gadgets: fit to content (grow only), readable titles in narrow tiles, keyboard opens a row, Fit height switch saves, Notepad › Ask Claude now.",
  start: () => { const state = { asked: null };
    return { state, page: "home", now: D.NOW, me: { home_layout: null },
      fixtures: D.fixtures({ "rpc:eos_set_my_profile": (u, q, b) => ({ home_layout: (b.p_patch || {}).home_layout }) }),
      functions: { "eos-chat": body => { state.asked = body; return { answer: "## How I read it\n- A note only.\n\n```sources\n[]\n```" }; } } }; },
  run: async t => { const p = t.page;
    const snap = () => p.evaluate(() => { const all = [...document.querySelectorAll(".bd-grid > .gd, #bdGrid > .gd")], g = ty => document.querySelector(`.gd[data-type="${ty}"]`), tl = g("timeline");
      return { n: all.length, fit: all.filter(x => x.dataset.fitRows).length, tall: Object.fromEntries(all.map(x => [x.dataset.type, Math.round(x.getBoundingClientRect().height)])),
        clipped: all.filter(x => { const b = x.querySelector(".gd-b"); return x.dataset.fitRows && b && !b.classList.contains("flush") && b.scrollHeight > b.clientHeight + 4; }).map(x => x.dataset.type),   // a fitted tile whose content still does not fit
        minTitle: Math.min(...[...document.querySelectorAll('.gd[data-type="mytasks"] .gd-li .gd-li-t')].map(e => Math.round(e.getBoundingClientRect().width))), rows: document.querySelectorAll('.gd[data-type="mytasks"] .gd-li').length,
        tlHead: tl && tl.querySelector(":scope > .gd-hd") ? getComputedStyle(tl.querySelector(":scope > .gd-hd")).display : "none", nfLines: Math.max(0, ...[...document.querySelectorAll(".gd-nf .nf-w")].map(x => Math.round(x.getBoundingClientRect().height))) }; });
    const a = await snap(); await t.shot("home", true);
    t.ok(a.n >= 5, `only ${a.n} gadgets on the standard Home`); t.ok(a.rows >= 3, "My tasks lists fewer than three tasks"); t.ok(a.minTitle >= 110, `a task title is squeezed to ${a.minTitle}px`);
    t.ok(a.tlHead === "none", "the Timeline shows two headings"); t.ok(a.nfLines <= 24, "a notification's time wraps onto two lines");
    if (t.wide) { t.ok(a.fit >= 1, "no tile was fitted to its content"); t.ok(!a.clipped.length, "fitted tiles still cut their content: " + a.clipped.join(", ")); } else t.eq(a.fit, 0, "tiles fitted on a phone (they stack at their own height there)");
    await t.check("Home");
    /* grow only: the other tab has one row; the tile must not shrink */
    await p.click('.gd[data-type="mytasks"] [data-tab="owed"]'); await p.waitForTimeout(500); const b = await snap(); if (t.wide) t.ok(b.tall.mytasks >= a.tall.mytasks, `My tasks shrank from ${a.tall.mytasks} to ${b.tall.mytasks}px when the tab changed`);
    await p.click('.gd[data-type="mytasks"] [data-tab="owe"]'); await p.waitForTimeout(400);
    const key = await p.evaluate(async () => { const li = document.querySelector('.gd[data-type="mytasks"] .gd-li[data-go]'); li.focus(); const foc = document.activeElement === li; li.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); await new Promise(r => setTimeout(r, 500)); return { foc, hash: location.hash, role: li.getAttribute("role") }; });
    t.ok(key.foc && key.role === "link", "a task row cannot take keyboard focus as a link"); t.ok(/#\/(home|tasks)\/./.test(key.hash), "Enter on a task row did not open it: " + key.hash);
    await p.to("home");
    /* Edit: Fit height off, add the Notepad gadget, save */
    await p.click("#bdEdit"); await p.waitForTimeout(500);
    const ed = await p.evaluate(() => ({ sw: !!document.querySelector(".bd-fit"), on: (document.querySelector('.bd-fit [data-fit="1"]') || { classList: { contains: () => false } }).classList.contains("on"), anyFit: [...document.querySelectorAll("#bdGrid .gd")].some(x => x.dataset.fitRows) }));
    t.ok(ed.sw && ed.on, "no Fit height switch in Edit, or it is not on by default"); t.ok(!ed.anyFit, "tiles are still fitted while editing (they should show their set size)");
    await p.click('.bd-fit [data-fit="0"]'); await p.waitForTimeout(300);
    await p.evaluate(() => { const l = document.querySelector(".bd-lib"); if (l && l.classList.contains("min")) document.querySelector("#bdLibMin").click(); document.querySelector('.bd-lib [data-add="notepad"]').scrollIntoView(); });
    await p.click('.bd-lib [data-add="notepad"]'); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector("#bdSave").click()); await p.settle();
    const saved = p.sent("rpc:eos_set_my_profile").map(x => (x.p_patch || {}).home_layout).filter(Boolean).pop(), off = await snap();
    if (t.ok(saved, "Save sent no layout")) { t.eq(saved.fit, false, "Fit height saved as"); t.ok(saved.gadgets.some(g => g.type === "notepad"), "the Notepad gadget was not saved"); }
    t.eq(off.fit, 0, "tiles fitted with Fit height off"); await t.check("Home with Fit height off");
    await p.evaluate(() => document.querySelector("#gdNp").scrollIntoView({ block: "center" })); await p.fill("#gdNp", "Flushed hydrant 4 on Cabot today."); await p.click("#gdNpAsk"); await p.waitForTimeout(900); await p.settle({ quiet: 300 });
    const np = await p.evaluate(() => ({ open: !!document.querySelector("#npWrap"), txt: (document.querySelector("#npTxt") || {}).value || "", ai: ((document.querySelector("#npAi") || {}).innerText || "").replace(/\s+/g, " ") }));
    t.ok(np.open && /Flushed hydrant 4/.test(np.txt), "Ask Claude now on the Notepad gadget did not open Add update with the text"); t.ok(/How Claude read it/.test(np.ai), "Add update did not show Claude's reading"); t.eq(t.state.asked && t.state.asked.feature, "update", "the request is labelled");
    await t.shot("notepad"); } };
