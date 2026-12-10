// Runs the kept tests in tests/ against the real index.html, at every size and in both themes.
//
//   node .claude/harness/run.js                      every test · desktop, iPad landscape, iPad portrait, phone · light and dark
//   node .claude/harness/run.js header budget        only the tests whose file name contains one of these words
//   node .claude/harness/run.js --quick              a fast pass: desktop light and phone dark only
//   node .claude/harness/run.js --size phone --theme dark
//   node .claude/harness/run.js --shots /path/dir    keep the screenshots the tests take (a failing case always keeps one)
//   node .claude/harness/run.js --strict             also fail when a screen asks for data the test did not supply
//   node .claude/harness/run.js --list               what each test covers
//   --jobs 4   how many run at once
//
// It prints one line per case and ends with the count. The exit code is 1 if anything failed.
// A pass means the things these tests look at did not break. It does not exercise the live database, Safari, or how a screen looks.
//
// A test is a file in tests/ that exports:
//   about    one sentence: what it covers
//   start    (c) => options for eos.start (fixtures, functions, page, grants, me, now). Called once per case, so nothing is shared.
//            Anything else it returns under `state` is handed to run as t.state.
//   run      async (t) => { ... }   t.page is the harness page; t.size "desktop" | "ipadL" | "ipadP" | "phone"; t.theme; t.wide (wider than a phone)
//            t.ok(condition, "what should be true")      records a failure when the condition is false
//            t.eq(actual, expected, "what")              the same, comparing the two as JSON
//            await t.check("where")                      the automatic checks, now (they also run once at the end)
//            await t.shot("name")                        a screenshot, kept when --shots is given
//   sizes, themes   optional: limit the cases, e.g. sizes: ["desktop"]
//   check    optional: false to skip the automatic checks at the end, or { wide: true } to allow sideways scroll
const fs = require("fs"), path = require("path"), os = require("os"), { execFileSync } = require("child_process");
const { chromium } = require("playwright"); const eos = require("./eos.js");
const a = process.argv.slice(2), flag = (n, d) => { const i = a.indexOf("--" + n); return i < 0 ? d : a[i + 1]; }, has = n => a.includes("--" + n);
const VAL = ["size", "theme", "shots", "jobs"], words = a.filter((x, i) => !x.startsWith("--") && !(i && VAL.includes(a[i - 1].slice(2))));
const DIR = path.join(__dirname, "tests");
const files = fs.readdirSync(DIR).filter(f => f.endsWith(".js")).sort().filter(f => !words.length || words.some(w => f.includes(w)));
const tests = files.map(f => ({ name: f.replace(/\.js$/, ""), ...require(path.join(DIR, f)) }));
if (has("list")) { tests.forEach(t => console.log(t.name.padEnd(18) + (t.about || ""))); process.exit(0); }
if (!tests.length) { console.log("No test matches: " + words.join(" ")); process.exit(1); }
const pick = (v, all) => v ? String(v).split(",").filter(x => all.includes(x)) : all;
const SIZES = pick(flag("size"), Object.keys(eos.SIZES)), THEMES = pick(flag("theme"), ["light", "dark"]);
const QUICK = has("quick") ? [["desktop", "light"], ["phone", "dark"]] : null;
const shots = flag("shots"), keep = shots ? path.resolve(shots) : path.join(os.tmpdir(), "eos-run"); fs.mkdirSync(keep, { recursive: true });
const cases = []; for (const t of tests) for (const size of (t.sizes || Object.keys(eos.SIZES))) for (const theme of (t.themes || ["light", "dark"])) {
  if (QUICK ? !QUICK.some(q => q[0] === size && q[1] === theme) : !(SIZES.includes(size) && THEMES.includes(theme))) continue;
  cases.push({ t, size, theme }); }
async function one(browser, c) { const { t, size, theme } = c, fails = [], t0 = Date.now(); let h, missing = [];
  const fail = m => { if (fails.length < 12) fails.push(m); };
  try { const o = (t.start ? await t.start({ size, theme }) : {}) || {}, { state, ...opts } = o;
    h = await eos.start({ ...opts, size, theme, browser }); const page = h.page, tag = `${t.name}-${size}-${theme}`;
    const T = { page, size, theme, state, wide: eos.SIZES[size][0] > 700, base: h.base,
      ok: (cond, msg) => { if (!cond) fail(msg); return !!cond; },
      eq: (x, y, msg) => { const A = JSON.stringify(x), B = JSON.stringify(y); if (A !== B) fail(`${msg}: got ${String(A).slice(0, 200)}, expected ${String(B).slice(0, 200)}`); return A === B; },
      check: async (where, opt) => { (await page.check({ ...(typeof t.check === "object" ? t.check : {}), ...(opt || {}) })).forEach(m => fail((where ? where + ": " : "") + m)); },
      shot: async (name, full) => { if (shots) await page.shot(path.join(keep, `${tag}-${name}.png`), full); } };
    await Promise.race([t.run(T), new Promise((_, rej) => setTimeout(() => rej(new Error("took longer than " + (t.timeout || 120) + " seconds")), (t.timeout || 120) * 1000))]);
    if (t.check !== false) await T.check("at the end");
    missing = [...page.unanswered].sort(); if (has("strict") && missing.length) fail("no stand-in data for: " + missing.join(", "));
    if (fails.length && !shots) { const f = path.join(keep, tag + "-failed.png"); await page.shot(f).then(() => fail("screenshot: " + f)).catch(() => {}); }
  } catch (e) { fail("stopped: " + String(e.message || e).split("\n")[0]); if (h) { const f = path.join(keep, `${t.name}-${size}-${theme}-failed.png`); await h.page.shot(f).then(() => fail("screenshot: " + f)).catch(() => {}); } }
  if (h) await h.close().catch(() => {});
  return { ...c, fails, missing, ms: Date.now() - t0 }; }
(async () => {
  try { execFileSync(process.execPath, [path.join(__dirname, "check.js")], { stdio: "pipe" }); } catch (e) { console.log("index.html does not parse:\n" + String(e.stdout || e.message)); process.exit(1); }
  const jobs = Math.max(1, +flag("jobs", 0) || Math.min(4, os.cpus().length)), browser = await chromium.launch(), t0 = Date.now(), out = []; let next = 0;
  await Promise.all(Array.from({ length: Math.min(jobs, cases.length) }, async () => { while (next < cases.length) { const c = cases[next++], r = await one(browser, c); out.push(r);
    console.log(`${r.fails.length ? "FAIL" : "ok  "} ${r.t.name} · ${r.size} ${r.theme} (${(r.ms / 1000).toFixed(1)}s)` + r.fails.map(m => "\n       - " + m).join("")); } }));
  await browser.close();
  const bad = out.filter(r => r.fails.length), gaps = {}; out.forEach(r => r.missing.forEach(m => (gaps[r.t.name] = gaps[r.t.name] || new Set()).add(m)));
  if (!has("strict") && Object.keys(gaps).length && has("gaps")) Object.entries(gaps).forEach(([n, s]) => console.log(`note: ${n} has no stand-in data for ${[...s].join(", ")}`));
  console.log(`\n${out.length - bad.length} passed, ${bad.length} failed · ${tests.length} test${tests.length === 1 ? "" : "s"}, ${out.length} cases · ${((Date.now() - t0) / 1000).toFixed(0)}s` + (bad.length ? "\nfailed: " + [...new Set(bad.map(r => `${r.t.name} (${r.size} ${r.theme})`))].join(", ") : ""));
  process.exit(bad.length ? 1 : 0);
})();
