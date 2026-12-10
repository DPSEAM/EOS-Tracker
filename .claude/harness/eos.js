// EOS test harness: opens the real index.html signed in as a made-up person, with every database call answered from
// stand-in data you pass in (nothing reaches the live database, and nothing real is stored in this folder).
//
//   const eos = require("/home/user/EOS-Tracker/.claude/harness/eos.js");   // or a relative path from your script
//   const { page, close } = await eos.start({ size: "desktop", theme: "light",
//       fixtures: { "v_budget_lines": rows, "rpc:eos_budget_load": { loaded: 1 } }, grants: ["see.budget"] });
//   await page.to("budget");                 // go to a page by its route name, and wait until the screen has settled
//   await page.settle();                     // the same wait, after a click that redraws the screen
//   await page.shot("/path/overview.png");   // screenshot (full page: page.shot(path, true))
//   await page.snap()                        // what the screen says, the way a screen reader reads it (YAML)
//   await page.find("Add a type")            // the same tree, filtered to matching lines and their parents
//   await page.check()                       // what is wrong with the screen right now: a list of plain sentences ([] = nothing)
//   page.errors                              // uncaught page errors so far;  page.console = console errors;  page.failed = files that did not load
//   page.asked                               // every endpoint the app asked for;  page.unanswered = the ones with no stand-in data
//   page.calls / page.sent("rpc:eos_edit")   // every function call and write the app made, with what it sent
//   await close();
//
// To look at a screen without writing a script:
//   node .claude/harness/eos.js assets                          what the screen says
//   node .claude/harness/eos.js assets --find Export            just the matching parts
//   node .claude/harness/eos.js assets --eval "D.assets.length" run an expression in the page
//   node .claude/harness/eos.js assets --shot out.png --dark --size phone      (or --w 390 --h 844)
//   node .claude/harness/eos.js assets --check --data           check the screen, filled with the standard made-up data
//   node .claude/harness/eos.js system/gisdata --fx ./gdfx.js --grants settings.manage
//
// The kept tests live in tests/ and run with:  node .claude/harness/run.js      (see run.js)
//
// Options for start():
//   size        "desktop" 1440x900 · "ipadL" 1180x820 · "ipadP" 820x1180 · "phone" 390x844   (or width, height)
//   theme       "light" | "dark"
//   fixtures    keys are view names ("v_tasks") or "rpc:<function>"; a value is the JSON to answer with, or a function
//               (url, request, body) => JSON. Anything not listed answers [] (views) or {} (rpc) and is listed in page.unanswered.
//   functions   edge functions: { "eos-chat": json | (body, request) => json | { status, json } }. Unlisted ones answer 404.
//   grants, me  what the test person may do, and anything to change about them (me: { home_layout: null } = standard Home)
//   now         "2026-12-10T10:00:00" fixes the clock, so dates on screen are the same on every run
//   page        route to open first (default "home");  wait: a fixed wait in ms instead of waiting for the screen to settle
//   network     true lets map tiles and other outside services through (off by default)
//   browser     a browser already launched (run.js shares one across tests)
// EOS_INDEX=/path/to/other.html in the environment serves that file as the app instead of index.html (to try a copy without touching the real one).
// Put real rows you pulled for a test in your scratchpad, never in the repo: this repository is public.
const { chromium } = require("playwright"); const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "../..");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon" };
const SIZES = { desktop: [1440, 900], ipadL: [1180, 820], ipadP: [820, 1180], phone: [390, 844] };
const ALL_GRANTS = ["see.budget","see.people","see.meetings","see.documents","see.pavement","see.dashboards","see.system","see.review","events.edit","events.create","tasks.edit","tasks.create","work_orders.edit","work_orders.create","projects.edit","projects.create","documents.edit","documents.upload","notes.add","meetings.edit","directory.manage","roles.manage","kb.edit","dashboards.edit","assets.edit","forms.submit","commitments.edit","invoices.approve","templates.use"];
const ME = { id: "00000000-0000-4000-8000-000000000001", full_name: "Test Person", first_name: "Test", email_address: "tester@example.gov", title: "Tester", department: "Test Division", person_type: "employee", tier_level: 6, tier: "executive", own_level: 6, login_enabled: true, role_id: null, role_title: "Tester", photo_path: null, background_path: null, home_layout: {}, profile_id: "p1", profile_name: "Executive", profile_source: "person", extra_grants: [], preview_set_id: null, preview_name: null, can_preview: true, profiles: [], map_state: null };
const SETTINGS = [{ key: "session_policy", value: { warn_seconds: 60, idle_minutes_admin: 120, idle_minutes_standard: 480 } }, { key: "layouts", value: {} },
  { key: "tiers", value: [{ key: "staff", label: "Staff" }, { key: "management", label: "Management" }, { key: "executive", label: "Executive" }, { key: "partner", label: "Partner" }] }];
