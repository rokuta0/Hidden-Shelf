// Client-side validation (Phase 1) + real HTTP POST to the servlets / localStorage DB (Phase 2)
// for signup.html and login.html.
(function () {

    // Ensure the admin account always exists in db_users so it can be found during regular login
    (function seedAdmin() {
        var users = JSON.parse(localStorage.getItem("db_users") || "[]");
        var adminExists = users.some(function(u) { return u.email.toLowerCase() === "admin@hiddenshelf.lit"; });
        if (!adminExists) {
            users.push({ name: "Platform Admin", email: "admin@hiddenshelf.lit", password: "admin123", id: "user-admin" });
            localStorage.setItem("db_users", JSON.stringify(users));
        }
    })();

    function setError(id, msg) { 
        var el = document.getElementById(id);
        if (el) el.textContent = msg; 
    }

    function post(url, data) {
        return fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams(data).toString()
        }).then(function (r) {
            return r.json().catch(function () { return {}; }).then(function (body) {
                return { status: r.status, body: body };
            });
        });
    }

    var signup = document.getElementById("signupForm");
    if (signup) {
        signup.addEventListener("submit", function (event) {
            event.preventDefault();
            var name = document.getElementById("name").value.trim();
            var email = document.getElementById("email").value.trim();
            var password = document.getElementById("password").value;
            var confirm = document.getElementById("confirm").value;
            var msg = document.getElementById("formMessage");
            if (msg) msg.textContent = "";
            ["nameError", "emailError", "passwordError", "confirmError"].forEach(function (id) { setError(id, ""); });

            var ok = true;
            if (name === "") { setError("nameError", "Please enter your name."); ok = false; }
            if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { setError("emailError", "Please enter a valid email address."); ok = false; }
            if (password.length < 8) { setError("passwordError", "Password must be at least 8 characters."); ok = false; }
            if (confirm !== password) { setError("confirmError", "Passwords do not match."); ok = false; }
            if (!ok) return;

            // Save user to client database (localStorage)
            var users = JSON.parse(localStorage.getItem("db_users") || "[]");
            var existing = users.find(function(u) { return u.email.toLowerCase() === email.toLowerCase(); });
            if (existing) {
                if (msg) {
                    msg.style.color = "#a34d3d";
                    msg.textContent = "An account with that email already exists. Please log in.";
                }
                return;
            }

            var newUser = { name: name, email: email, password: password, id: "user-" + Date.now() };
            users.push(newUser);
            localStorage.setItem("db_users", JSON.stringify(users));
            window.setCurrentUser({ name: name, email: email });

            if (msg) {
                msg.style.color = "#3b6e4c";
                msg.textContent = "Account created. Taking you to the shelf...";
            }

            // Attempt server post (Phase 2 servlet) or redirect
            post("signup", { name: name, email: email, password: password })
                .then(function (res) {
                    setTimeout(function () { window.location.href = "discover.html"; }, 800);
                })
                .catch(function () {
                    setTimeout(function () { window.location.href = "discover.html"; }, 800);
                });
        });
    }

    var login = document.getElementById("loginForm");
    if (login) {
        login.addEventListener("submit", function (event) {
            event.preventDefault();
            var email = document.getElementById("email").value.trim();
            var password = document.getElementById("password").value;
            var msg = document.getElementById("formMessage");
            if (msg) msg.textContent = "";
            setError("emailError", ""); setError("passwordError", "");

            var ok = true;
            if (email === "") { setError("emailError", "Please enter your email."); ok = false; }
            if (password === "") { setError("passwordError", "Please enter your password."); ok = false; }
            if (!ok) return;

            // Check client database
            var users = JSON.parse(localStorage.getItem("db_users") || "[]");
            var user = users.find(function(u) { return u.email.toLowerCase() === email.toLowerCase() && u.password === password; });

            if (user) {
                var userName = user.name;
                var isAdmin = (user.email.toLowerCase() === "admin@hiddenshelf.lit") || (userName.toLowerCase().indexOf("admin") !== -1);
                window.setCurrentUser({ name: userName, email: user.email, isAdmin: isAdmin });

                var redirectPage = isAdmin ? "admin.html" : "discover.html";

                if (msg) {
                    msg.style.color = "#3b6e4c";
                    msg.textContent = isAdmin ? "Welcome, Admin. Taking you to the dashboard..." : "Welcome back. Taking you to the shelf...";
                }

                post("login", { email: email, password: password })
                    .then(function () {
                        setTimeout(function () { window.location.href = redirectPage; }, 600);
                    })
                    .catch(function () {
                        setTimeout(function () { window.location.href = redirectPage; }, 600);
                    });
            } else {
                if (msg) {
                    msg.style.color = "#a34d3d";
                    msg.textContent = "No matching account was found. Check your email and password, or sign up.";
                }
            }
        });
    }
})();
