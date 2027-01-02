// Saves from the record editor. The browser never sees the GitHub token: it asks this function,
// which checks the admin cookie, only allows the catalogue CSV, the merge-decisions CSV, the reading-lists and monthly-lists CSVs and cover images, and adds the token.
const A = require("./_auth");

const CONTENTS = /^\/contents\/(_data\/adrians-shelf-metadata\.csv|_data\/merge-decisions\.csv|_data\/reading-lists\.csv|_data\/monthly-lists\.csv|objects\/[A-Za-z0-9_.-]+\.(jpg|jpeg|png|webp))$/;
const BLOB = /^\/git\/blobs\/[0-9a-f]{40}$/;

module.exports = async function (req, res) {
    if (!A.postOk(req)) { return A.send(res, 405, { message: "Not allowed." }); }
    if (!A.isAdmin(req)) { return A.send(res, 401, { message: "Your admin session has ended. Log in again." }); }
    var token = process.env.GITHUB_TOKEN;
    if (!token) { return A.send(res, 500, { message: "GITHUB_TOKEN isn't set on the server." }); }
    var repo = process.env.GITHUB_REPO || "mrlessegers/book-collection";
    var branch = process.env.GITHUB_BRANCH || "main";

    var b = A.body(req), method = String(b.method || "GET").toUpperCase();
    var path = String(b.path || "").split("?")[0];
    var isContents = CONTENTS.test(path), isBlob = BLOB.test(path);
    if (!((method === "GET" && (isContents || isBlob)) || (method === "PUT" && isContents))) {
        return A.send(res, 403, { message: "That GitHub request isn't allowed." });
    }

    var url = "https://api.github.com/repos/" + repo + path + (method === "GET" && isContents ? "?ref=" + encodeURIComponent(branch) : "");
    var payload;
    if (method === "PUT") {
        var x = b.body || {};
        if (typeof x.message !== "string" || typeof x.content !== "string") { return A.send(res, 400, { message: "Missing message or content." }); }
        payload = JSON.stringify({ message: x.message.slice(0, 300), content: x.content, sha: typeof x.sha === "string" ? x.sha : undefined, branch: branch });
    }
    try {
        var r = await fetch(url, {
            method: method,
            headers: { "Authorization": "Bearer " + token, "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "adrians-shelf-editor", "Content-Type": "application/json" },
            body: payload
        });
        var data = await r.json().catch(function () { return {}; });
        if (r.status === 401 || r.status === 403) {
            return A.send(res, 502, { message: "GitHub refused the server's token (" + r.status + "). It may have expired or lacks Contents: Read and write on this repository." });
        }
        return A.send(res, r.status, data);
    } catch (e) {
        return A.send(res, 502, { message: "Couldn't reach GitHub. Try again." });
    }
};
