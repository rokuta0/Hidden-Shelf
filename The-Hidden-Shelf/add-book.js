// Add-a-book form: client-side validation (Phase 1) + POST to AddBookServlet / LocalStorage DB (Phase 2)

(function () {
    var form = document.getElementById("addBookForm");
    if (!form) return;

    var msg = document.getElementById("formMessage");
    var notice = document.getElementById("authNotice");
    var ids = ["title", "author", "genre", "year", "description", "rating", "review", "country"];

    function val(id) {
        var el = document.getElementById(id);
        return el ? el.value.trim() : "";
    }
    function err(id, text) {
        var el = document.getElementById(id + "Error");
        if (el) el.textContent = text;
    }
    function say(html, isError) {
        if (!msg) return;
        msg.style.color = isError ? "#a34d3d" : "#3b6e4c";
        msg.innerHTML = html;
    }
    function esc(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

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
    })();

    // Check logged in user status
    var currentUser = window.getCurrentUser ? window.getCurrentUser() : null;

    var draftKey = "draft_add_book";
    var draft = JSON.parse(sessionStorage.getItem(draftKey) || "null");
    if (draft) {
        ids.forEach(function (id) {
            if (draft[id] !== undefined) document.getElementById(id).value = draft[id];
        });
        document.getElementById("recommend").checked = !!draft.recommend;
    }

    function saveDraft() {
        var draftData = {};
        ids.forEach(function (id) { draftData[id] = document.getElementById(id).value; });
        draftData.recommend = document.getElementById("recommend").checked;
        sessionStorage.setItem(draftKey, JSON.stringify(draftData));
    }

    form.addEventListener("input", saveDraft);
    form.addEventListener("change", saveDraft);
    fetch("me").then(function (r) { return r.json(); }).then(function (me) {
        if (notice) {
            notice.innerHTML = me.loggedIn
                ? "Adding as " + esc(me.name) + "."
                : 'You need to <a href="login.html" style="text-decoration:underline;">log in</a> or ' +
                '<a href="signup.html" style="text-decoration:underline;">sign up</a> before adding a book.';
        }
    }).catch(function () {
        if (notice) {
            notice.innerHTML = currentUser
                ? "Adding as " + esc(currentUser.name) + "."
                : 'You need to <a href="login.html" style="text-decoration:underline;">log in</a> or ' +
                '<a href="signup.html" style="text-decoration:underline;">sign up</a> before adding a book.';
        }
    });

    form.addEventListener("submit", function (event) {
        event.preventDefault();
        ids.forEach(function (id) { err(id, ""); });
        say("", false);

        var title = val("title"), author = val("author"), genre = val("genre"), country = val("country");
        var year = val("year");
        var description = val("description"), rating = val("rating"), reviewText = val("review");
        var recommend = document.getElementById("recommend") ? document.getElementById("recommend").checked : false;
        var ok = true;

        if (title === "") { err("title", "Please enter the book title."); ok = false; }
        if (author === "") { err("author", "Please enter the author's name."); ok = false; }
        if (genre === "") { err("genre", "Please select a genre."); ok = false; }
        if (year !== "" && !(/^\d{3,4}$/.test(year) && Number(year) <= new Date().getFullYear() + 1)) {
            err("year", "Please enter a valid year."); ok = false;
        }
        if (description.length < 20) { err("description", "Please describe the book in at least 20 characters."); ok = false; }
        if (rating !== "" && reviewText.length < 15) { err("review", "Your review must contain at least 15 characters."); ok = false; }
        if (rating === "" && reviewText !== "") { err("rating", "Please choose a rating for your review."); ok = false; }
        if (!ok) return;

        var addedByName = currentUser ? currentUser.name : "Anonymous Book Scout";
        var numRating = rating !== "" ? Number(rating) : null;
        var parsedYear = year !== "" ? Number(year) : new Date().getFullYear();
        var newBookId = "user-book-" + Date.now();

        var localBook = {
            id: newBookId,
            title: title,
            author: author,
            genre: genre,
            country: country || "",
            publicationYear: parsedYear,
            description: description,
            addedBy: addedByName,
            isUserAdded: true,
            rating: numRating,
            reviewCount: (numRating !== null && reviewText) ? 1 : 0,
            coverUrl: "",
            reviews: []
        };

        if (numRating !== null && reviewText) {
            localBook.reviews.push({
                name: addedByName,
                rating: numRating,
                date: new Date().toISOString().split("T")[0],
                text: reviewText,
                recommend: recommend
            });
        }

        // 1. Save immediately to client database (localStorage) to increment user-uploaded count
        var dbBooks = JSON.parse(localStorage.getItem("db_books") || "[]");
        var existingIndex = dbBooks.findIndex(function (b) {
            return b.title && b.title.toLowerCase() === title.toLowerCase() &&
                   b.author && b.author.toLowerCase() === author.toLowerCase();
        });
        if (existingIndex >= 0) {
            newBookId = dbBooks[existingIndex].id || newBookId;
            localBook.id = newBookId;
            dbBooks[existingIndex] = Object.assign(dbBooks[existingIndex], localBook);
        } else {
            dbBooks.push(localBook);
        }
        localStorage.setItem("db_books", JSON.stringify(dbBooks));

        // 2. Save review to db_reviews if entered
        if (numRating !== null && reviewText) {
            var dbReviews = JSON.parse(localStorage.getItem("db_reviews") || "[]");
            dbReviews.push({
                id: "rev-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
                bookId: String(newBookId),
                bookTitle: title,
                bookAuthor: author,
                name: addedByName,
                userEmail: currentUser ? currentUser.email : "",
                rating: numRating,
                date: new Date().toISOString().split("T")[0],
                text: reviewText,
                recommend: recommend
            });
            localStorage.setItem("db_reviews", JSON.stringify(dbReviews));
        }

        // 3. Trigger events for open pages/tabs to update counts immediately
        window.dispatchEvent(new CustomEvent("shelfBookAdded", { detail: localBook }));

        sessionStorage.removeItem(draftKey);
        say("Book saved to the shelf! Opening its page…", false);

        // 4. Also synchronize with server API if available
        fetch("api/books", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                title: title, author: author, genre: genre, country: country,
                publicationYear: parsedYear,
                description: description, addedBy: addedByName
            })
        }).then(async function (response) {
            var book = await response.json().catch(function () { return {}; });
            if (response.ok && (book.id || book.bookId)) {
                var serverId = book.id || book.bookId;
                if (serverId !== newBookId) {
                    var curDbBooks = JSON.parse(localStorage.getItem("db_books") || "[]");
                    var curB = curDbBooks.find(function(b) { return b.id === newBookId; });
                    if (curB) curB.id = serverId;
                    localStorage.setItem("db_books", JSON.stringify(curDbBooks));
                    newBookId = serverId;
                }
                if (numRating !== null && reviewText) {
                    fetch("api/reviews", {
                        method: "POST", headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ bookId: newBookId, name: addedByName, rating: numRating, text: reviewText, recommend: recommend })
                    }).catch(function () {});
                }
            }
        }).catch(function (error) {
            console.warn("Server backend not reachable; persisted locally in db_books", error);
        }).finally(function () {
            setTimeout(function () {
                window.location.href = "book.html?id=" + encodeURIComponent(newBookId);
            }, 700);
        });
    });
})();