const OUTSIDE = /arcgis|openstreetmap|tile\.|api\.weather\.gov|open-meteo|nws\.noaa|mbta|marinetraffic|ndbc/i;
let SRV = null;   // one file server for the whole process
function serve() { if (SRV) return SRV; return SRV = new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split("?")[0]); if (p === "/") p = "/index.html";
    const f = p === "/index.html" && process.env.EOS_INDEX ? path.resolve(process.env.EOS_INDEX) : path.join(ROOT, p); if ((!f.startsWith(ROOT) && !process.env.EOS_INDEX) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream", "cache-control": "no-store" }); fs.createReadStream(f).pipe(r); });
  s.listen(0, "127.0.0.1", () => { s.unref(); res(s); }); }); }
const parse = t => { try { return JSON.parse(t || "{}"); } catch { return t; } };
async function start(o = {}) {
  const srv = await serve(), base = "http://127.0.0.1:" + srv.address().port;
  const browser = o.browser || await chromium.launch();
  const [sw, sh] = SIZES[o.size] || [];
  const ctx = await browser.newContext({ viewport: { width: o.width || sw || 1400, height: o.height || sh || 900 }, colorScheme: o.theme === "dark" ? "dark" : "light", deviceScaleFactor: o.scale || 1 });
  if (o.now) await ctx.clock.setFixedTime(new Date(o.now));
  const me = { ...ME, grants: o.grants || ALL_GRANTS, ...(o.me || {}) };
  const fx = { v_me: [me], v_features: [{ features: {} }], v_settings: SETTINGS, ...(o.fixtures || {}) }, fns = o.functions || {};
  await ctx.addInitScript(theme => { localStorage.setItem("eos_auth", JSON.stringify({ access_token: "x.eyJhYWwiOiJhYWwxIn0.x", refresh_token: "r", expires_at: Date.now() + 864e5, user: { id: "u1", email: "tester@example.gov" } }));
    localStorage.setItem("eos_active", String(Date.now())); localStorage.setItem("eos_whatsnew_seen", "v99999"); localStorage.setItem("eos_theme", theme); }, o.theme === "dark" ? "dark" : "light");
  const asked = new Set(), unanswered = new Set(), calls = [];
  await ctx.route(/supabase\.co\//, async route => { const q = route.request(), u = new URL(q.url()), p = u.pathname;
    if (p.startsWith("/auth/v1/")) return route.fulfill({ json: { id: "u1", email: "tester@example.gov", factors: [] } });
    if (p.startsWith("/functions/v1/")) { const fn = p.slice(14).split("/")[0], name = "fn:" + fn, body = parse(q.postData()); asked.add(name); calls.push({ name, method: q.method(), body, url: u.href });
      let a = fns[fn]; if (a === undefined) { unanswered.add(name); return route.fulfill({ status: 404, body: "" }); }
      if (typeof a === "function") a = await a(body, q);
      const st = a && a.status && ("json" in a || "body" in a) ? a : { status: 200, json: a };
      return route.fulfill({ status: st.status, contentType: "application/json", body: "body" in st ? String(st.body) : JSON.stringify(st.json) }); }
    if (p.startsWith("/storage/")) return route.fulfill({ status: 404, body: "" });
    const name = p.replace(/^\/rest\/v1\//, "").replace(/^rpc\//, "rpc:"); asked.add(name);
    const sent = q.method() === "GET" ? undefined : parse(q.postData());
    if (q.method() !== "GET") calls.push({ name, method: q.method(), body: sent, url: u.href });
    let body = fx[name]; if (typeof body === "function") body = await body(u, q, sent);
    if (body === undefined) { unanswered.add(name); body = name.startsWith("rpc:") ? {} : []; }
    const n = Array.isArray(body) ? body.length : 1;
    return route.fulfill({ status: 200, contentType: "application/json", headers: { "content-range": `0-${Math.max(0, n - 1)}/${n}` }, body: JSON.stringify(body) }); });
  if (!o.network) await ctx.route(OUTSIDE, r => r.abort());   // outside services: off unless asked for
  const page = await ctx.newPage(); const pending = new Set();
  Object.assign(page, { errors: [], console: [], failed: [], asked, unanswered, calls });
  page.sent = name => calls.filter(c => c.name === name).map(c => c.body);
  page.on("pageerror", e => page.errors.push(e.message));
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::ERR/i.test(m.text())) page.console.push(m.text().split("\n")[0].slice(0, 300)); });
  page.on("request", r => pending.add(r)); page.on("requestfinished", r => pending.delete(r));
  page.on("requestfailed", r => { pending.delete(r); if (r.url().startsWith(base)) page.failed.push(r.url().slice(base.length) + " (" + ((r.failure() || {}).errorText || "failed") + ")"); });
  page.on("response", r => { if (r.url().startsWith(base) && r.status() >= 400) page.failed.push(r.url().slice(base.length) + " (" + r.status() + ")"); });
  /* Wait until the screen has stopped changing: nothing in flight and no change to the page for `quiet` ms (at most `max`). */
  page.settle = async (s = {}) => { const quiet = s.quiet || 500, max = s.max || 8000, t0 = Date.now();
    while (Date.now() - t0 < max) {
      if (pending.size) { await page.waitForTimeout(60); continue; }
      const still = await page.evaluate(q => new Promise(res => { let t; const mo = new MutationObserver(() => { clearTimeout(t); mo.disconnect(); res(false); });
        mo.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true }); t = setTimeout(() => { mo.disconnect(); res(true); }, q); }), quiet).catch(() => false);
      if (still && !pending.size) return true; await page.waitForTimeout(40); }
    return false; };
  await page.goto(base + "/index.html#/" + (o.page || "home"));
  if (o.wait) await page.waitForTimeout(o.wait);
  else { await page.waitForFunction(() => { try { return !!ME && !!document.querySelector("#content") && document.querySelector("#content").childElementCount > 0; } catch { return false; } }, null, { timeout: 15000 }).catch(() => {}); await page.settle(); }
  page.to = async (pg, ms) => { await page.evaluate(x => { location.hash = "#/" + x; }, pg); if (typeof ms === "number") await page.waitForTimeout(ms); else { await page.waitForTimeout(120); await page.settle(ms); } };   // ms: a fixed wait, or { quiet, max } for settle
  page.shot = (file, full) => page.screenshot({ path: file, fullPage: !!full });
  /* What the screen says, as a screen reader reads it: roles, names and state, not markup.
     Reads a screen far more cheaply than a screenshot, and says what is actually announced. */
  page.snap = (target) => page.locator(target || "body").ariaSnapshot();
  /* The same tree filtered to what matches, each line kept with the lines it sits under, so the
     path to a control is visible. `q` is text (any case) or /a regex/. */
  page.find = async (q, target) => {
    const re = q instanceof RegExp ? q : new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const lines = (await page.snap(target)).split("\n");
    const keep = new Set(), indent = l => l.search(/\S/);
    lines.forEach((l, i) => { if (!re.test(l)) return; keep.add(i);
      let d = indent(l); for (let j = i - 1; j >= 0 && d > 0; j--) if (indent(lines[j]) < d) { keep.add(j); d = indent(lines[j]); } });
    return [...keep].sort((a, b) => a - b).map(i => lines[i]).join("\n");
  };
  page.theme = async t => { await page.evaluate(t => { localStorage.setItem("eos_theme", t); document.documentElement.dataset.theme = t; if (typeof render === "function") render(); }, t); await page.waitForTimeout(400); };
  /* What is wrong with the screen as it stands. Returns plain sentences; an empty list means nothing was found.
       · the page is wider than the window (it scrolls sideways)
       · a button, link or field is cut off by the edge of the window
       · an uncaught error, a console error, or a file that did not load (each reported once: the lists are emptied)
     It cannot judge how a screen looks; a screenshot and a person are still needed for that. */
  page.check = async (c = {}) => { const out = [];
    const lay = await page.evaluate(() => { const W = innerWidth, de = document.documentElement, bad = [];
      const name = e => (e.id ? "#" + e.id : e.tagName.toLowerCase() + (typeof e.className === "string" && e.className.trim() ? "." + e.className.trim().split(/\s+/).slice(0, 2).join(".") : "")) + ((e.innerText || e.getAttribute("aria-label") || e.title || "").trim() ? ` "${(e.innerText || e.getAttribute("aria-label") || e.title).trim().replace(/\s+/g, " ").slice(0, 30)}"` : "");
      const clipped = e => { for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const s = getComputedStyle(a);   // inside something that scrolls or clips sideways, and that thing is itself on screen
          if (s.overflowX !== "visible") { const r = a.getBoundingClientRect(); if (r.right <= W + 1 && r.left >= -1) return true; } if (s.position === "fixed") break; } return false; };
      for (const e of document.querySelectorAll("button,a[href],input,select,textarea,[role=button],[role=tab],[role=link]")) { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
        const s = getComputedStyle(e); if (s.visibility === "hidden" || +s.opacity === 0) continue;
        if (!((r.left < W - 1 && r.right > W + 2) || (r.left < -2 && r.right > 1))) continue;   // only what straddles an edge: things parked wholly off screen are drawers
        if (clipped(e)) continue; bad.push(`${name(e)} at ${Math.round(r.left)}–${Math.round(r.right)}`); if (bad.length > 5) break; }
      return { wide: de.scrollWidth > W + 1 ? de.scrollWidth : 0, W, bad }; }).catch(e => ({ fail: e.message.split("\n")[0] }));
    if (lay.fail) out.push("the page could not be checked: " + lay.fail);
    else { if (lay.wide && !c.wide) out.push(`the page is ${lay.wide}px wide in a ${lay.W}px window (it scrolls sideways)`);
      if (lay.bad.length && !c.cut) out.push("cut off by the edge of the window: " + lay.bad.join("; ")); }
    for (const [k, label] of [["errors", "error"], ["console", "console error"], ["failed", "did not load"]]) { [...new Set(page[k])].slice(0, 6).forEach(m => out.push(label + ": " + m)); page[k].length = 0; }
    return out; };
  return { page, browser, base, close: async () => { await ctx.close().catch(() => {}); if (!o.browser) await browser.close(); } };
}
module.exports = { start, ALL_GRANTS, SIZES, ROOT };
/* Run it directly to look at a screen. See the header for the flags. */
if (require.main === module) (async () => {
  const a = process.argv.slice(2), flag = (n, d) => { const i = a.indexOf("--" + n); return i < 0 ? d : (a[i + 1] || true); };
  const pg = (a[0] && !a[0].startsWith("--")) ? a[0] : "home";
  const fxFile = flag("fx"), grants = flag("grants"), size = flag("size");
  const o = { page: pg, theme: a.includes("--dark") ? "dark" : "light", width: +flag("w", 0) || undefined, height: +flag("h", 0) || undefined, size: size === true ? undefined : size,
    wait: +flag("wait", 0) || undefined, network: a.includes("--network") };
  if (a.includes("--data")) { const d = require("./data/base.js"); Object.assign(o, { fixtures: d.fixtures(), functions: d.functions, now: d.NOW, me: { home_layout: null } }); }
  if (fxFile) { const m = require(path.resolve(fxFile)); o.fixtures = { ...(o.fixtures || {}), ...(m.fx || m.fixtures || m) }; }
  if (grants || a.includes("--data")) o.grants = [...ALL_GRANTS, "settings.manage", ...(typeof grants === "string" ? grants.split(",") : [])];
  const { page, close } = await start(o);
  const shot = flag("shot"), find = flag("find"), ev = flag("eval"), check = a.includes("--check");
  try {
    if (ev) console.log(JSON.stringify(await page.evaluate(`(()=>(${ev}))()`), null, 1));
    else if (find) console.log(await page.find(find));
    else if (!shot && !check) console.log(await page.snap());
    if (shot) { await page.shot(shot, a.includes("--full")); console.log("saved", shot); }
    if (check) { const p = await page.check(); console.log(p.length ? "found:\n  " + p.join("\n  ") : "check: nothing found"); if (page.unanswered.size) console.log("no stand-in data for: " + [...page.unanswered].sort().join(", ")); }
  } catch (e) { console.log("failed:", e.message.split("\n")[0]); }
  if (page.errors.length) console.log("\npage errors:", JSON.stringify(page.errors.slice(0, 5), null, 1));
  await close(); process.exit(0);
})();
