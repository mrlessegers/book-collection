// Shared helpers for the admin functions. Files starting with "_" are not exposed as routes.
// Environment variables (set in Vercel > Settings > Environment Variables):
//   ADMIN_PASSWORD   the admin passphrase
//   SESSION_SECRET   a long random string (32+ characters) used to sign the login cookie
//   GITHUB_TOKEN     fine-grained token: only this repository, Contents: Read and write
//   GITHUB_REPO      optional, default mrlessegers/book-collection
//   GITHUB_BRANCH    optional, default main
//   SESSION_HOURS    optional, default 12
const crypto = require("crypto");

const COOKIE = "shelf_session";

function secret() { return process.env.SESSION_SECRET || ""; }
function sign(v) { return crypto.createHmac("sha256", secret()).update(v).digest("base64url"); }
function digest(s) { return crypto.createHash("sha256").update(String(s)).digest(); }
function safeEqual(a, b) { return crypto.timingSafeEqual(digest(a), digest(b)); }

function cookies(header) {
    var out = {};
    String(header || "").split(";").forEach(function (p) {
        var i = p.indexOf("=");
        if (i > 0) { out[p.slice(0, i).trim()] = p.slice(i + 1).trim(); }
    });
    return out;
}

function hours() { return Number(process.env.SESSION_HOURS) > 0 ? Number(process.env.SESSION_HOURS) : 12; }

function makeToken() {
    var v = String(Date.now() + hours() * 3600000);
    return v + "." + sign(v);
}

function isAdmin(req) {
    if (secret().length < 24) { return false; }
    var t = cookies(req.headers.cookie)[COOKIE];
    if (!t) { return false; }
    var parts = t.split(".");
    if (parts.length !== 2 || !/^\d+$/.test(parts[0])) { return false; }
    return safeEqual(parts[1], sign(parts[0])) && Number(parts[0]) > Date.now();
}

function setCookie(res, token, maxAge) {
    res.setHeader("Set-Cookie", COOKIE + "=" + token + "; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=" + maxAge);
}

function body(req) {
    var b = req.body;
    if (typeof b === "string") { try { b = JSON.parse(b); } catch (e) { b = null; } }
    return b && typeof b === "object" ? b : {};
}

// POSTs must carry a header that a cross-site form cannot send.
function postOk(req) { return req.method === "POST" && req.headers["x-shelf"] === "1"; }

function send(res, status, obj) {
    res.setHeader("Cache-Control", "no-store");
    res.status(status).json(obj);
}

module.exports = { COOKIE, hours, makeToken, isAdmin, setCookie, body, postOk, send, safeEqual, secret };
