// Database check: does everything the app and the made-up data name really exist in the database?
// The harness answers every database call itself, so a view, column or function that does not exist would still "work" in a test.
// This closes that gap without storing anything about the database in this (public) repository:
//
//   node .claude/harness/schema.js > check.sql       writes one read-only SQL statement
//   run it against the EOS database (in a Claude session: the Supabase tool's execute_sql)
//   every row it returns is something named here that the database does not have; no rows = all found
//
// What it collects:
//   · from index.html: each view or table read with rest("name?…"), with the columns named in a literal select=, filter or order;
//     each function called with rpc("name", { … }) and the argument names written in the call
//   · from data/base.js: every column of every made-up row, per view (a made-up column the database lacks is a false pass)
// It cannot see names that are built at run time, and it does not check permissions or what a function does.
const fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.resolve(__dirname, "../../index.html"), "utf8");
const rel = {}, fn = {}, add = (o, k, v) => { (o[k] = o[k] || new Set()); (v || []).forEach(x => o[k].add(x)); };
const ID = /^[a-z_][a-z_0-9]*$/, OPS = /^(eq|neq|gt|gte|lt|lte|like|ilike|is|in|cs|cd|ov|fts|plfts|not)\./;
/* rest("view?select=a,b&col=eq.x&order=c.desc")  — only the literal parts are read */
for (const m of src.matchAll(/(?:\brest\(\s*|\/rest\/v1\/)[`"]?([a-z_][a-z_0-9]*)(\?[^`"]*)?/g)) { const name = m[1]; if (name === "rpc" || !/^(v_|[a-z]+_[a-z])/.test(name)) continue; add(rel, name);
  for (const part of (m[2] || "").slice(1).split("&")) { const i = part.indexOf("="); if (i < 0) continue; const k = part.slice(0, i), v = part.slice(i + 1);
    if (k === "select") { if (!/[$(:>]/.test(v)) add(rel, name, v.split(",").filter(c => ID.test(c))); }
    else if (k === "order") { if (!v.includes("$")) add(rel, name, v.split(",").map(c => c.split(".")[0]).filter(c => ID.test(c))); }
    else if (ID.test(k) && !["limit", "offset", "and", "or", "on_conflict", "columns"].includes(k) && (OPS.test(v) || v.startsWith("${"))) add(rel, name, [k]); } }
/* rpc("fn", { p_a: 1, p_b })  — the top-level keys of an object written in the call */
for (const m of src.matchAll(/\brpc\(\s*"([a-z_][a-z_0-9]*)"\s*(,\s*\{)?/g)) { add(fn, m[1]); if (!m[2]) continue;
  let i = m.index + m[0].length, depth = 1, key = "", expect = true; const keys = [];
  for (; i < src.length && depth > 0; i++) { const c = src[i];
    if (c === '"' || c === "'" || c === "`") { const q = c; for (i++; i < src.length && src[i] !== q; i++) if (src[i] === "\\") i++; expect = false; continue; }
    if ("{[(".includes(c)) { depth++; continue; } if ("}])".includes(c)) { if (depth === 1 && expect && ID.test(key.trim())) keys.push(key.trim()); depth--; continue; }
    if (depth !== 1) continue;
    if (c === ",") { if (expect && ID.test(key.trim())) keys.push(key.trim()); key = ""; expect = true; }
    else if (c === ":" && expect) { if (ID.test(key.trim())) keys.push(key.trim()); expect = false; }
    else if (expect) key += c; }
  add(fn, m[1], keys.filter(k => !k.startsWith("..."))); }
/* the made-up data: every key of every row, per view */
const data = {}; try { const fx = require("./data/base.js").fixtures();
  for (const [name, v] of Object.entries(fx)) { if (name.startsWith("rpc:")) continue; let rows = v;
    if (typeof v === "function") { try { rows = v(new URL("http://x/rest/v1/" + name), { postData: () => "{}" }, {}); } catch { rows = null; } }
    if (Array.isArray(rows) && rows.length && typeof rows[0] === "object") rows.forEach(r => add(data, name, Object.keys(r))); } } catch (e) { console.error("made-up data not read: " + e.message); }
const q = s => "'" + String(s).replace(/'/g, "''") + "'", list = o => Object.entries(o).map(([k, s]) => `(${q(k)},${q([...s].sort().join(","))})`).join(",\n");
const names = new Set([...Object.keys(rel), ...Object.keys(data)]);
console.log(`with app_rel(name, cols) as (values\n${list(rel)}),
data_rel(name, cols) as (values\n${list(data) || "('',''))"}),
app_fn(name, args) as (values\n${list(fn)}),
rels as (select name from app_rel union select name from data_rel where name <> ''),
has_rel as (select r.name from rels r join information_schema.tables t on t.table_schema = 'public' and t.table_name = r.name),
has_fn as (select distinct f.name from app_fn f join pg_proc p on p.proname = f.name join pg_namespace n on n.oid = p.pronamespace and n.nspname = 'public')
select 'no view or table: ' || name as missing from rels where name not in (select name from has_rel)
union all select 'index.html names a column the database lacks: ' || a.name || '.' || c from app_rel a, unnest(string_to_array(a.cols, ',')) c
  where c <> '' and a.name in (select name from has_rel) and not exists (select 1 from information_schema.columns k where k.table_schema = 'public' and k.table_name = a.name and k.column_name = c)
union all select 'the made-up data has a column the database lacks: ' || a.name || '.' || c from data_rel a, unnest(string_to_array(a.cols, ',')) c
  where c <> '' and a.name in (select name from has_rel) and not exists (select 1 from information_schema.columns k where k.table_schema = 'public' and k.table_name = a.name and k.column_name = c)
union all select 'no function: ' || name from app_fn where name not in (select name from has_fn)
union all select 'function has no such argument: ' || a.name || '(' || g || ')' from app_fn a, unnest(string_to_array(a.args, ',')) g
  where g <> '' and a.name in (select name from has_fn) and not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace and n.nspname = 'public', unnest(p.proargnames) pa where p.proname = a.name and pa = g)
order by 1;`);
console.error(`${names.size} views or tables, ${Object.keys(fn).length} functions, ${Object.values(data).reduce((n, s) => n + s.size, 0)} made-up columns`);
