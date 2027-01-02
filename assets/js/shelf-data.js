/* Saving helpers for the admin editing on the Reading page. Everything goes through /api/github (admin login needed;
   the GitHub token stays on the server). Each change re-reads the file on GitHub first, applies the change and commits it,
   so edits made elsewhere are never overwritten. Changes are queued so two clicks never race each other. */
(function () {
    "use strict";
    var cfg = { api: "/api/github", csv: "_data/adrians-shelf-metadata.csv", lists: "_data/reading-lists.csv", monthly: "_data/monthly-lists.csv" };
    var LIST_HEADER = ["name", "status", "description", "blocks", "default", "default_show", "default_group", "notes"], MONTHLY_HEADER = ["name", "description"];

    function parseCSV(text) {
        var rows = [], row = [], f = "", q = false, i = 0, c;
        if (text.charCodeAt(0) == 0xFEFF) { text = text.slice(1); }
        for (; i < text.length; i++) {
            c = text[i];
            if (q) { if (c == '"') { if (text[i + 1] == '"') { f += '"'; i++; } else { q = false; } } else { f += c; } }
            else if (c == '"') { q = true; }
            else if (c == ",") { row.push(f); f = ""; }
            else if (c == "\n" || c == "\r") { if (c == "\r" && text[i + 1] == "\n") { i++; } row.push(f); f = ""; rows.push(row); row = []; }
            else { f += c; }
        }
        if (f !== "" || row.length) { row.push(f); rows.push(row); }
        return rows;
    }
    function csvCell(v) { v = v == null ? "" : String(v); return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
    function toCSV(header, rows, bom, eol) {
        return (bom ? "﻿" : "") + [header.map(csvCell).join(",")].concat(rows.map(function (r) { return header.map(function (h) { return csvCell(r[h]); }).join(","); })).join(eol) + eol;
    }
    function objsOf(rows) {
        var h = rows[0] || [];
        return { header: h, objs: rows.slice(1).filter(function (r) { return r.length > 1 || (r[0] && r[0] !== ""); }).map(function (r) { var o = {}; h.forEach(function (k, i) { o[k] = r[i] == null ? "" : r[i]; }); return o; }) };
    }
    function b64FromBytes(bytes) { var s = "", i; for (i = 0; i < bytes.length; i += 0x8000) { s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); } return btoa(s); }
    function bytesFromB64(b) { var s = atob(b.replace(/\s/g, "")), a = new Uint8Array(s.length), i; for (i = 0; i < s.length; i++) { a[i] = s.charCodeAt(i); } return a; }
    function decode(bytes) { return new TextDecoder("utf-8").decode(bytes); }
    function eolOf(bytes) { return decode(bytes.subarray(0, 4000)).indexOf("\r\n") != -1 ? "\r\n" : "\n"; }

    function gh(path, opts) {
        opts = opts || {};
        return fetch(cfg.api, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-Shelf": "1" }, body: JSON.stringify({ method: opts.method || "GET", path: path.split("?")[0], body: opts.body }) })
            .then(function (r) {
                if (r.status == 404 && opts.allow404) { return null; }
                if (!r.ok) {
                    return r.json().catch(function () { return {}; }).then(function (j) {
                        var e = new Error(r.status == 401 ? "Your admin session has ended. Log in again." : r.status == 409 || r.status == 422 ? "The file changed on GitHub at the same moment." : (j && j.message) || "GitHub said no (" + r.status + ").");
                        e.conflict = r.status == 409 || r.status == 422; throw e;
                    });
                }
                return r.json();
            });
    }
    function readFile(path, allow404) {
        return gh("/contents/" + path, { allow404: allow404 }).then(function (j) {
            if (!j) { return null; }
            if (j.content) { return { sha: j.sha, bytes: bytesFromB64(j.content) }; }
            return gh("/git/blobs/" + j.sha).then(function (b) { return { sha: j.sha, bytes: bytesFromB64(b.content) }; });
        });
    }
    function put(path, text, sha, msg) { return gh("/contents/" + path, { method: "PUT", body: { message: msg, content: b64FromBytes(new TextEncoder().encode(text)), sha: sha || undefined } }); }

    var chain = Promise.resolve();
    function enqueue(job) { var p = chain.then(job); chain = p.catch(function () {}); return p; }

    /* read the file from GitHub, let fn change the rows, commit. Tries a second time if GitHub reports a clash. */
    function change(path, message, shape, fn, allow404) {
        function once() {
            return readFile(path, allow404).then(function (file) {
                var parsed = file ? objsOf(parseCSV(decode(file.bytes))) : { header: shape.slice(), objs: [] };
                var bom = !!file && file.bytes[0] == 0xEF && file.bytes[1] == 0xBB, eol = file ? eolOf(file.bytes) : "\r\n";
                shape.forEach(function (h) { if (parsed.header.indexOf(h) == -1) { parsed.header.push(h); } });
                var out = fn(parsed.objs, parsed.header);
                return put(path, toCSV(parsed.header, parsed.objs, bom, eol), file ? file.sha : null, message).then(function () { return out; });
            });
        }
        return enqueue(function () { return once().catch(function (e) { if (e && e.conflict) { return once(); } throw e; }); });
    }
    function updateCatalogue(message, fn) { return change(cfg.csv, message, [], fn); }
    function updateLists(message, fn) { return change(cfg.lists, message, LIST_HEADER, fn, true); }

    function updateMonthly(message, fn) { return change(cfg.monthly, message, MONTHLY_HEADER, fn, true); }

    function nextId(objs) {
        var max = 0, width = 5;
        objs.forEach(function (o) { var m = String(o.objectid || "").match(/^book_(\d+)$/); if (m) { width = Math.max(width, m[1].length); if (+m[1] > max) { max = +m[1]; } } });
        var n = String(max + 1); while (n.length < width) { n = "0" + n; }
        return "book_" + n;
    }
    function lastFirst(n) {
        n = String(n || "").trim(); if (!n || n.indexOf(",") != -1) { return n; }
        var p = n.split(/\s+/); if (p.length < 2) { return n; }
        var suffix = /^(jr\.?|sr\.?)$/i.test(p[p.length - 1]) ? p.pop().replace(/\.?$/, ".") : "", last = p.pop();
        while (p.length > 1 && /^(le|la|de|del|della|di|da|du|van|von|der|den|ten|ter|dos|das|al|el|bin|ibn|st\.?|san)$/i.test(p[p.length - 1])) { last = p.pop() + " " + last; }
        return last + ", " + p.join(" ") + (suffix ? " " + suffix : "");
    }
    function lookup(q, author) {
        return fetch(cfg.api.replace(/github$/, "lookup"), { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-Shelf": "1" }, body: JSON.stringify({ q: q, author: author || "" }) })
            .then(function (r) {
                return r.json().catch(function () { return {}; }).then(function (j) {
                    if (!r.ok) { throw new Error(r.status == 401 ? "Your admin session has ended. Log in again." : (j && j.message) || "The search failed (" + r.status + ")."); }
                    return j;
                });
            });
    }
    function config(c) { Object.keys(c || {}).forEach(function (k) { cfg[k] = c[k]; }); }

    window.ShelfData = { config: config, updateCatalogue: updateCatalogue, updateLists: updateLists, updateMonthly: updateMonthly, nextId: nextId, lastFirst: lastFirst, lookup: lookup, parseCSV: parseCSV, toCSV: toCSV, objsOf: objsOf };
})();
