const A = require("./_auth");

module.exports = function (req, res) {
    A.send(res, 200, { admin: A.isAdmin(req) });
};
