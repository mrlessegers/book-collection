const A = require("./_auth");

module.exports = function (req, res) {
    if (!A.postOk(req)) { return A.send(res, 405, { ok: false, message: "Use the login page." }); }
    var pass = process.env.ADMIN_PASSWORD || "";
    if (!pass || A.secret().length < 24) {
        return A.send(res, 500, { ok: false, message: "The admin login isn't set up on the server yet (ADMIN_PASSWORD and SESSION_SECRET)." });
    }
    var given = String(A.body(req).password || "");
    if (given && A.safeEqual(given, pass)) {
        A.setCookie(res, A.makeToken(), A.hours() * 3600);
        return A.send(res, 200, { ok: true, hours: A.hours() });
    }
    setTimeout(function () { A.send(res, 401, { ok: false, message: "That passphrase didn't match." }); }, 800);
};
