/* Possible-duplicates logic (shared by the admin page and the Node test).
   Rules mirror the merge done on 2026-12-08: same title before the colon + same first author,
   never volumes or unrelated subtitles, and duplicates are linked to each other through the related field, not merged. */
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
            if (decided[id] || fullyLinked(v)) { return; }
            out.push({ id: id, records: v });
        });
        out.sort(function (a, b) { return a.records[0].objectid < b.records[0].objectid ? -1 : 1; });
        return out;
    }
    function relIds(r) { return String(r.related || "").split(";").map(function (t) { return t.trim(); }).filter(Boolean); }
    /* true when every record in the group already lists all the others */
    function fullyLinked(recs) {
        return recs.every(function (r) { var have = relIds(r); return recs.every(function (o) { return o === r || have.indexOf(o.objectid) != -1; }); });
    }
    /* Returns { objectid: new related value } for every record of the group, keeping links to records outside it. */
    function linkGroup(recs) {
        var ids = recs.map(function (r) { return r.objectid; }), out = {};
        recs.forEach(function (r) {
            var keep = relIds(r).filter(function (i) { return ids.indexOf(i) == -1; });
            out[r.objectid] = keep.concat(ids.filter(function (i) { return i != r.objectid; })).join("; ");
        });
        return out;
    }
    var api = { key: key, compatible: compatible, groupId: groupId, findGroups: findGroups, linkGroup: linkGroup, fullyLinked: fullyLinked };
    if (typeof module !== "undefined" && module.exports) { module.exports = api; } else { root.DupLogic = api; }
})(typeof window !== "undefined" ? window : this);
