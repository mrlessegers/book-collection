/* Possible-duplicates logic (shared by the admin page and the Node test).
   Rules mirror the merge done on 2026-12-08: same title before the colon + same first author,
   never volumes or unrelated subtitles, and a merge keeps the lowest ID. */
(function (root) {
    "use strict";
    var VOL = ["vol", "volume", "book", "part", "ii", "iii", "iv", "v", "vi", "aklat", "2", "3", "4", "1"];
    function clean(t) { return String(t || "").replace(/\[.*?\]/g, ""); }
    function words(t) { return String(t || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean); }
    function key(r) {
        var w = words(clean(r.title).split(":")[0]);
        if (w.length && ["the", "a", "an"].indexOf(w[0]) != -1) { w = w.slice(1); }
        var last = String(r.creator || "").split(";")[0].split(",")[0].toLowerCase().replace(/[^a-z]/g, "");
        return w.join(" ") + "|" + last;
    }
    function sub(r) { var p = clean(r.title).split(":"); return p.length > 1 ? words(p.slice(1).join(":")) : []; }
    function setOf(a) { var o = {}; a.forEach(function (x) { o[x] = 1; }); return o; }
    function subset(a, b) { return Object.keys(a).every(function (k) { return b[k]; }); }
    function symdiffHasVol(a, b) {
        return VOL.some(function (v) { return !!a[v] != !!b[v]; });
    }
    function compatible(a, b) {
        var sa = setOf(sub(a)), sb = setOf(sub(b)), na = Object.keys(sa).length, nb = Object.keys(sb).length;
        if (na && nb && !(subset(sa, sb) || subset(sb, sa))) { return false; }
        if (symdiffHasVol(sa, sb)) { return false; }
        if (symdiffHasVol(setOf(words(clean(a.title))), setOf(words(clean(b.title))))) { return false; }
        return true;
    }
    function groupId(ids) { return ids.slice().sort().join("+"); }
    /* records: array of objects with objectid. decided: object of groupId -> "merged"/"separate". */
    function findGroups(records, decided) {
        decided = decided || {};
        var by = {}, out = [];
        records.forEach(function (r) { if (r.objectid && r.title) { (by[key(r)] = by[key(r)] || []).push(r); } });
        Object.keys(by).forEach(function (k) {
            var v = by[k]; if (v.length < 2) { return; }
            v.sort(function (a, b) { return a.objectid < b.objectid ? -1 : a.objectid > b.objectid ? 1 : 0; });
            for (var i = 0; i < v.length; i++) { for (var j = i + 1; j < v.length; j++) { if (!compatible(v[i], v[j])) { return; } } }
            var id = groupId(v.map(function (r) { return r.objectid; }));
            if (decided[id]) { return; }
            out.push({ id: id, records: v });
        });
        out.sort(function (a, b) { return a.records[0].objectid < b.records[0].objectid ? -1 : 1; });
        return out;
    }
    function localCover(r) { return r.filename && !/^https?:|\//.test(r.filename); }
    function defaultMain(recs) {
        var loc = recs.filter(localCover);
        return (loc.length ? loc[loc.length - 1] : recs[0]).objectid;   /* newest local photo unless you choose */
    }
    function splitList(v, sep) { return String(v || "").split(sep).map(function (s) { return s.trim(); }).filter(Boolean); }
    function union(list) { var o = []; list.forEach(function (s) { if (o.indexOf(s) == -1) { o.push(s); } }); return o; }
    var KEEP_OUT = ["objectid", "filename", "format", "type", "image_other", "copies", "record_history", "notes", "subject", "condition", "publisher", "reading_list"];
    /* Returns { row, drop } for merging the records of one group, with mainId as the main cover. */
    function mergeGroup(recs, mainId, header, today, editor) {
        recs = recs.slice().sort(function (a, b) { return a.objectid < b.objectid ? -1 : 1; });
        var shelf = recs.filter(function (r) { return r.shelf_location; });
        var base = shelf.length ? shelf[shelf.length - 1] : recs[recs.length - 1];
        var keep = recs[0], main = recs.filter(function (r) { return r.objectid == mainId; })[0] || keep;
        var rev = recs.slice().reverse(), n = {};
        header.forEach(function (h) { n[h] = base[h] == null ? "" : base[h]; });
        header.forEach(function (h) {
            if (KEEP_OUT.indexOf(h) != -1 || n[h]) { return; }
            for (var i = 0; i < rev.length; i++) { if (rev[i][h]) { n[h] = rev[i][h]; break; } }
        });
        var order = [base].concat(rev.filter(function (r) { return r !== base; }));
        n.subject = union([].concat.apply([], order.map(function (r) { return splitList(r.subject, ";"); }))).join("; ");
        n.condition = union([].concat.apply([], order.map(function (r) { return splitList(r.condition, ";"); }))).join("; ");
        n.publisher = union([].concat.apply([], order.map(function (r) { return splitList(r.publisher, ";"); }))).join("; ");
        var rl = order.map(function (r) { return r.reading_list; }).filter(function (x) { return x && x != "Unassigned"; });
        n.reading_list = rl.length ? rl[0] : (base.reading_list || "Unassigned");
        var notes = [base.notes || ""]; rev.forEach(function (r) { if (r !== base && r.notes && notes.indexOf(r.notes) == -1) { notes.push(r.notes); } });
        n.notes = notes.filter(Boolean).join(" | ");
        n.objectid = keep.objectid; n.filename = main.filename || ""; if (main.format) { n.format = main.format; }
        var others = []; recs.forEach(function (r) { if (r.filename && r.filename != main.filename && others.indexOf(r.filename) == -1) { others.push(r.filename); } });
        splitList(recs.map(function (r) { return r.image_other; }).join(";"), ";").forEach(function (f) { if (f != main.filename && others.indexOf(f) == -1) { others.push(f); } });
        n.image_other = others.join("; ");
        var sh = shelf, lines = [];
        if (sh.length >= 2) {
            sh.forEach(function (r, i) {
                var bits = [r.shelf_location, r.disposition || "No disposition set", r.condition]; if (r.date) { bits.push(r.date); } if (r.isbn) { bits.push("ISBN " + r.isbn); }
                lines.push("Copy " + (i + 1) + ": " + bits.filter(Boolean).join(" · "));
            });
        }
        n.copies = lines.join(" || ");
        var ids = recs.map(function (r) { return r.objectid; });
        n.record_history = (base.record_history ? base.record_history + " | " : "") + today + " (Merged duplicates " + ids.join(", ") + "; " + editor + ")";
        return { row: n, drop: ids.filter(function (i) { return i != keep.objectid; }) };
    }
    var api = { key: key, compatible: compatible, groupId: groupId, findGroups: findGroups, mergeGroup: mergeGroup, defaultMain: defaultMain, localCover: localCover };
    if (typeof module !== "undefined" && module.exports) { module.exports = api; } else { root.DupLogic = api; }
})(typeof window !== "undefined" ? window : this);
