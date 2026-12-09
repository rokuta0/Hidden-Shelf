// Adds Log in / Sign up (or "Hi, Name · Log out") to the nav bar of every page.
// Adds "Admin Dashboard" link when logged in as an administrator.
(function () {

    // Ensure the admin account always exists in db_users so stats and login work correctly
    (function seedAdmin() {
        var users = JSON.parse(localStorage.getItem("db_users") || "[]");
        var adminExists = users.some(function(u) { return u.email && u.email.toLowerCase() === "admin@hiddenshelf.lit"; });
        if (!adminExists) {
            users.push({ name: "Platform Admin", email: "admin@hiddenshelf.lit", password: "admin123", id: "user-admin" });
            localStorage.setItem("db_users", JSON.stringify(users));
        }
    })();

    // Ensure default user uploaded books ("The Stranger" and "1984") exist
    (function seedDefaultUserBooks() {
        var deletedSeeds = JSON.parse(localStorage.getItem("db_deleted_seeds") || "[]");
        var books = JSON.parse(localStorage.getItem("db_books") || "[]");
        var changed = false;

        var hasStranger = books.some(function(b) {
            return b.title && b.title.toLowerCase().includes("stranger");
        });
        if (!hasStranger && deletedSeeds.indexOf("user-book-stranger") === -1) {
            books.push({
                id: "user-book-stranger",
                title: "The Stranger",
                author: "Albert Camus",
                genre: "Philosophical Fiction",
                country: "France",
                publicationYear: 1942,
                description: "Through the story of an ordinary, detached man named Meursault who unwittingly gets drawn into a senseless murder on an Algerian beach, Camus explores what he termed 'the nakedness of man faced with the absurd.'",
                addedBy: "Community Reader",
                isUserAdded: true,
                rating: 4.8,
                reviewCount: 1,
                coverUrl: "https://covers.openlibrary.org/b/isbn/9780679720201-L.jpg",
                reviews: [
                    {
                        name: "Book Scout",
                        rating: 5,
                        date: "2026-06-15",
                        text: "A hauntingly sparse masterpiece about alienation and truth.",
                        recommend: true
                    }
                ]
            });
            changed = true;
        }

        var has1984 = books.some(function(b) {
            return b.title && (b.title.includes("1984") || b.title.toLowerCase().includes("nineteen eighty-four"));
        });
        if (!has1984 && deletedSeeds.indexOf("user-book-1984") === -1) {
            books.push({
                id: "user-book-1984",
                title: "1984",
                author: "George Orwell",
                genre: "Dystopian Fiction",
                country: "United Kingdom",
                publicationYear: 1949,
                description: "A chilling prophecy about a totalitarian future regime where Winston Smith secretly questions the Party and falls in love with Julia, defying Big Brother and the Thought Police.",
                addedBy: "Community Reader",
                isUserAdded: true,
                rating: 4.9,
                reviewCount: 1,
                coverUrl: "https://covers.openlibrary.org/b/isbn/9780451524935-L.jpg",
                reviews: [
                    {
                        name: "Literary Explorer",
                        rating: 5,
                        date: "2026-06-18",
                        text: "Remarkable world-building and psychological depth that remains urgently relevant.",
                        recommend: true
                    }
                ]
            });
            changed = true;
        }

        if (changed) {
            localStorage.setItem("db_books", JSON.stringify(books));
        }

        var reviews = JSON.parse(localStorage.getItem("db_reviews") || "[]");
        var reviewsChanged = false;
        if (!reviews.some(function(r) { return r.bookId === "user-book-stranger"; }) && deletedSeeds.indexOf("user-book-stranger") === -1) {
            reviews.push({
                id: "rev-seed-stranger",
                bookId: "user-book-stranger",
                bookTitle: "The Stranger",
                bookAuthor: "Albert Camus",
                name: "Book Scout",
                rating: 5,
                date: "2026-06-15",
                text: "A hauntingly sparse masterpiece about alienation and truth.",
                recommend: true
            });
            reviewsChanged = true;
        }
        if (!reviews.some(function(r) { return r.bookId === "user-book-1984"; }) && deletedSeeds.indexOf("user-book-1984") === -1) {
            reviews.push({
                id: "rev-seed-1984",
                bookId: "user-book-1984",
                bookTitle: "1984",
                bookAuthor: "George Orwell",
                name: "Literary Explorer",
                rating: 5,
                date: "2026-06-18",
                text: "Remarkable world-building and psychological depth that remains urgently relevant.",
                recommend: true
            });
            reviewsChanged = true;
        }
        if (reviewsChanged) {
            localStorage.setItem("db_reviews", JSON.stringify(reviews));
        }
    })();

    window.getCurrentUser = function () {
        var user = JSON.parse(sessionStorage.getItem("currentUser") || "null");
        if (user) return user;

        user = JSON.parse(localStorage.getItem("currentUser") || "null");
        if (user) {
            sessionStorage.setItem("currentUser", JSON.stringify(user));
            localStorage.removeItem("currentUser");
        }
        return user;
    };

    window.setCurrentUser = function (user) {
        sessionStorage.setItem("currentUser", JSON.stringify(user));
    };

    window.clearCurrentUser = function () {
        sessionStorage.removeItem("currentUser");
        localStorage.removeItem("currentUser");
    };

    var nav = document.querySelector(".navbar nav");
    if (!nav) {
        nav = document.querySelector(".nav-links");
    }
    if (!nav) return;

    function addLink(text, href, isActive) {
        var a = document.createElement("a");
        a.textContent = text;
        a.href = href;
        if (isActive) a.className = "active";
        if (nav.tagName === "UL" || nav.classList.contains("nav-links")) {
            var li = document.createElement("li");
            li.appendChild(a);
            nav.appendChild(li);
        } else {
            nav.appendChild(a);
        }
        return a;
    }

    addLink("Add a Book", "add-book.html", window.location.pathname.indexOf("add-book.html") !== -1);

    var hasMyReviews = Array.prototype.slice.call(nav.querySelectorAll("a")).some(function (a) {
        return (a.getAttribute("href") || "").toLowerCase().indexOf("my-reviews.html") !== -1;
    });
    if (!hasMyReviews) {
        addLink("My Reviews", "my-reviews.html", window.location.pathname.indexOf("my-reviews.html") !== -1);
    }

    function showLoggedOut() {
        addLink("Log in", "login.html");
        addLink("Sign up", "signup.html");
    }

    fetch("me")
        .then(function (r) { return r.ok ? r.json() : { loggedIn: false }; })
        .then(function (me) {
            if (!me.loggedIn) { 
                var localUser = window.getCurrentUser();
                if (localUser) {
                    showLoggedIn(localUser.name, localUser.email, localUser.isAdmin);
                } else {
                    showLoggedOut(); 
                }
                return; 
            }
            showLoggedIn(me.name, me.email, me.isAdmin);
        })
        .catch(function() {
            var localUser = window.getCurrentUser();
            if (localUser) {
                showLoggedIn(localUser.name, localUser.email, localUser.isAdmin);
            } else {
                showLoggedOut();
            }
        });

    function showLoggedIn(name, email, isAdmin) {
        var isAdminUser = isAdmin || (email && email === "admin@hiddenshelf.lit") || (name && name.toLowerCase().includes("admin"));

        if (isAdminUser) {
            var adminBadge = addLink("Admin Dashboard", "admin.html");
            adminBadge.style.fontWeight = "600";
            adminBadge.style.color = "#8b5e46";
        }

        var hi = document.createElement("span");
        hi.className = "nav-user";
        hi.textContent = "Hi, " + name + "  ";
        if (nav.tagName === "UL") {
            var li = document.createElement("li");
            li.appendChild(hi);
            nav.appendChild(li);
        } else {
            nav.appendChild(hi);
        }

        var out = addLink("Log out", "#");
        out.addEventListener("click", function (e) {
            e.preventDefault();
            window.clearCurrentUser();
            fetch("logout", { method: "POST" }).finally(function () {
                window.location.href = "index.html";
            });
        });
    }
})();
