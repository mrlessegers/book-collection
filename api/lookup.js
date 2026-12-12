// Find a book by title or ISBN for the record editor. Admin only. Looks up editions (with covers) on Open Library and,
// as a second opinion, Google Books, and returns one list. Nothing is saved here; the editor decides what to keep.
//   Optional environment variable: GOOGLE_BOOKS_KEY (a free Google API key; the lookup also works without one, with a smaller daily quota).
const A = require("./_auth");

const UA = "AdriansShelf/1.0 (personal book catalogue; https://mendizabal-books.vercel.app)";

async function getJson(url) {
    var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, 8000);
    try {
        var r = await fetch(url, { headers: { "User-Agent": UA, "Accept": "application/json" }, signal: ctl.signal });
        if (!r.ok) { throw new Error("HTTP " + r.status); }
        return await r.json();
    } finally { clearTimeout(t); }
}
function year(s) { var m = String(s || "").match(/\b(1[0-9]{3}|20[0-9]{2})\b/); return m ? Number(m[1]) : null; }
function pickIsbn(list10, list13) { return (list13 && list13[0]) || (list10 && list10[0]) || ""; }

async function openLibrary(q, author) {
    var s = "https://openlibrary.org/search.json?limit=5&fields=key,title,author_name,first_publish_year&title=" + encodeURIComponent(q) + (author ? "&author=" + encodeURIComponent(author) : "");
    var found = await getJson(s), docs = (found.docs || []).filter(function (d) { return d.key && /^\/works\/OL\d+W$/.test(d.key); });
    if (!docs.length) {
        found = await getJson("https://openlibrary.org/search.json?limit=5&fields=key,title,author_name,first_publish_year&q=" + encodeURIComponent(q + (author ? " " + author : "")));
        docs = (found.docs || []).filter(function (d) { return d.key && /^\/works\/OL\d+W$/.test(d.key); });
    }
    docs = docs.slice(0, 3);
    var lists = await Promise.all(docs.map(function (d) {
        return getJson("https://openlibrary.org" + d.key + "/editions.json?limit=50").then(function (j) { return { doc: d, entries: j.entries || [] }; }).catch(function () { return { doc: d, entries: [] }; });
    }));
    var out = [], seen = {};
    lists.forEach(function (l) {
        l.entries.forEach(function (e) {
            var cover = Array.isArray(e.covers) ? e.covers.filter(function (c) { return c > 0; })[0] : null;
            var isbn = pickIsbn(e.isbn_10, e.isbn_13), key = cover ? "c" + cover : "e" + e.key;
            if (seen[key]) { return; } seen[key] = 1;
            var lang = e.languages && e.languages[0] && e.languages[0].key ? String(e.languages[0].key).split("/").pop() : "";
            out.push({
                source: "Open Library", id: e.key ? String(e.key).split("/").pop() : "",
                title: (e.title || l.doc.title || "") + (e.subtitle ? ": " + e.subtitle : ""),
                authors: l.doc.author_name || [], publisher: (e.publishers && e.publishers[0]) || "", year: year(e.publish_date), firstYear: l.doc.first_publish_year || null,
                isbn: pickIsbn(e.isbn_10, e.isbn_13), pages: e.number_of_pages || null, language: lang, format: e.physical_format || "",
                cover: cover ? "https://covers.openlibrary.org/b/id/" + cover + "-L.jpg" : ""
            });
        });
    });
    return out.slice(0, 60);
}

async function googleBooks(q, author, isbn) {
    var query = isbn ? "isbn:" + isbn : "intitle:" + q + (author ? "+inauthor:" + author : "");
    var url = "https://www.googleapis.com/books/v1/volumes?printType=books&maxResults=10&q=" + encodeURIComponent(query).replace(/%2B/g, "+") + (process.env.GOOGLE_BOOKS_KEY ? "&key=" + encodeURIComponent(process.env.GOOGLE_BOOKS_KEY) : "");
    var j = await getJson(url);
    return (j.items || []).map(function (it) {
        var v = it.volumeInfo || {}, ids = v.industryIdentifiers || [], i13 = ids.filter(function (x) { return x.type === "ISBN_13"; })[0], i10 = ids.filter(function (x) { return x.type === "ISBN_10"; })[0];
        var img = v.imageLinks && (v.imageLinks.thumbnail || v.imageLinks.smallThumbnail) || "";
        img = img.replace(/^http:/, "https:").replace(/&edge=curl/, "");
        return {
            source: "Google Books", id: it.id, title: (v.title || "") + (v.subtitle ? ": " + v.subtitle : ""), authors: v.authors || [], publisher: v.publisher || "",
            year: year(v.publishedDate), firstYear: null, isbn: (i13 && i13.identifier) || (i10 && i10.identifier) || "", pages: v.pageCount || null, language: v.language || "", format: "", cover: img
        };
    });
}

function asIsbn(q) {
    var d = String(q || "").replace(/[\s-]/g, "").toUpperCase();
    return /^(\d{13}|\d{9}[\dX])$/.test(d) ? d : "";
}

async function openLibraryIsbn(isbn) {
    var j = await getJson("https://openlibrary.org/api/books?format=json&jscmd=data&bibkeys=ISBN:" + isbn), b = j["ISBN:" + isbn];
    if (!b) { return []; }
    var cv = b.cover && (b.cover.large || b.cover.medium) || "";
    return [{
        source: "Open Library", id: "ISBN " + isbn, title: (b.title || "") + (b.subtitle ? ": " + b.subtitle : ""), authors: (b.authors || []).map(function (a) { return a.name; }),
        publisher: (b.publishers && b.publishers[0] && b.publishers[0].name) || "", year: year(b.publish_date), firstYear: null, isbn: isbn,
        pages: b.number_of_pages || null, language: "", format: "", cover: cv
    }];
}

module.exports = async function (req, res) {
    if (!A.postOk(req)) { return A.send(res, 405, { message: "Not allowed." }); }
    if (!A.isAdmin(req)) { return A.send(res, 401, { message: "Your admin session has ended. Log in again." }); }
    var b = A.body(req), q = String(b.q || "").trim().slice(0, 200), author = String(b.author || "").trim().slice(0, 100);
    if (q.length < 2) { return A.send(res, 400, { message: "Type at least two letters of the title, or an ISBN." }); }
    var notes = [], isbn = asIsbn(q);
    var got = await Promise.all(isbn ? [
        openLibraryIsbn(isbn).catch(function () { notes.push("Open Library didn't answer."); return []; }),
        googleBooks("", "", isbn).catch(function () { notes.push("Google Books didn't answer."); return []; })
    ] : [
        openLibrary(q, author).catch(function () { notes.push("Open Library didn't answer."); return []; }),
        googleBooks(q, author).catch(function () { notes.push("Google Books didn't answer."); return []; })
    ]);
    var results = got[0].concat(got[1]);
    results.sort(function (a, c) { return (c.cover ? 1 : 0) - (a.cover ? 1 : 0); });
    return A.send(res, 200, { results: results, notes: notes });
};
