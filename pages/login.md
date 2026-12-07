---
title: Admin login
layout: default
permalink: /login.html
noindex: true
# Login for the editing pages. See _data/admin.yml for how the password is set.
---
<div class="container py-5" style="max-width: 34rem;">
    <h1 class="mb-3">Admin login</h1>

    <div id="login-in">
        <p class="text-muted">The editing pages are for the shelf's keeper. Enter the admin passphrase to continue.</p>
        <form id="login-form" autocomplete="off">
            <label for="login-pass" class="form-label">Passphrase</label>
            <input type="password" id="login-pass" class="form-control mb-2" autocomplete="current-password" required>
            <p id="login-error" class="text-danger small" role="alert" hidden></p>
            <button type="submit" class="btn btn-dark">Log in</button>
        </form>
    </div>

    <div id="login-out" hidden>
        <p>You're logged in as admin.</p>
        <p><a class="btn btn-dark" id="login-continue" href="{{ '/edit.html' | relative_url }}">Edit records</a>
        <button type="button" class="btn btn-outline-secondary" id="login-logout">Log out</button></p>
    </div>

    <p class="small text-muted mt-5">Logging in lets this browser save changes to the catalogue. The GitHub token never leaves the server.</p>
</div>
<script>
(function () {
    var A = window.ShelfAdmin, $ = function (id) { return document.getElementById(id); };
    var params = new URLSearchParams(location.search);
    var next = params.get("next") || "";
    if (next.charAt(0) !== "/" || next.charAt(1) === "/" || next.indexOf("\\") > -1) { next = ""; }
    function show() {
        var admin = A.isAdmin();
        $("login-in").hidden = admin;
        $("login-out").hidden = !admin;
        if (next) { $("login-continue").href = next; }
    }
    $("login-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var err = $("login-error"), btn = e.target.querySelector("button"); err.hidden = true; btn.disabled = true;
        A.login($("login-pass").value).then(function (j) {
            if (j.ok) { location.href = next || {{ '/edit.html' | relative_url | jsonify }}; return; }
            err.textContent = j.message || "Couldn't log in. Try again."; err.hidden = false; btn.disabled = false; $("login-pass").select();
        }).catch(function () { err.textContent = "Couldn't reach the server. Try again."; err.hidden = false; btn.disabled = false; });
    });
    $("login-logout").addEventListener("click", function () { A.logout().then(show); });
    show();
})();
</script>
