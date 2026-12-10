// The harness checking itself: each automatic check must catch a fault planted on purpose.
// If this fails, a pass from the other tests means less than it says.
const D = require("../data/base.js");
module.exports = { about: "The harness itself: planted faults (sideways scroll, a cut-off button, an error, a console error, a missing file, missing data) are each caught.", sizes: ["desktop", "phone"], themes: ["light"], check: false,
  start: () => ({ fixtures: D.fixtures(), functions: D.functions, now: D.NOW }),
  run: async t => { const p = t.page, found = async re => (await p.check()).some(m => re.test(m));
    t.eq(await p.check(), [], "a clean Home screen reports");
    await p.evaluate(() => { const d = document.createElement("div"); d.id = "plantWide"; d.style.cssText = "width:3000px;height:4px"; document.querySelector("#content").appendChild(d); });
    t.ok(await found(/scrolls sideways/), "a 3000px wide block was not reported as sideways scroll"); await p.evaluate(() => document.getElementById("plantWide").remove());
    await p.evaluate(() => { const b = document.createElement("button"); b.id = "plantCut"; b.textContent = "Planted"; b.style.cssText = `position:fixed;top:200px;left:${innerWidth - 20}px;width:90px;height:30px;z-index:99999`; document.body.appendChild(b); });
    t.ok(await found(/cut off.*plantCut/), "a button hanging off the right edge was not reported"); await p.evaluate(() => document.getElementById("plantCut").remove());
    await p.evaluate(() => { setTimeout(() => { throw new Error("planted error"); }, 0); }); await p.waitForTimeout(100); t.ok(await found(/error: (Error: )?planted error/), "an uncaught error was not reported");   // with the clock fixed, an error in a timer arrives as a console error
    await p.evaluate(() => console.error("planted console error")); await p.waitForTimeout(50); t.ok(await found(/^console error: planted console error/), "a console error was not reported");
    await p.evaluate(() => fetch("/assets/planted-missing.png").catch(() => {})); await p.waitForTimeout(200); t.ok(await found(/did not load: \/assets\/planted-missing\.png/), "a missing file was not reported");
    t.eq(await p.check(), [], "after the planted faults are gone, the screen reports");
    await p.evaluate(() => rest("v_planted_view?select=*").catch(() => {})); await p.waitForTimeout(100); t.ok(p.unanswered.has("v_planted_view"), "a call with no stand-in data was not listed");
    await p.evaluate(() => rpc("planted_fn", { a: 1 }).catch(() => {})); await p.waitForTimeout(100); t.eq(p.sent("rpc:planted_fn"), [{ a: 1 }], "what a function call sent");
    t.eq(await p.evaluate(() => new Date().toISOString()), "2026-12-10T15:00:00.000Z", "the fixed clock reads"); } };
