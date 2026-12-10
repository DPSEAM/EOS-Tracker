// Administration › User Administration and Role Administration.
// Every size: the page is called User Administration, an open row is one band of colour with no bar inside its cells, the side
// panel has one Details card with every field, the tabs Sam asked for, no Collapse all, and its actions in the ⋯ menu.
// Desktop: a column heading drags along its own row and lands where it is dropped; the menu, Save and Attachments send what they
// should; Role Administration lists the roles with their security assignment, and the security profiles.
const eos = require("../eos.js"), D = require("../data/base.js");
const WHO = D.logins[1];   // Pat Field: a reset email on record, one extra permission, activity and two attachments
module.exports = { about: "User Administration: heading drag stays in the heading row, open row is one accent band, one-card Details, tabs, ⋯ menu; Role Administration: roles, security assignments and profiles.",
  start: () => ({ page: "system/access", now: D.NOW, grants: [...eos.ALL_GRANTS, "settings.manage", "roles.manage", "directory.manage"], me: { can_preview: true },
    functions: { ...D.functions, "eos-users": (b) => ({ ok: true, email: b.email, temp_password: "Made-Up-Pass-1" }) },
    fixtures: D.fixtures({ "rpc:perm_person_set": {}, "rpc:perm_role_set": {}, "rpc:eos_doc_link": { ok: true, linked: 1 }, "rpc:eos_set_access": {} }) }),
  run: async t => { const p = t.page; await p.settle();
    t.eq(await p.evaluate(() => document.querySelector("h1").textContent.trim()), "Administration › User Administration", "the page title");
    t.eq(await p.evaluate(() => document.querySelectorAll(".accts tbody tr.r").length), D.logins.length, "users listed");
    await t.check("user list");
    // open a user
    await p.evaluate(id => { UI.access.open = id; UI.access.ptab = "details"; return renderSystem(); }, WHO.person_id); await p.settle();
    const pan = await p.evaluate(() => { const d = document.querySelector("#detail"), row = document.querySelector(".accts tbody tr.open");
      return { tabs: [...d.querySelectorAll(".dp-tabs [data-dptab]")].map(b => b.textContent.trim()), coll: /collapse all/i.test(d.textContent), row: !!d.querySelector(".dp-acts"), more: !!d.querySelector("#dpMore"),
        cards: d.querySelectorAll('[data-dppane="details"] .dp-card').length, folds: d.querySelectorAll('[data-dppane="details"] .dp-s').length, fields: [...d.querySelectorAll('[data-dppane="details"] dt')].map(x => x.textContent),
        bars: row ? [...row.children].filter(td => getComputedStyle(td).boxShadow !== "none").length : -1, bg: row ? new Set([...row.children].map(td => getComputedStyle(td).backgroundColor)).size : 0 }; });
    t.eq(pan.tabs.join(", "), "Details, Activity, Logs, Time, Attachments", "the side panel's tabs");
    t.ok(!pan.coll, "Collapse all is still on the side panel"); t.ok(!pan.row && pan.more, "the actions should be in the ⋯ menu, not a row of buttons");
    t.ok(pan.cards === 1 && pan.folds === 0, `Details should be one card with no folding sections (cards ${pan.cards}, sections ${pan.folds})`);
    for (const f of ["Name", "Sign-in email", "Role", "Department", "Security profile", "Data tier", "Can sign in", "Last sign-in", "Reset email sent", "Edits (30 days)", "Extra permissions"]) t.ok(pan.fields.includes(f), "Details is missing the field " + f);
    t.eq(pan.bars, 0, "cells of the open row with a bar drawn inside them"); t.eq(pan.bg, 1, "the open row should be one colour from end to end");
    await t.check("user panel"); await t.shot("panel");
    await p.click("#dpMore"); await p.settle();
    const menu = await p.evaluate(() => [...document.querySelectorAll("#expMenu button span")].map(b => b.textContent));
    t.eq(menu.join(", "), "Open in Directory, Send reset email, New temporary password, Enter user mode", "the ⋯ menu");
    await t.check("user menu"); await t.shot("menu"); await p.evaluate(() => closeExportMenu());
    for (const k of ["activity", "logs", "time", "attachments"]) { await p.click(`#detail [data-dptab="${k}"]`); await p.settle({ quiet: 300 });
      const txt = await p.evaluate(k => document.querySelector(`#detail [data-dppane="${k}"]`).innerText, k);
      t.ok({ activity: /Flush hydrant/, logs: /Password-reset email sent/, time: /Last 30 days/, attachments: /Abutter notice/ }[k].test(txt), `the ${k} tab did not fill: ${txt.slice(0, 120)}`);
      await t.check("user panel › " + k); }
    await t.shot("attachments");
    if (t.size === "desktop" && t.theme === "light") {
      // New temporary password, from the menu
      await p.click("#dpMore"); await p.settle(); await p.evaluate(() => [...document.querySelectorAll("#expMenu button")].find(b => /temporary password/.test(b.textContent)).click()); await p.settle();
      const sentPw = p.sent("fn:eos-users")[0]; t.ok(sentPw && sentPw.action === "reset" && sentPw.email === WHO.auth_email, "New temporary password did not ask for a reset: " + JSON.stringify(sentPw));
      t.ok(await p.evaluate(() => /Made-Up-Pass-1/.test(document.querySelector("#detail").textContent)), "the temporary password is not shown on the panel");
      // Save: the profile, and the extra permissions ticked in the card
      await p.selectOption("#accProf", D.permSets[2].id); await p.click("#accSave"); await p.settle();
      const sv = p.sent("rpc:perm_person_set")[0]; t.ok(sv && sv.p_person === WHO.person_id && sv.p_set === D.permSets[2].id && (sv.p_extra || []).join() === "see.budget", "Save sent " + JSON.stringify(sv));
      // Attachments: find a document and attach it
      await p.evaluate(id => { UI.access.open = id; UI.access.ptab = "attachments"; return renderSystem(); }, WHO.person_id); await p.settle();
      await p.fill("#udQ", "paving"); await p.waitForTimeout(400); await p.settle(); await p.click("#udR [data-udl]:not([disabled])"); await p.settle();
      const lk = p.sent("rpc:eos_doc_link")[0]; t.ok(lk && lk.p_type === "person" && lk.p_id === WHO.person_id && lk.p_docs.length === 1, "attaching a document sent " + JSON.stringify(lk)); }
    if (t.size === "desktop" || t.size === "ipadL") {
      // a heading is dragged well below the heading row: the copy that moves stays in the row, and the column lands where it is dropped
      await p.evaluate(() => { UI.access.open = null; localStorage.removeItem("eos_cols_users"); return renderSystem(); }); await p.settle();
      const b = await p.evaluate(() => { const r = document.querySelector('.accts th[data-tcm="role_title"]').getBoundingClientRect(), q = document.querySelector('.accts th[data-tcm="tier"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, tx: q.left + q.width * .8, top: r.top }; });
      await p.mouse.move(b.x, b.y); await p.mouse.down(); await p.mouse.move(b.x + 20, b.y + 4, { steps: 3 }); await p.mouse.move(b.tx, b.y + 160, { steps: 8 });
      const g = await p.evaluate(() => { const g = document.querySelector(".tbl-ghost"); return g ? { top: g.getBoundingClientRect().top, mark: document.querySelectorAll(".tbl-over,.tbl-over-r").length } : null; });
      if (t.ok(g, "dragging a heading shows nothing moving")) { t.ok(Math.abs(g.top - b.top) < 1, `the dragged heading left its row (it is ${Math.round(g.top - b.top)}px lower)`); t.eq(g.mark, 1, "headings marked as the place it will land"); }
      await t.shot("heading-drag"); await p.mouse.up(); await p.settle();
      const a = await p.evaluate(() => ({ cols: [...document.querySelectorAll(".accts thead th[data-tcm]")].map(x => x.dataset.tcm).slice(0, 3), sort: UI.access.sort, ghost: !!document.querySelector(".tbl-ghost") }));
      t.eq(a.cols.join(), "profile_name,tier,role_title", "the columns after the drop"); t.eq(a.sort, "full_name", "letting go of a heading should not sort by it"); t.ok(!a.ghost, "the dragged copy was left on the page");
      await p.evaluate(() => { localStorage.removeItem("eos_cols_users"); }); }
    // Role Administration
    await p.to("system/roles"); await p.settle();
    t.eq(await p.evaluate(() => document.querySelector("h1").textContent.trim()), "Administration › Role Administration", "the page title");
    const ro = await p.evaluate(() => ({ rows: document.querySelectorAll(".ro-tbl tbody tr[data-id]").length, sel: document.querySelectorAll(".ro-tbl select.ro-set").length, th: [...document.querySelectorAll(".ro-tbl thead th")].map(x => x.textContent).join("|") }));
    t.eq(ro.rows, D.roles.length, "roles listed"); t.eq(ro.sel, D.roles.length, "roles with a security assignment to pick"); t.ok(/Role\|Security assignment\|People/.test(ro.th), "the roles table headings: " + ro.th);
    await t.check("role administration"); await t.shot("roles");
    if (t.size === "desktop" && t.theme === "light") { await p.selectOption(`.ro-set[data-id="${D.roles[1].id}"]`, D.permSets[2].id); await p.settle();
      const rs = p.sent("rpc:perm_role_set")[0]; t.ok(rs && rs.p_role === D.roles[1].id && rs.p_set === D.permSets[2].id, "changing a role's security assignment sent " + JSON.stringify(rs)); }
    await p.evaluate(() => { UI.roleAdm.tab = "profiles"; return renderSystem(); }); await p.settle();
    t.eq(await p.evaluate(() => document.querySelectorAll(".ps-tbl thead th.ps-h").length), D.permSets.length, "security profiles shown");
    await t.check("security profiles"); await t.shot("profiles"); } };
