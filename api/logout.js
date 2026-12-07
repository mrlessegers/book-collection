const A = require("./_auth");

module.exports = function (req, res) {
    if (!A.postOk(req)) { return A.send(res, 405, { ok: false }); }
    A.setCookie(res, "", 0);
    A.send(res, 200, { ok: true });
};
