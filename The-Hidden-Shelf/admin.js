// Admin Dashboard System - Managing Books, Reviews, Users & Statistics
// Phase 4: Data Processing, Filtering, Counting, Aggregated Summaries & Final Integration
(function () {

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

    function esc(t) { return String(t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

    // Check Admin access status
    function checkAdminStatus() {
        var currentUser = window.getCurrentUser ? window.getCurrentUser() : null;
        if (!currentUser) return false;
        return currentUser.email === "admin@hiddenshelf.lit" || currentUser.isAdmin === true || currentUser.name.toLowerCase().includes("admin");
    }

    document.addEventListener("DOMContentLoaded", function () {
        var container = document.getElementById("adminMainContent");
        var notice = document.getElementById("adminNotice");

        if (!container) return;

        // If not logged in as admin, display Admin login portal
        if (!checkAdminStatus()) {
            container.innerHTML = 
                '<section class="form-section">' +
                    '<div class="form-heading">' +
                        '<p class="section-label">ADMINISTRATOR ACCESS</p>' +
                        '<h1>Admin <em>Portal.</em></h1>' +
                        '<p>Please log in with administrator credentials to manage platform books, reviews, and community accounts.</p>' +
                    '</div>' +
                    '<form id="adminLoginForm" novalidate>' +
                        '<div class="form-group">' +
                            '<label for="adminEmail">Admin Email</label>' +
                            '<input type="email" id="adminEmail" value="admin@hiddenshelf.lit">' +
                        '</div>' +
                        '<div class="form-group">' +
                            '<label for="adminPassword">Password</label>' +
                            '<input type="password" id="adminPassword" value="admin123">' +
                        '</div>' +
                        '<button type="submit" class="submit-button">Log In as Admin →</button>' +
                        '<p style="margin-top:15px;font-size:12px;color:#82786b;">Default Credentials: <strong>admin@hiddenshelf.lit</strong> / <strong>admin123</strong></p>' +
                    '</form>' +
                '</section>';

            var form = document.getElementById("adminLoginForm");
            if (form) {
                form.addEventListener("submit", function (e) {
                    e.preventDefault();
                    var email = document.getElementById("adminEmail").value.trim();
                    window.setCurrentUser({ name: "Platform Admin", email: email, isAdmin: true });
                    window.location.reload();
                });
            }
            return;
        }

        // Render full Admin Dashboard
        renderAdminDashboard();
    });

    function renderAdminDashboard() {
        var container = document.getElementById("adminMainContent");
        if (!container) return;

        container.innerHTML = 
            '<section class="page-heading">' +
                '<p class="section-label">PLATFORM CONTROL CENTER</p>' +
                '<h1>Admin <em>Dashboard.</em></h1>' +
                '<p>Manage shelf catalog, moderate community reviews, and control user accounts.</p>' +
            '</section>' +

            '<div class="admin-stats-grid" id="adminStatsGrid"></div>' +

            '<div class="admin-tabs">' +
                '<button class="admin-tab-btn active" id="tabBooksBtn">📚 Manage Books</button>' +
                '<button class="admin-tab-btn" id="tabReviewsBtn">💬 Moderate Reviews</button>' +
                '<button class="admin-tab-btn" id="tabUsersBtn">👥 Manage Users</button>' +
            '</div>' +

            '<div id="adminTabContent"></div>' +

            '<!-- Edit Book Modal -->' +
            '<div class="modal-overlay hidden" id="editBookModal">' +
                '<div class="modal-content">' +
                    '<h2 style="font-family:\'Playfair Display\',serif;font-size:28px;margin-bottom:20px;">Edit Book Details</h2>' +
                    '<form id="editBookForm" novalidate>' +
                        '<input type="hidden" id="editBookId">' +
                        '<div class="form-group"><label>Book Title</label><input type="text" id="editTitle" required></div>' +
                        '<div class="form-group"><label>Author</label><input type="text" id="editAuthor" required></div>' +
                        '<div class="form-group"><label>Genre</label><input type="text" id="editGenre" required></div>' +
                        '<div class="form-group"><label>Year</label><input type="number" id="editYear"></div>' +
                        '<div class="form-group"><label>Description</label><textarea id="editDescription" rows="4" required></textarea></div>' +
                        '<div style="display:flex;gap:15px;margin-top:25px;">' +
                            '<button type="submit" class="submit-button">Save Changes →</button>' +
                            '<button type="button" class="button-secondary" id="closeModalBtn">Cancel</button>' +
                        '</div>' +
                    '</form>' +
                '</div>' +
            '</div>';

        // Bind Tab Buttons
        var tabBooksBtn = document.getElementById("tabBooksBtn");
        var tabReviewsBtn = document.getElementById("tabReviewsBtn");
        var tabUsersBtn = document.getElementById("tabUsersBtn");

        tabBooksBtn.addEventListener("click", function () { switchTab("books"); });
        tabReviewsBtn.addEventListener("click", function () { switchTab("reviews"); });
        tabUsersBtn.addEventListener("click", function () { switchTab("users"); });

        document.getElementById("closeModalBtn").addEventListener("click", function () {
            document.getElementById("editBookModal").classList.add("hidden");
        });

        document.getElementById("editBookForm").addEventListener("submit", handleBookEditSubmit);

        updateStatsWhenReady();
        switchTab("books");
    }

    // Update stats reliably using multiple strategies:
    // 1. If catalog is already ready, render immediately.
    // 2. Listen for shelfCatalogLoaded event from app.js.
    // 3. Fallback: poll after short intervals in case event was missed.
    function updateStatsWhenReady() {
        var rendered = false;

        function tryRender() {
            if (rendered) return;
            var books = window.getCombinedBooks ? window.getCombinedBooks() : [];
            // Only render if we have actual books or if app has marked catalog ready
            if (books.length > 0 || (window.HiddenShelf && window.HiddenShelf.catalogReady)) {
                rendered = true;
                updateStats();
                return true;
            }
            return false;
        }

        // Strategy 1: try immediately
        if (tryRender()) return;

        // Strategy 2: listen for catalog loaded event
        window.addEventListener("shelfCatalogLoaded", function onCatalogLoaded() {
            window.removeEventListener("shelfCatalogLoaded", onCatalogLoaded);
            rendered = true;
            updateStats();
        });

        // Strategy 3: fallback polling (100ms, 300ms, 800ms, 2000ms)
        [100, 300, 800, 2000].forEach(function(delay) {
            setTimeout(function() { tryRender(); }, delay);
        });
    }

    // ─── Phase 4: Data Processing Helpers ───────────────────────────────────

    // Count books by genre (filtering / grouping operation)
    function countByGenre(books) {
        var map = {};
        books.forEach(function(b) {
            var g = (b.genre || "Fiction").trim();
            map[g] = (map[g] || 0) + 1;
        });
        return map;
    }

    // Calculate average rating across all reviews (aggregation)
    function calcAverageRating(reviews) {
        if (!reviews || reviews.length === 0) return null;
        var sum = 0, count = 0;
        reviews.forEach(function(r) {
            var v = Number(r.rating);
            if (!isNaN(v) && v >= 1 && v <= 5) { sum += v; count++; }
        });
        return count > 0 ? (sum / count) : null;
    }

    // Produce per-genre summary (counting + averages)
    function calcGenreSummary(books, reviews) {
        var genreMap = {};
        books.forEach(function(b) {
            var g = (b.genre || "Fiction").trim();
            if (!genreMap[g]) genreMap[g] = { genre: g, bookCount: 0, reviews: [] };
            genreMap[g].bookCount++;
        });
        reviews.forEach(function(r) {
            // match review to book genre
            var book = books.find(function(b) { return String(b.id) === String(r.bookId); });
            var g = book ? (book.genre || "Fiction").trim() : "Unknown";
            if (genreMap[g]) genreMap[g].reviews.push(r);
        });
        return Object.values(genreMap).map(function(entry) {
            var avg = calcAverageRating(entry.reviews);
            return {
                genre: entry.genre,
                bookCount: entry.bookCount,
                reviewCount: entry.reviews.length,
                avgRating: avg,
                avgRatingFormatted: avg !== null ? avg.toFixed(1) : "—"
            };
        }).sort(function(a, b) { return b.bookCount - a.bookCount; });
    }

    // Helper to get all user-uploaded books (from localStorage and from server catalog)
    function getUserUploadedBooks(allBooks) {
        var dbBooks = JSON.parse(localStorage.getItem("db_books") || "[]");
        var userBooksMap = {};
        dbBooks.forEach(function (b) {
            if (b && b.id) userBooksMap[String(b.id)] = b;
        });
        (allBooks || []).forEach(function (b) {
            if (!b || !b.id) return;
            var isUser = b.isUserAdded ||
                (b.addedBy && b.addedBy !== "Official Catalog") ||
                (b.added_by && b.added_by !== "Official Catalog") ||
                (typeof b.id === "string" && !b.id.match(/^book-(?:[1-9]|1[0-9]|2[0-4])$/));
            if (isUser) {
                userBooksMap[String(b.id)] = b;
            }
        });
        return Object.values(userBooksMap);
    }

    // ─── Phase 4: Update Admin Stats Cards + Analytics Panel ────────────────
    function updateStats() {
        var grid = document.getElementById("adminStatsGrid");
        if (!grid) return;

        // --- Gather all data ---
        var allBooks = window.getCombinedBooks ? window.getCombinedBooks() : [];
        var userBooks = getUserUploadedBooks(allBooks);
        var catalogBooks = allBooks.filter(function(b) {
            return !userBooks.some(function(ub) { return String(ub.id) === String(b.id); });
        });
        var allReviews = JSON.parse(localStorage.getItem("db_reviews") || "[]");
        // Also count bundled reviews from books.json
        var bundledReviews = [];
        allBooks.forEach(function(b) {
            if (Array.isArray(b.reviews)) {
                b.reviews.forEach(function(r) {
                    bundledReviews.push(Object.assign({}, r, { bookId: b.id }));
                });
            }
        });
        var combinedReviews = bundledReviews.concat(allReviews);
        var allUsers = JSON.parse(localStorage.getItem("db_users") || "[]");
        var totalUsers = allUsers.length;

        // --- Phase 4: Compute aggregated summaries ---
        var avgRating = calcAverageRating(combinedReviews);
        var avgRatingDisplay = avgRating !== null ? avgRating.toFixed(1) + " ★" : "—";
        var genreSummary = calcGenreSummary(allBooks, combinedReviews);
        var topGenre = genreSummary.length > 0 ? genreSummary[0].genre : "—";

        // --- Render stat cards ---
        grid.innerHTML =
            '<div class="admin-stat-card"><label>Total Books</label><div class="val">' + allBooks.length + '</div></div>' +
            '<div class="admin-stat-card"><label>User Uploaded</label><div class="val" style="color:#8b5e46;">' + userBooks.length + '</div></div>' +
            '<div class="admin-stat-card"><label>Community Reviews</label><div class="val">' + allReviews.length + '</div></div>' +
            '<div class="admin-stat-card"><label>Registered Users</label><div class="val">' + totalUsers + '</div></div>';

        // --- Phase 4: Render analytics panel (data processing & aggregation display) ---
        renderAnalyticsPanel(allBooks, combinedReviews, genreSummary, avgRatingDisplay, catalogBooks, userBooks);
    }

    // Phase 4: Render a full data-processing analytics panel below the tabs
    function renderAnalyticsPanel(allBooks, allReviews, genreSummary, avgRatingDisplay, catalogBooks, userBooks) {
        var existing = document.getElementById("adminAnalyticsPanel");
        if (!existing) return; // Panel placeholder must exist

        // Compute rating distribution (filtering by rating bucket = basic data processing)
        var ratingBuckets = [0, 0, 0, 0, 0];
        allReviews.forEach(function(r) {
            var v = Number(r.rating);
            if (v >= 1 && v <= 5) ratingBuckets[v - 1]++;
        });
        var totalReviews = allReviews.length;

        // Most reviewed book (basic counting)
        var bookReviewCounts = {};
        allReviews.forEach(function(r) {
            if (r.bookId) bookReviewCounts[r.bookId] = (bookReviewCounts[r.bookId] || 0) + 1;
        });
        var topBookId = Object.keys(bookReviewCounts).sort(function(a,b){ return bookReviewCounts[b] - bookReviewCounts[a]; })[0];
        var topBook = topBookId ? allBooks.find(function(b){ return String(b.id) === String(topBookId); }) : null;
        var topBookName = topBook ? topBook.title : "—";
        var topBookCount = topBookId ? bookReviewCounts[topBookId] : 0;

        // Genre rows HTML
        var genreRows = genreSummary.slice(0, 8).map(function(g) {
            var pct = allBooks.length > 0 ? Math.round((g.bookCount / allBooks.length) * 100) : 0;
            return '<tr>' +
                '<td style="font-weight:500;">' + esc(g.genre) + '</td>' +
                '<td>' + g.bookCount + '</td>' +
                '<td>' + g.reviewCount + '</td>' +
                '<td><span style="font-weight:600;color:#8b5e46;">' + (g.avgRatingFormatted !== "—" ? g.avgRatingFormatted + " ★" : "—") + '</span></td>' +
                '<td>' +
                    '<div style="background:#f0ebe4;border-radius:4px;height:8px;width:100%;">' +
                        '<div style="background:#8b5e46;height:8px;border-radius:4px;width:' + pct + '%;transition:width 0.6s;"></div>' +
                    '</div>' +
                    '<small style="color:#82786b;font-size:10px;">' + pct + '%</small>' +
                '</td>' +
            '</tr>';
        }).join("");

        // Rating distribution rows HTML
        var maxBucket = Math.max.apply(null, ratingBuckets.concat([1]));
        var ratingRows = ratingBuckets.map(function(count, i) {
            var pct = Math.round((count / maxBucket) * 100);
            return '<tr>' +
                '<td>' + (i+1) + ' star' + (i > 0 ? 's' : '') + '</td>' +
                '<td>' + count + '</td>' +
                '<td style="width:120px;">' +
                    '<div style="background:#f0ebe4;border-radius:4px;height:8px;">' +
                        '<div style="background:#8b5e46;height:8px;border-radius:4px;width:' + pct + '%;transition:width 0.6s;"></div>' +
                    '</div>' +
                '</td>' +
            '</tr>';
        }).reverse().join("");

        existing.innerHTML =
            '<div style="border-top:1px solid #d8d1c5;margin-top:50px;padding-top:40px;">' +
                '<p class="section-label">PHASE 4 — DATA PROCESSING &amp; AGGREGATION</p>' +
                '<h2 style="font-family:\'Playfair Display\',serif;font-weight:400;font-size:32px;margin-bottom:6px;">Shelf <em>Analytics.</em></h2>' +
                '<p style="color:#82786b;margin-bottom:30px;">Computed totals, averages, and filtered summaries across the entire catalog and review dataset.</p>' +

                // Aggregated summary cards row
                '<div class="admin-stats-grid" style="margin-bottom:40px;">' +
                    '<div class="admin-stat-card"><label>Total Books</label><div class="val">' + allBooks.length + '</div></div>' +
                    '<div class="admin-stat-card"><label>Total Reviews</label><div class="val">' + totalReviews + '</div></div>' +
                    '<div class="admin-stat-card"><label>Average Rating</label><div class="val" style="color:#8b5e46;">' + avgRatingDisplay + '</div></div>' +
                    '<div class="admin-stat-card"><label>Genres in Catalog</label><div class="val">' + genreSummary.length + '</div></div>' +
                '</div>' +

                // Secondary summary row
                '<div class="admin-stats-grid" style="margin-bottom:40px;">' +
                    '<div class="admin-stat-card"><label>Catalog Books</label><div class="val">' + catalogBooks.length + '</div></div>' +
                    '<div class="admin-stat-card"><label>User Uploaded</label><div class="val" style="color:#8b5e46;">' + userBooks.length + '</div></div>' +
                    '<div class="admin-stat-card"><label>Top Genre</label><div class="val" style="font-size:18px;color:#8b5e46;">' + esc(topGenre) + '</div></div>' +
                    '<div class="admin-stat-card"><label>Most Reviewed</label><div class="val" style="font-size:14px;color:#3d3730;line-height:1.3;">' + esc(topBookName) + (topBookCount > 0 ? '<small style="display:block;font-size:11px;color:#82786b;margin-top:4px;">' + topBookCount + ' reviews</small>' : '') + '</div></div>' +
                '</div>' +

                // Tables side by side
                '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:40px;">' +

                    // Genre breakdown table
                    '<div>' +
                        '<h3 style="font-family:\'Playfair Display\',serif;font-size:22px;font-weight:400;margin-bottom:16px;">Genre Breakdown</h3>' +
                        '<div class="admin-table-wrap">' +
                            '<table class="admin-table">' +
                                '<thead><tr><th>Genre</th><th>Books</th><th>Reviews</th><th>Avg ★</th><th>Share</th></tr></thead>' +
                                '<tbody>' + (genreRows || '<tr><td colspan="5" style="text-align:center;color:#82786b;padding:20px;">No genre data.</td></tr>') + '</tbody>' +
                            '</table>' +
                        '</div>' +
                    '</div>' +

                    // Rating distribution table
                    '<div>' +
                        '<h3 style="font-family:\'Playfair Display\',serif;font-size:22px;font-weight:400;margin-bottom:16px;">Rating Distribution</h3>' +
                        '<div class="admin-table-wrap">' +
                            '<table class="admin-table">' +
                                '<thead><tr><th>Rating</th><th>Count</th><th>Distribution</th></tr></thead>' +
                                '<tbody>' + (totalReviews > 0 ? ratingRows : '<tr><td colspan="3" style="text-align:center;color:#82786b;padding:20px;">No review data yet.</td></tr>') + '</tbody>' +
                            '</table>' +
                        '</div>' +
                    '</div>' +

                '</div>' +
            '</div>';
    }

    function switchTab(tab) {
        var tabContent = document.getElementById("adminTabContent");
        var tabBooksBtn = document.getElementById("tabBooksBtn");
        var tabReviewsBtn = document.getElementById("tabReviewsBtn");
        var tabUsersBtn = document.getElementById("tabUsersBtn");

        [tabBooksBtn, tabReviewsBtn, tabUsersBtn].forEach(function(b) { if (b) b.classList.remove("active"); });

        if (tab === "books") {
            if (tabBooksBtn) tabBooksBtn.classList.add("active");
            renderBooksTable(tabContent);
        } else if (tab === "reviews") {
            if (tabReviewsBtn) tabReviewsBtn.classList.add("active");
            renderReviewsTable(tabContent);
        } else if (tab === "users") {
            if (tabUsersBtn) tabUsersBtn.classList.add("active");
            renderUsersTable(tabContent);
        }
    }

    // 1. MANAGE BOOKS TABLE
    function renderBooksTable(container) {
        var allBooks = window.getCombinedBooks ? window.getCombinedBooks() : [];
        var userBooks = getUserUploadedBooks(allBooks);

        var rows = allBooks.map(function (b) {
            var isUserAdded = userBooks.some(function (ub) { return String(ub.id) === String(b.id); });
            var sourceBadge = isUserAdded ? '<span class="badge-admin">USER UPLOADED</span>' : '<span style="color:#82786b;">CATALOG</span>';

            return '<tr>' +
                '<td>' + esc(b.title) + ' ' + sourceBadge + '</td>' +
                '<td>' + esc(b.author) + '</td>' +
                '<td>' + esc(b.genre || "Fiction") + '</td>' +
                '<td>' + esc(b.publicationYear || b.year || "—") + '</td>' +
                '<td>' + esc(b.addedBy || (isUserAdded ? "Community Reader" : "Official Catalog")) + '</td>' +
                '<td style="display:flex;gap:8px;">' +
                    '<button class="btn-edit" onclick="window.adminEditBook(\'' + esc(b.id) + '\')">Edit</button>' +
                    '<button class="btn-danger" onclick="window.adminDeleteBook(\'' + esc(b.id) + '\')">Delete</button>' +
                '</td>' +
            '</tr>';
        }).join("");

        container.innerHTML = 
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;">' +
                '<h2 style="font-family:\'Playfair Display\',serif;font-weight:400;font-size:28px;">Shelf Catalog Books (' + allBooks.length + ')</h2>' +
                '<a href="add-book.html" class="button">+ Add New Book</a>' +
            '</div>' +
            '<div class="admin-table-wrap">' +
                '<table class="admin-table">' +
                    '<thead><tr><th>Title</th><th>Author</th><th>Genre</th><th>Year</th><th>Added By</th><th>Actions</th></tr></thead>' +
                    '<tbody>' + rows + '</tbody>' +
                '</table>' +
            '</div>';
    }

    // 2. MODERATE REVIEWS TABLE
    function renderReviewsTable(container) {
        var allReviews = JSON.parse(localStorage.getItem("db_reviews") || "[]");

        if (allReviews.length === 0) {
            container.innerHTML = '<div style="padding:40px;text-align:center;color:#82786b;background:#ffffff;border:1px solid #d8d1c5;">No community reviews to moderate yet.</div>';
            return;
        }

        var rows = allReviews.map(function (r, index) {
            var stars = '★'.repeat(r.rating || 5);
            return '<tr>' +
                '<td><a href="book.html?id=' + encodeURIComponent(r.bookId) + '" style="text-decoration:underline;">' + esc(r.bookTitle) + '</a></td>' +
                '<td>' + esc(r.name) + '</td>' +
                '<td><span style="color:#8b5e46;">' + stars + '</span> (' + r.rating + '/5)</td>' +
                '<td>' + esc(r.date) + '</td>' +
                '<td style="max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">"' + esc(r.text) + '"</td>' +
                '<td>' +
                    '<button class="btn-danger" onclick="window.adminDeleteReview(' + index + ')">Delete Review</button>' +
                '</td>' +
            '</tr>';
        }).join("");

        container.innerHTML = 
            '<div style="margin-bottom:20px;">' +
                '<h2 style="font-family:\'Playfair Display\',serif;font-weight:400;font-size:28px;">Community Reviews (' + allReviews.length + ')</h2>' +
            '</div>' +
            '<div class="admin-table-wrap">' +
                '<table class="admin-table">' +
                    '<thead><tr><th>Book Title</th><th>Reviewer</th><th>Rating</th><th>Date</th><th>Review Text</th><th>Actions</th></tr></thead>' +
                    '<tbody>' + rows + '</tbody>' +
                '</table>' +
            '</div>';
    }

    // 3. MANAGE USERS TABLE
    function renderUsersTable(container) {
        var users = JSON.parse(localStorage.getItem("db_users") || "[]");
        
        // Include default admin
        var allUsers = [{ name: "Platform Admin", email: "admin@hiddenshelf.lit", role: "Administrator", date: "System Account" }];
        users.forEach(function (u) {
            allUsers.push({ name: u.name, email: u.email, role: "Reader", date: "Registered User" });
        });

        var rows = allUsers.map(function (u, index) {
            return '<tr>' +
                '<td>' + esc(u.name) + (u.role === "Administrator" ? ' <span class="badge-admin">ADMIN</span>' : '') + '</td>' +
                '<td>' + esc(u.email) + '</td>' +
                '<td>' + esc(u.role) + '</td>' +
                '<td>' + esc(u.date) + '</td>' +
                '<td>' +
                    (u.role === "Administrator" ? '<span style="color:#82786b;font-size:11px;">System Role</span>' : '<button class="btn-danger" onclick="window.adminDeleteUser(' + (index - 1) + ')">Remove User</button>') +
                '</td>' +
            '</tr>';
        }).join("");

        container.innerHTML = 
            '<div style="margin-bottom:20px;">' +
                '<h2 style="font-family:\'Playfair Display\',serif;font-weight:400;font-size:28px;">Registered Users (' + allUsers.length + ')</h2>' +
            '</div>' +
            '<div class="admin-table-wrap">' +
                '<table class="admin-table">' +
                    '<thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead>' +
                    '<tbody>' + rows + '</tbody>' +
                '</table>' +
            '</div>';
    }

    // Global Admin Operations exposed to window
    window.adminDeleteBook = function (bookId) {
        if (!confirm("Are you sure you want to remove this book from the shelf database?")) return;
        var dbBooks = JSON.parse(localStorage.getItem("db_books") || "[]");
        dbBooks = dbBooks.filter(function (b) { return String(b.id) !== String(bookId); });
        localStorage.setItem("db_books", JSON.stringify(dbBooks));

        // If it was a seed book, remember so it is not re-seeded
        if (bookId === "user-book-stranger" || bookId === "user-book-1984") {
            var deletedSeeds = JSON.parse(localStorage.getItem("db_deleted_seeds") || "[]");
            if (deletedSeeds.indexOf(bookId) === -1) {
                deletedSeeds.push(bookId);
                localStorage.setItem("db_deleted_seeds", JSON.stringify(deletedSeeds));
            }
        }

        // Also remove reviews for that book
        var dbReviews = JSON.parse(localStorage.getItem("db_reviews") || "[]");
        dbReviews = dbReviews.filter(function (r) { return String(r.bookId) !== String(bookId); });
        localStorage.setItem("db_reviews", JSON.stringify(dbReviews));

        alert("Book removed successfully.");
        updateStats();
        switchTab("books");
    };

    window.adminEditBook = function (bookId) {
        var allBooks = window.getCombinedBooks ? window.getCombinedBooks() : [];
        var book = allBooks.find(function (b) { return String(b.id) === String(bookId); });
        if (!book) return;

        document.getElementById("editBookId").value = book.id;
        document.getElementById("editTitle").value = book.title;
        document.getElementById("editAuthor").value = book.author;
        document.getElementById("editGenre").value = book.genre || "Fiction";
        document.getElementById("editYear").value = book.publicationYear || book.year || "";
        document.getElementById("editDescription").value = book.description;

        document.getElementById("editBookModal").classList.remove("hidden");
    };

    function handleBookEditSubmit(e) {
        e.preventDefault();
        var id = document.getElementById("editBookId").value;
        var title = document.getElementById("editTitle").value.trim();
        var author = document.getElementById("editAuthor").value.trim();
        var genre = document.getElementById("editGenre").value.trim();
        var year = document.getElementById("editYear").value;
        var description = document.getElementById("editDescription").value.trim();

        var dbBooks = JSON.parse(localStorage.getItem("db_books") || "[]");
        var foundIndex = dbBooks.findIndex(function (b) { return String(b.id) === String(id); });

        if (foundIndex >= 0) {
            dbBooks[foundIndex].title = title;
            dbBooks[foundIndex].author = author;
            dbBooks[foundIndex].genre = genre;
            dbBooks[foundIndex].publicationYear = Number(year);
            dbBooks[foundIndex].description = description;
            localStorage.setItem("db_books", JSON.stringify(dbBooks));
        }

        document.getElementById("editBookModal").classList.add("hidden");
        alert("Book updated successfully!");
        updateStats();
        switchTab("books");
    }

    window.adminDeleteReview = function (index) {
        if (!confirm("Are you sure you want to delete this community review?")) return;
        var dbReviews = JSON.parse(localStorage.getItem("db_reviews") || "[]");
        dbReviews.splice(index, 1);
        localStorage.setItem("db_reviews", JSON.stringify(dbReviews));

        alert("Review deleted successfully.");
        updateStats();
        switchTab("reviews");
    };

    window.adminDeleteUser = function (index) {
        if (!confirm("Are you sure you want to remove this user account?")) return;
        var dbUsers = JSON.parse(localStorage.getItem("db_users") || "[]");
        dbUsers.splice(index, 1);
        localStorage.setItem("db_users", JSON.stringify(dbUsers));

        alert("User account removed.");
        updateStats();
        switchTab("users");
    };

    // Auto-update dashboard when books or reviews are added across tabs/windows
    window.addEventListener("shelfBookAdded", function () {
        updateStats();
        var tabContent = document.getElementById("adminTabContent");
        var tabBooksBtn = document.getElementById("tabBooksBtn");
        if (tabBooksBtn && tabBooksBtn.classList.contains("active") && tabContent) {
            renderBooksTable(tabContent);
        }
    });

    window.addEventListener("storage", function (e) {
        if (e.key === "db_books" || e.key === "db_reviews") {
            updateStats();
            var tabContent = document.getElementById("adminTabContent");
            var tabBooksBtn = document.getElementById("tabBooksBtn");
            if (tabBooksBtn && tabBooksBtn.classList.contains("active") && tabContent) {
                renderBooksTable(tabContent);
            }
        }
    });

})();
