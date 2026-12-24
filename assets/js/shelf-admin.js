/* Admin buttons for a catalogue record: choose its reading list, link related materials, move it to a shelf.
   Used by the Shelves page (a button on every card) and by the record page. Everything saves through ShelfData
   (/api/github, admin login needed). The page that calls init() supplies the records and what to redraw. */
(function () {
    "use strict";
    var SEP = " - ";
    var BLOCKS = ["Goosebumps", "SF Masterworks", "Regular Block", "Theory", "General Literature"];
    var STATUSES = ["To read", "Currently reading", "Done", "Did not finish (DNF)", "Reference"];
    var DIALOGS = "    <dialog id=\"sh-rl\" class=\"ed-dialog\" data-admin-only aria-labelledby=\"sh-rl-title\">\n        <div class=\"ed-dialog-head\">\n            <h2 id=\"sh-rl-title\">Reading list</h2>\n            <button type=\"button\" id=\"sh-rl-close\" class=\"btn-close\" aria-label=\"Close\"></button>\n        </div>\n        <p id=\"sh-rl-who\" class=\"ed-hint\"></p>\n        <div class=\"rg-te-grid\">\n            <div><label class=\"tl-label\" for=\"sh-rl-list\">Reading list</label><select id=\"sh-rl-list\" class=\"form-select form-select-sm\"></select></div>\n            <div><label class=\"tl-label\" for=\"sh-rl-block\">Block</label><select id=\"sh-rl-block\" class=\"form-select form-select-sm\"></select></div>\n            <div><label class=\"tl-label\" for=\"sh-rl-status\">Status</label><select id=\"sh-rl-status\" class=\"form-select form-select-sm\"></select></div>\n        </div>\n        <p id=\"sh-rl-msg\" class=\"ed-status\" role=\"status\" aria-live=\"polite\"></p>\n        <div class=\"rg-te-actions\">\n            <button type=\"button\" id=\"sh-rl-save\" class=\"btn btn-sm ed-primary\">Save</button>\n            <button type=\"button\" id=\"sh-rl-none\" class=\"btn btn-outline-secondary btn-sm\">Take off its list</button>\n            <a id=\"sh-rl-rec\" class=\"ed-link\" href=\"#\">Edit the full record</a>\n        </div>\n    </dialog>\n    <dialog id=\"sh-mv\" class=\"ed-dialog\" data-admin-only aria-labelledby=\"sh-mv-title\">\n        <div class=\"ed-dialog-head\">\n            <h2 id=\"sh-mv-title\">Move to shelf</h2>\n            <button type=\"button\" id=\"sh-mv-close\" class=\"btn-close\" aria-label=\"Close\"></button>\n        </div>\n        <p id=\"sh-mv-who\" class=\"ed-hint\"></p>\n        <div class=\"rg-te-grid\">\n            <div><label class=\"tl-label\" for=\"sh-mv-loc\">Shelf location</label><select id=\"sh-mv-loc\" class=\"form-select form-select-sm\"></select></div>\n            <div id=\"sh-mv-new-wrap\" hidden><label class=\"tl-label\" for=\"sh-mv-new\">New location</label><input id=\"sh-mv-new\" class=\"form-control form-control-sm\" type=\"text\" placeholder=\"Sikatuna - Bookshelf - Level 1\"></div>\n            <div><label class=\"tl-label\" for=\"sh-mv-date\">Date shelved</label><input id=\"sh-mv-date\" class=\"form-control form-control-sm\" type=\"text\" placeholder=\"M/D/YYYY\"></div>\n        </div>\n        <p class=\"ed-hint\">Write a new location from biggest to smallest, separated by \" - \". The record&rsquo;s reading list is not changed.</p>\n        <p id=\"sh-mv-msg\" class=\"ed-status\" role=\"status\" aria-live=\"polite\"></p>\n        <div class=\"rg-te-actions\">\n            <button type=\"button\" id=\"sh-mv-save\" class=\"btn btn-sm ed-primary\">Save</button>\n            <button type=\"button\" id=\"sh-mv-cancel\" class=\"btn btn-outline-secondary btn-sm\">Cancel</button>\n        </div>\n    </dialog>\n    <dialog id=\"sh-rel\" class=\"ed-dialog\" data-admin-only aria-labelledby=\"sh-rel-title\">\n        <div class=\"ed-dialog-head\">\n            <h2 id=\"sh-rel-title\">Related materials</h2>\n            <button type=\"button\" id=\"sh-rel-close\" class=\"btn-close\" aria-label=\"Close\"></button>\n        </div>\n        <p id=\"sh-rel-who\" class=\"ed-hint\"></p>\n        <p class=\"ed-hint\">Link other copies, editions, volumes or reading-list entries of this book. Links work both ways, and nothing is merged.</p>\n        <h3 class=\"sh-rel-h\">Linked now</h3>\n        <ul id=\"sh-rel-now\" class=\"sh-rel-list list-unstyled\"></ul>\n        <h3 class=\"sh-rel-h\">Add a related record</h3>\n        <input type=\"search\" id=\"sh-rel-q\" class=\"form-control form-control-sm\" placeholder=\"Search by title, author or object ID&hellip;\" autocomplete=\"off\">\n        <p id=\"sh-rel-sug\" class=\"ed-hint mb-1 mt-2\"></p>\n        <ul id=\"sh-rel-res\" class=\"sh-rel-list list-unstyled\"></ul>\n        <p id=\"sh-rel-msg\" class=\"ed-status\" role=\"status\" aria-live=\"polite\"></p>\n        <div class=\"rg-te-actions\">\n            <button type=\"button\" id=\"sh-rel-save\" class=\"btn btn-sm ed-primary\">Save</button>\n            <button type=\"button\" id=\"sh-rel-cancel\" class=\"btn btn-outline-secondary btn-sm\">Cancel</button>\n        </div>\n    </dialog>\n";

    function esc(s) { return String(s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
    function names(value) {
        return String(value || "").split(";").map(function(n) {
            n = n.replace(/\s*\([^)]*\)/, "").trim();
            var parts = n.split(",");
            if (parts.length != 2) { return n; }
            var given = parts[1].trim(), suffix = "";
            var m = given.match(/\s+(Jr\.?|Sr\.?|II|III|IV)$/);
            if (m) { suffix = " " + m[1]; given = given.slice(0, m.index); }
            return given + " " + parts[0].trim() + suffix;
        }).filter(function(n){ return n != ""; }).join(", ");
    }
    function cmpText(a, b) { return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }); }
    function onList(it) { return it.rlist && it.rlist.toLowerCase() != "unassigned"; }
    var started = false;

    /* O: { items, lists, decided, editUrl, refresh(), afterShelf(it) }
       each item: id, title, creator, img, shelf, shelved, rlist, rblock, status, related (text) */
    function init(O) {
        if (started) { return; } started = true;
        var items = O.items, LISTS = O.lists || [], DECIDED = O.decided || [], EDIT_URL = O.editUrl || "edit.html";
        function refresh() { if (O.refresh) { O.refresh(); } }
        var byId = {};
        items.forEach(function(it) {
            byId[it.id] = it;
            it.f = it.f || {}; it.shelved = it.shelved || ""; it.shelf = it.shelf || ""; it.rlist = it.rlist || ""; it.rblock = it.rblock || ""; it.creator = it.creator || "";
            it.relIds = String(it.related || "").split(";").map(function(t){ return t.trim(); }).filter(Boolean);
            it.path = it.shelf ? it.shelf.split(SEP).map(function(p){ return p.trim(); }) : [];
        });
        var holder = document.createElement("div"); holder.innerHTML = DIALOGS; while (holder.firstChild) { document.body.appendChild(holder.firstChild); }
        /* ---------- choose the reading list of a record ---------- */
        var rl = { id: "" };
        function $(id) { return document.getElementById(id); }
        function rlOpen(d) { if (d.showModal) { d.showModal(); } else { d.setAttribute("open", ""); } }
        function rlClose(d) { if (d.close) { d.close(); } else { d.removeAttribute("open"); } }
        function listMeta(name) { var m = null; LISTS.forEach(function(l){ if (l.name == name) { m = l; } }); return m; }
        function blocksFor(name, current) {
            var m = listMeta(name), b = (m ? String(m.blocks || "").split(";").map(function(x){ return x.trim(); }).filter(Boolean) : []).concat(BLOCKS);
            if (current) { b.push(current); }
            return b.filter(function(x, i, a){ return a.indexOf(x) == i; });
        }
        function fillBlocks(name, current) {
            $("sh-rl-block").innerHTML = '<option value="">No block</option>' + blocksFor(name, current).map(function(b){ return '<option' + (b == current ? " selected" : "") + '>' + esc(b) + '</option>'; }).join("");
        }
        function openRl(id) {
            var it = byId[id]; if (!it) { return; }
            rl.id = id;
            var cur = onList(it) ? it.rlist : "";
            var listNames = LISTS.map(function(l){ return l.name; }).filter(Boolean);
            if (cur && listNames.indexOf(cur) == -1) { listNames.push(cur); }
            $("sh-rl-list").innerHTML = '<option value="">Not on a reading list</option>' + listNames.map(function(n){ var m = listMeta(n); return '<option value="' + esc(n) + '"' + (n == cur ? " selected" : "") + '>' + esc(n) + (m && m.status ? " (" + esc(m.status) + ")" : "") + '</option>'; }).join("");
            fillBlocks(cur, it.rblock);
            $("sh-rl-status").innerHTML = STATUSES.map(function(s){ return '<option' + (s == (it.status || "To read") ? " selected" : "") + '>' + esc(s) + '</option>'; }).join("");
            $("sh-rl-who").textContent = it.title.replace(/\s*\[book-a-like\]/i, "").replace(/\.\s*$/, "") + (it.creator ? " \u00b7 " + names(it.creator) : "") + " \u00b7 " + (it.shelf || "Not shelved");
            $("sh-rl-rec").href = EDIT_URL + "#id=" + encodeURIComponent(id);
            $("sh-rl-msg").textContent = ""; $("sh-rl-none").hidden = !cur;
            syncRl(); rlOpen($("sh-rl"));
        }
        function syncRl() { var on = !!$("sh-rl-list").value; $("sh-rl-block").disabled = !on; $("sh-rl-status").disabled = !on; }
        function rlBusy(on, msg) { Array.prototype.forEach.call($("sh-rl").querySelectorAll("button"), function(b){ b.disabled = on; }); $("sh-rl-msg").textContent = msg || ""; if (!on) { syncRl(); } }
        function today() { var d = new Date(); return (d.getMonth() + 1) + "/" + d.getDate() + "/" + d.getFullYear(); }
        function saveRl(list, block, status) {
            var it = byId[rl.id], id = rl.id; rlBusy(true, "Saving\u2026");
            ShelfData.updateCatalogue((list ? "Put " : "Take ") + it.title.replace(/\.\s*$/, "") + (list ? " on " + list : " off its reading list"), function(objs) {
                var o = objs.filter(function(x){ return x.objectid == id; })[0];
                if (!o) { throw new Error("That record is no longer in the catalogue. Reload the page."); }
                o.reading_list = list || "Unassigned"; o.reading_category = list ? block : "";
                if (list) {
                    o.reading_status = status || o.reading_status || "To read";
                    if (status == "Done" && !o.date_read) { o.date_read = today(); }
                    if (status == "Currently reading" && !o.date_started) { o.date_started = today(); }
                }
            }).then(function() {
                it.rlist = list || "Unassigned"; it.rblock = list ? block : "";
                if (list) { it.status = status || it.status || "To read"; }
                it.f.status = [it.status || "No reading status"];
                rlClose($("sh-rl")); refresh();
            }).catch(function(e) { rlBusy(false, e && e.message ? e.message : "That didn't save."); }).then(function(){ rlBusy(false, $("sh-rl-msg").textContent); });
        }
        $("sh-rl-list").addEventListener("change", function() { fillBlocks($("sh-rl-list").value, ""); syncRl(); });
        $("sh-rl-save").addEventListener("click", function() { saveRl($("sh-rl-list").value, $("sh-rl-block").value, $("sh-rl-status").value); });
        $("sh-rl-none").addEventListener("click", function() { saveRl("", "", ""); });
        $("sh-rl-close").addEventListener("click", function() { rlClose($("sh-rl")); });

        /* ---------- admin: choose related materials of a record ---------- */
        var rel = { id: "", now: [], orig: [] };
        var sepPairs = {};
        DECIDED.forEach(function(d) { if (d.decision == "separate") { var g = String(d.group).split("+"); g.forEach(function(a) { g.forEach(function(b) { if (a != b) { sepPairs[a + "|" + b] = true; } }); }); } });
        function normT(t) { return String(t || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/\[.*?\]/g, "").split(":")[0].replace(/[^a-z0-9 ]/g, " ").replace(/\b(the|a|an)\b/g, " ").replace(/\s+/g, " ").trim(); }
        function where(it) { return it.shelf ? it.path.slice(-2).join(" \u203a ") : (onList(it) ? it.rlist + " (reading list)" : "Reading-list entry, no shelf"); }
        function shortTitle(it) { return it.title.replace(/\s*\[book-a-like\]/i, "").replace(/\.\s*$/, ""); }
        function relRow(it, act, label, extra) {
            return '<li class="sh-rel-row"><span class="sh-rel-cover">' + (it.img ? '<img src="' + esc(it.img) + '" alt="" loading="lazy">' : '') + '</span><span class="sh-rel-text"><strong>' + esc(shortTitle(it)) + '</strong><span>' + esc(names(it.creator)) + '</span><span class="sh-rel-where">' + esc(it.id) + ' &middot; ' + esc(where(it)) + (it.disposition ? ' &middot; ' + esc(it.disposition) : '') + '</span>' + (extra || '') + '</span><button type="button" class="btn btn-outline-secondary btn-sm" data-' + act + '="' + esc(it.id) + '">' + label + '</button></li>';
        }
        function drawRel() {
            var me = byId[rel.id];
            $("sh-rel-now").innerHTML = rel.now.length ? rel.now.map(function(id) { return byId[id] ? relRow(byId[id], "unlink", "Remove") : ''; }).join("") : '<li class="ed-hint">Nothing linked yet.</li>';
            var q = $("sh-rel-q").value.trim().toLowerCase(), list;
            if (q) {
                list = items.filter(function(x) { return x.id != rel.id && rel.now.indexOf(x.id) == -1 && [x.id, x.title, x.creator, names(x.creator)].join(" ").toLowerCase().indexOf(q) != -1; }).slice(0, 12);
                $("sh-rel-sug").textContent = list.length ? "" : "Nothing matches that search.";
            } else {
                var n = normT(me.title);
                list = n.length > 3 ? items.filter(function(x) { var m = normT(x.title); return x.id != rel.id && rel.now.indexOf(x.id) == -1 && m && (m == n || (n.length > 6 && m.length > 6 && (m.indexOf(n) != -1 || n.indexOf(m) != -1))); }).slice(0, 12) : [];
                $("sh-rel-sug").textContent = list.length ? "Suggested: records with the same or a similar title." : "No suggestions. Search above.";
            }
            $("sh-rel-res").innerHTML = list.map(function(x) { return relRow(x, "link", "Add", sepPairs[rel.id + "|" + x.id] ? '<span class="sh-rel-warn">You marked this pair as not related earlier.</span>' : ''); }).join("");
        }
        function openRel(id) {
            var it = byId[id]; if (!it) { return; }
            rel.id = id; rel.orig = it.relIds.slice(); rel.now = it.relIds.filter(function(x) { return byId[x]; });
            $("sh-rel-who").textContent = shortTitle(it) + (it.creator ? " \u00b7 " + names(it.creator) : "") + " \u00b7 " + id;
            $("sh-rel-q").value = ""; $("sh-rel-msg").textContent = ""; drawRel(); rlOpen($("sh-rel"));
        }
        function relBusy(on, msg) { Array.prototype.forEach.call($("sh-rel").querySelectorAll("button"), function(b) { b.disabled = on; }); $("sh-rel-msg").textContent = msg || ""; }
        function ids(v) { return String(v || "").split(";").map(function(t) { return t.trim(); }).filter(Boolean); }
        function saveRel() {
            var me = rel.id, now = rel.now.slice(), orig = rel.orig.filter(function(x) { return byId[x]; });
            var add = now.filter(function(x) { return orig.indexOf(x) == -1; }), del = orig.filter(function(x) { return now.indexOf(x) == -1; });
            if (!add.length && !del.length) { rlClose($("sh-rel")); return; }
            relBusy(true, "Saving\u2026");
            ShelfData.updateCatalogue("Related records of " + me + ": " + add.map(function(x){ return "+" + x; }).concat(del.map(function(x){ return "-" + x; })).join(" "), function(objs, header) {
                if (header.indexOf("related") == -1) { throw new Error("The catalogue has no related column yet."); }
                var o = {}; objs.forEach(function(x) { o[x.objectid] = x; });
                if (!o[me]) { throw new Error("That record is no longer in the catalogue. Reload the page."); }
                function set(a, b, on) { var r = o[a]; if (!r) { return; } var l = ids(r.related).filter(function(x) { return x != b; }); if (on) { l.push(b); } r.related = l.join(";"); }
                add.forEach(function(x) { set(me, x, true); set(x, me, true); });
                del.forEach(function(x) { set(me, x, false); set(x, me, false); });
            }).then(function() {
                function local(a, b, on) { var r = byId[a]; if (!r) { return; } r.relIds = r.relIds.filter(function(x) { return x != b; }); if (on) { r.relIds.push(b); } r.related = r.relIds.join(";"); }
                add.forEach(function(x) { local(me, x, true); local(x, me, true); });
                del.forEach(function(x) { local(me, x, false); local(x, me, false); });
                rlClose($("sh-rel")); refresh();
            }).catch(function(e) { relBusy(false, e && e.message ? e.message : "That didn't save."); }).then(function() { relBusy(false, $("sh-rel-msg").textContent); });
        }
        $("sh-rel").addEventListener("click", function(e) {
            var a = e.target.closest("button[data-link]"), u = e.target.closest("button[data-unlink]");
            if (a) { rel.now.push(a.getAttribute("data-link")); drawRel(); }
            if (u) { rel.now = rel.now.filter(function(x) { return x != u.getAttribute("data-unlink"); }); drawRel(); }
        });
        $("sh-rel-q").addEventListener("input", drawRel);
        $("sh-rel-save").addEventListener("click", saveRel);
        $("sh-rel-cancel").addEventListener("click", function() { rlClose($("sh-rel")); });
        $("sh-rel-close").addEventListener("click", function() { rlClose($("sh-rel")); });

        /* ---------- admin: move a record to a shelf ---------- */
        var mv = { id: "" };
        function isoToday() { var d = new Date(), z = function(n){ return (n < 10 ? "0" : "") + n; }; return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()); }
        function openMv(id) {
            var it = byId[id]; if (!it) { return; }
            mv.id = id;
            var locs = []; items.forEach(function(x){ if (x.shelf && locs.indexOf(x.shelf) == -1) { locs.push(x.shelf); } }); locs.sort(cmpText);
            $("sh-mv-loc").innerHTML = '<option value="">Not shelved</option>' + locs.map(function(l){ return '<option value="' + esc(l) + '"' + (l == it.shelf ? " selected" : "") + '>' + esc(l) + '</option>'; }).join("") + '<option value="__new">New location\u2026</option>';
            $("sh-mv-new").value = ""; $("sh-mv-date").value = it.shelf ? it.shelved : today();
            $("sh-mv-who").textContent = shortTitle(it) + (it.creator ? " \u00b7 " + names(it.creator) : "") + " \u00b7 " + (it.shelf || "Not shelved");
            $("sh-mv-msg").textContent = ""; syncMv(); rlOpen($("sh-mv"));
        }
        function syncMv() { var nw = $("sh-mv-loc").value == "__new"; $("sh-mv-new-wrap").hidden = !nw; $("sh-mv-date").disabled = !$("sh-mv-loc").value; }
        function mvBusy(on, msg) { Array.prototype.forEach.call($("sh-mv").querySelectorAll("button"), function(b){ b.disabled = on; }); $("sh-mv-msg").textContent = msg || ""; if (!on) { syncMv(); } }
        function applyShelf(it, loc, date) {
            it.shelf = loc; it.shelved = loc ? date : "";
            it.path = loc ? loc.split(SEP).map(function(p){ return p.trim(); }) : [];
            it.prefixes = it.path.map(function(p, i){ return it.path.slice(0, i + 1).join(SEP); });
            it.f.location = it.prefixes.length ? it.prefixes : ["No shelf location"];
            if (O.afterShelf) { O.afterShelf(it); } else { refresh(); }
        }
        function saveMv() {
            var it = byId[mv.id], id = mv.id, sel = $("sh-mv-loc").value;
            var loc = sel == "__new" ? $("sh-mv-new").value.split(SEP).map(function(p){ return p.trim(); }).filter(Boolean).join(SEP) : sel;
            if (sel == "__new" && !loc) { $("sh-mv-msg").textContent = "Write the new location first."; return; }
            var date = loc ? ($("sh-mv-date").value.trim() || today()) : "";
            if (loc == it.shelf && date == it.shelved) { rlClose($("sh-mv")); return; }
            var moved = loc != it.shelf;
            mvBusy(true, "Saving\u2026");
            ShelfData.updateCatalogue((loc ? "Move " : "Take off the shelf: ") + shortTitle(it) + (loc ? " to " + loc : ""), function(objs, header) {
                var o = objs.filter(function(x){ return x.objectid == id; })[0];
                if (!o) { throw new Error("That record is no longer in the catalogue. Reload the page."); }
                o.shelf_location = loc; o.date_shelved = date;
                if (moved && header.indexOf("record_history") != -1) {
                    var h = o.record_history || "", who = (h.match(/\((?:Created|Edited); ([^)]+)\)/) || [0, "A. Mendizabal"])[1], day = isoToday();
                    if (h.indexOf(day + " (Edited") == -1) { o.record_history = (h ? h + " | " : "") + day + " (Edited; " + who + ")"; }
                }
            }).then(function() { applyShelf(it, loc, date); rlClose($("sh-mv")); })
            .catch(function(e) { mvBusy(false, e && e.message ? e.message : "That didn't save."); }).then(function(){ mvBusy(false, $("sh-mv-msg").textContent); });
        }
        $("sh-mv-loc").addEventListener("change", function() { syncMv(); var cur = byId[mv.id], v = $("sh-mv-loc").value; if (v) { $("sh-mv-date").value = v == cur.shelf ? cur.shelved : today(); } });
        $("sh-mv-save").addEventListener("click", saveMv);
        $("sh-mv-cancel").addEventListener("click", function() { rlClose($("sh-mv")); });
        $("sh-mv-close").addEventListener("click", function() { rlClose($("sh-mv")); });

        document.addEventListener("click", function(e) {
            var b = e.target.closest ? e.target.closest("button[data-rl], button[data-rel], button[data-mv]") : null; if (!b) { return; }
            if (b.hasAttribute("data-rl")) { openRl(b.getAttribute("data-rl")); }
            else if (b.hasAttribute("data-rel")) { openRel(b.getAttribute("data-rel")); }
            else { openMv(b.getAttribute("data-mv")); }
        });
        return { byId: byId };
    }
    window.ShelfAdmin = { init: init, onList: onList };
})();
