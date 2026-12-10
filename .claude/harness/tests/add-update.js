// + New › Add update, with "Ask Claude now". Claude's reply is written here, so this proves the window handles a reply
// (headings, change cards, Apply, Apply all, a failure) and sends the right edits. It does not prove Claude answers well.
const D = require("../data/base.js");
const T = D.tasks[0], WO = D.wos[0];
const ANSWER = `## How I read it
- You said the hydrant was flushed today and "ran clear after 4 minutes" — that finishes the flushing on this task.
- "Cap threads are worn, ordered a new cap, expect it Dec 18" — a follow-up that belongs in next steps.

## Changes
- Task: mark it Completed and record the update as a note.
- Work order: set next steps to the cap replacement.

## Not done here
- You asked for a new task to replace the cap. Press Send to EOS and the next ingest files it.

Review the changes below and press Apply if they are right. [1]

\`\`\`sources
[{"n":1,"type":"task","id":"${T.task_id}","title":"${T.title}"}]
\`\`\`
\`\`\`followups
["What else is open on this work order?"]
\`\`\`
\`\`\`changes
[{"type":"task","id":"${T.id}","set":{"status":"Completed","next_steps":"Replace the cap when it arrives (expected Dec 18)."},"note":"Flushed the hydrant today, ran clear after 4 minutes. Cap threads are worn, ordered a new cap, expect it Dec 18.","why":"You said the hydrant was flushed and ran clear."},
 {"type":"work_order","id":"${WO.id}","set":{"next_steps":"Replace the worn cap (cap expected Dec 18)."},"why":"The cap replacement is the next step on this work order."}]
\`\`\``;
const TEXT = "Flushed the hydrant today, ran clear after 4 minutes. Cap threads are worn, ordered a new cap, expect it Dec 18. Make a new task to replace the cap.";
module.exports = { about: "Add update › Ask Claude now: busy and failure states, how Claude read it, change cards, Apply and Apply all send the right edits, Send to EOS still works.",
  start: () => { const state = { fail: false, asked: null };
    return { state, page: "tasks/" + T.id, now: D.NOW,
      fixtures: D.fixtures({ "rpc:eos_edit": (u, q, b) => ({ batch: "b-" + b.p_table }), "rpc:eos_create": { id: D.uid(990) }, "rpc:eos_notepad_submit": {} }),
      functions: { "eos-chat": async body => { state.asked = body; await new Promise(r => setTimeout(r, 500)); return state.fail ? { status: 502, json: { error: "The AI service returned an error (502)." } } : { answer: ANSWER, queries: 2, mode: "chat" }; } } }; },
  run: async t => { const p = t.page, S = t.state, txt = sel => p.evaluate(s => (document.querySelector(s) || {}).innerText || "", sel);
    await p.click("#detail .btn-update"); await p.waitForTimeout(300);
    t.ok(await p.locator("#npAsk").isVisible(), "no Ask Claude now button"); t.ok(await p.locator("#npGo").isVisible(), "no Send to EOS button");
    await p.click("#npAsk"); t.ok(/Write the update first/.test(await txt("#npMsg")), "asking with nothing written should say to write the update first");
    await p.fill("#npTxt", TEXT);
    S.fail = true; await p.click("#npAsk"); await p.waitForTimeout(200); t.ok(/Reading the update/.test(await txt("#npAi")), "no busy message while Claude reads"); await p.waitForTimeout(900);
    const err = await txt("#npAi .ed-err"); t.ok(/502/.test(err) && /Send to EOS/.test(err), `a failure should say what failed and that Send to EOS still works; it says "${err}"`);
    S.fail = false; await p.click("#npAsk"); await p.waitForTimeout(900); await p.settle({ quiet: 300 });
    const r = await p.evaluate(() => { const a = document.querySelector("#npAi"), box = document.querySelector(".np").getBoundingClientRect(), x = document.querySelector("#npX").getBoundingClientRect(), rail = document.querySelector(".rail").getBoundingClientRect();
      return { heads: [...a.querySelectorAll(".md7 h1,.md7 h2,.md7 h3")].map(h => h.textContent), cards: a.querySelectorAll(".aic").length, why: a.querySelectorAll(".aic-why").length, all: !!a.querySelector("#npApplyAll"), raw: /```|changes\s*\[/.test(a.innerText), btn: document.querySelector("#npAsk").textContent,
        inView: box.left >= 0 && box.right <= innerWidth + 1 && box.top >= 0 && box.bottom <= innerHeight + 1, xClear: x.top >= rail.bottom - 1 || x.left > rail.right || x.right < rail.left }; });
    const content = (S.asked && S.asked.messages && S.asked.messages[0].content) || "";
    t.eq(S.asked && S.asked.feature, "update", "the request is labelled"); t.ok(content.includes(T.id) && content.includes("Flushed the hydrant"), "the request does not carry the record and the update text"); t.ok(content.includes("How I read it"), "the request does not ask for the reasoning headings");
    t.ok(r.heads.includes("How I read it") && r.heads.includes("Not done here"), "the reasoning headings are missing: " + r.heads.join(", ")); t.eq(r.cards, 2, "change cards shown"); t.ok(r.why >= 2, "a change card has no reason"); t.ok(r.all, "no Apply all button"); t.ok(!r.raw, "raw code blocks show in the answer");
    t.ok(/again/i.test(r.btn), `the button should read Ask Claude again, it reads "${r.btn}"`); t.ok(r.inView, "the window runs off the screen"); t.ok(r.xClear, "the close button sits under the top bar");
    await t.check("Add update with Claude's answer"); await t.shot("answer");
    await p.click('#npAi .aic [data-aic-act="apply"]'); await p.waitForTimeout(700); const one = p.sent("rpc:eos_edit").length;
    await p.click("#npApplyAll"); await p.waitForTimeout(600); await p.settle({ quiet: 400 });
    const ed = p.sent("rpc:eos_edit"), cr = p.sent("rpc:eos_create");
    t.ok(one >= 1, "Apply sent no edit"); t.eq(ed.length, 2, "edits sent after Apply all");
    if (ed.length === 2) { t.eq(ed[0].p_table, "tasks", "first edit is to"); t.eq(ed[0].p_patch.status, "Completed", "task status"); t.ok(/Via Ask AI/.test(ed[0].p_note || ""), "the edit is not marked as made through Ask AI"); t.eq(ed[1].p_table, "work_orders", "second edit is to"); }
    t.eq(cr.length, 1, "notes created"); if (cr.length) t.eq(cr[0].p_values.task_id, T.id, "the note is on the task");
    t.eq(await p.evaluate(() => document.querySelectorAll("#npAi .aic-done").length), 2, "cards marked as applied"); t.ok(await p.evaluate(() => !!document.querySelector("#npWrap")), "the window closed by itself after applying");
    await p.evaluate(() => document.querySelector("#npAi").scrollIntoView({ block: "end" })); await t.shot("applied");
    await p.click("#npX"); await p.waitForTimeout(200); t.eq(await p.evaluate(() => sessionStorage.getItem("eos_np_draft")), null, "the draft kept after its changes were applied");
    await p.click("#detail .btn-update"); await p.waitForTimeout(300);
    t.ok(await p.evaluate(() => document.querySelector("#npAi").hidden && document.querySelector("#npTxt").value === ""), "reopening shows the last answer or the old text");
    await p.fill("#npTxt", "Second update, sent the usual way."); await p.click("#npGo"); await p.waitForTimeout(400);
    const sb = p.sent("rpc:eos_notepad_submit"); t.eq(sb.length, 1, "Send to EOS submissions"); } };
