/**
 * THE HIDDEN SHELF - Core JavaScript Application
 * Typography: DM Sans & Playfair Display
 * Phase 4: Dynamic Genre Filtering, Review Counts, Aggregated Analytics & Hidden Gems
 */

(function () {
  // Ensure default user uploaded books ("The Stranger" and "1984") exist
  (function seedDefaultUserBooks() {
    try {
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
    } catch (_) {}
  })();

  // Store catalog books
  let allBooks = [];
  let databaseCatalogLoaded = false;

  // Helper to escape HTML strings safely against XSS
  function esc(t) {
    return String(t || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Helper to load combined books (Built-in + LocalStorage DB)
  window.getCombinedBooks = function () {
    const dbBooks = JSON.parse(localStorage.getItem("db_books") || "[]");
    // Merge catalog books with user-added books, avoiding duplicates by ID
    const catalogIds = new Set(allBooks.map(b => String(b.id)));
    const uniqueDbBooks = dbBooks.filter(b => !catalogIds.has(String(b.id)));
    return [...allBooks, ...uniqueDbBooks];
  };

  // Helper to retrieve community reviews from localStorage
  function getStoredReviews() {
    try {
      return JSON.parse(localStorage.getItem("db_reviews") || "[]");
    } catch (_) {
      return [];
    }
  }

  // Helper to get all reviews for a book (bundled in books.json + submitted in localStorage)
  function getBookReviews(book, storedReviews) {
    if (!book) return [];
    const dbReviews = storedReviews || getStoredReviews();
    const bundled = Array.isArray(book.reviews) ? book.reviews : [];
    const userReviews = dbReviews.filter(r => String(r.bookId) === String(book.id));
    return [...bundled, ...userReviews];
  }

  // Calculate review counts and average rating for a book dynamically
  function getBookStats(book, storedReviews) {
    const reviews = getBookReviews(book, storedReviews);
    let validRatingSum = 0;
    let validReviewCount = 0;

    reviews.forEach(r => {
      const rating = Number(r.rating);
      if (!isNaN(rating) && rating >= 1 && rating <= 5) {
        validRatingSum += rating;
        validReviewCount++;
      }
    });

    const avgRating = validReviewCount > 0 ? (validRatingSum / validReviewCount) : null;
    return {
      reviewCount: validReviewCount,
      avgRating: avgRating,
      ratingFormatted: avgRating !== null ? avgRating.toFixed(1) : null,
      reviews: reviews
    };
  }

  // Calculate aggregated statistics across catalog and actual reviews
  function calculateAggregatedStats(books, storedReviews) {
    const list = books || window.getCombinedBooks();
    const dbReviews = storedReviews || getStoredReviews();

    let totalReviews = 0;
    let totalRatingSum = 0;
    const genreMap = {};

    list.forEach(book => {
      const genre = (book.genre || "Fiction").trim();
      if (!genreMap[genre]) {
        genreMap[genre] = {
          genre: genre,
          booksCount: 0,
          reviewCount: 0,
          ratingSum: 0
        };
      }
      genreMap[genre].booksCount++;

      const bStats = getBookStats(book, dbReviews);
      bStats.reviews.forEach(r => {
        const rating = Number(r.rating);
        if (!isNaN(rating) && rating >= 1 && rating <= 5) {
          totalReviews++;
          totalRatingSum += rating;
          genreMap[genre].reviewCount++;
          genreMap[genre].ratingSum += rating;
        }
      });
    });

    const overallAverage = totalReviews > 0 ? (totalRatingSum / totalReviews) : null;
    const overallAverageFormatted = overallAverage !== null ? overallAverage.toFixed(1) : "—";

    const genreStats = Object.values(genreMap).map(g => {
      const avg = g.reviewCount > 0 ? (g.ratingSum / g.reviewCount) : null;
      return {
        genre: g.genre,
        booksCount: g.booksCount,
        reviewCount: g.reviewCount,
        avgRating: avg,
        avgRatingFormatted: avg !== null ? avg.toFixed(1) : "—"
      };
    }).sort((a, b) => a.genre.localeCompare(b.genre));

    return {
      totalBooks: list.length,
      totalReviews: totalReviews,
      overallAverage: overallAverage,
      overallAverageFormatted: overallAverageFormatted,
      genreStats: genreStats
    };
  }

  // Programmatically identify Hidden Gems: avgRating >= 4.0, reviews <= 5, and reviews >= 1
  function getHiddenGems(books, storedReviews) {
    const list = books || window.getCombinedBooks();
    const dbReviews = storedReviews || getStoredReviews();

    return list.filter(book => {
      const stats = getBookStats(book, dbReviews);
      return stats.avgRating !== null &&
             stats.avgRating >= 4.0 &&
             stats.reviewCount <= 5 &&
             stats.reviewCount >= 1;
    }).map(book => {
      return {
        ...book,
        computedStats: getBookStats(book, dbReviews)
      };
    });
  }

  // Render individual book card with review counts and average rating
  function renderBookCard(book, isGem) {
    const stats = book.computedStats || getBookStats(book);
    const coverContent = book.coverUrl
      ? `<img src="${esc(book.coverUrl)}" alt="${esc(book.title)} cover" onerror="this.parentNode.innerHTML='<div class=\\'book-cover-text-fallback\\'><h3>${esc(book.title)}</h3><p>${esc(book.author)}</p></div>';" />`
      : `<div class="book-cover-text-fallback"><h3>${esc(book.title)}</h3><p>${esc(book.author)}</p></div>`;

    const hasRating = stats.avgRating !== null;
    const roundedStars = hasRating ? Math.round(stats.avgRating) : (book.rating ? Math.round(book.rating) : 0);
    const stars = roundedStars > 0 ? '★'.repeat(roundedStars) + '☆'.repeat(5 - roundedStars) : "";
    const ratingDisplay = hasRating
      ? `${stars} (${stats.ratingFormatted})`
      : (book.rating ? `${stars} (${book.rating})` : "No ratings yet");
    const reviewCountDisplay = stats.reviewCount === 1 ? "1 review" : `${stats.reviewCount} reviews`;
    const gemBadge = isGem ? `<span class="badge-gem">✦ HIDDEN GEM</span>` : "";

    return `
      <article class="book-card">
        <a href="book.html?id=${encodeURIComponent(book.id)}">
          <div class="book-card-cover-wrap">
            ${coverContent}
          </div>
          <div class="book-card-info">
            ${gemBadge}
            <span class="badge-genre">${esc((book.genre || "Fiction").toUpperCase())}</span>
            <h3>${esc(book.title)}</h3>
            <p>by ${esc(book.author)}</p>
            <div class="book-card-meta">
              <span>${ratingDisplay}</span>
              <span>${reviewCountDisplay}</span>
            </div>
          </div>
        </a>
      </article>
    `;
  }

  // Load books data from data/books.json or server API
  async function loadBooks() {
    try {
      const resp = await fetch("api/books");
      if (!resp.ok) throw new Error("Catalog API unavailable");
      allBooks = await resp.json();
      databaseCatalogLoaded = true;
    } catch (e) {
      console.warn("Could not load PostgreSQL catalog; showing bundled catalog", e);
      try {
        const resp = await fetch("data/books.json");
        if (resp.ok) allBooks = await resp.json();
      } catch (fallbackError) { console.warn("Could not load the bundled catalog", fallbackError); }
    }
    initPage();
    // Signal that the catalog has finished loading so admin.js and other consumers
    // can reliably read getCombinedBooks() without polling.
    window.dispatchEvent(new CustomEvent("shelfCatalogLoaded", { detail: { bookCount: allBooks.length } }));
    if (window.HiddenShelf) window.HiddenShelf.catalogReady = true;
  }

  // Initialize Homepage Genre Filtering (index.html)
  function initHomeGenreFilter() {
    const filterContainer = document.getElementById("homeGenreFilter");
    const grid = document.getElementById("homeBooksGrid");
    if (!filterContainer || !grid) return;

    const books = window.getCombinedBooks();
    const uniqueGenres = [...new Set(books.map(b => b.genre).filter(Boolean))].sort();
    const genres = ["All", ...uniqueGenres];
    let selectedGenre = "All";

    function updateActiveState() {
      filterContainer.querySelectorAll("button").forEach(btn => {
        if (btn.getAttribute("data-genre") === selectedGenre) {
          btn.classList.add("active");
        } else {
          btn.classList.remove("active");
        }
      });
    }

    function renderFilteredGrid() {
      updateActiveState();
      const filtered = selectedGenre === "All"
        ? books
        : books.filter(b => b.genre === selectedGenre);

      if (filtered.length === 0) {
        grid.innerHTML = `<div style="grid-column: 1/-1; text-align:center; padding: 60px 0; color: #82786b;">
          No books found in this genre.
        </div>`;
      } else {
        grid.innerHTML = filtered.map(b => renderBookCard(b, false)).join("");
      }
    }

    filterContainer.innerHTML = genres.map(g => {
      const label = g === "All" ? "All Books" : g;
      const isActive = g === selectedGenre ? "active" : "";
      return `<button type="button" class="genre-btn ${isActive}" data-genre="${esc(g)}">${esc(label)}</button>`;
    }).join("");

    filterContainer.querySelectorAll("button").forEach(btn => {
      btn.addEventListener("click", () => {
        selectedGenre = btn.getAttribute("data-genre");
        renderFilteredGrid();
      });
    });

    renderFilteredGrid();
  }

  // Initialize Catalog & Discover page filtering (discover.html)
  function initCatalog() {
    // If on homepage, let initHomeGenreFilter handle homeBooksGrid
    if (document.getElementById("homeGenreFilter")) {
      initHomeGenreFilter();
    }

    const grid = document.getElementById("catalogGrid");
    const countBadge = document.getElementById("resultsCountBadge");
    const searchInput = document.getElementById("searchInput");
    const genreFilter = document.getElementById("genreFilter");
    const countryFilter = document.getElementById("countryFilter");
    const sortSelect = document.getElementById("sortSelect");

    if (!grid) return;

    const allCurrentBooks = window.getCombinedBooks();

    if (genreFilter) {
      const selectedGenre = genreFilter.value;
      const genres = [...new Set(allCurrentBooks.map(book => book.genre).filter(Boolean))].sort();
      genreFilter.innerHTML = '<option value="">All Genres</option>' +
        genres.map(genre => `<option value="${esc(genre)}">${esc(genre)}</option>`).join("");
      genreFilter.value = selectedGenre;
    }
    if (countryFilter) {
      const selectedCountry = countryFilter.value;
      const countries = [...new Set(allCurrentBooks.map(book => book.country).filter(Boolean))].sort();
      countryFilter.innerHTML = '<option value="">All Countries</option>' +
        countries.map(country => `<option value="${esc(country)}">${esc(country)}</option>`).join("");
      countryFilter.value = selectedCountry;
    }

    let renderVersion = 0;
    async function render() {
      const version = ++renderVersion;
      const q = searchInput ? searchInput.value.trim() : "";
      const genre = genreFilter ? genreFilter.value : "";
      const country = countryFilter ? countryFilter.value : "";
      const sort = sortSelect ? sortSelect.value : "rating";
      let books;
      try {
        const params = new URLSearchParams();
        if (q) params.set("search", q);
        if (genre) params.set("genre", genre);
        if (country) params.set("country", country);
        const response = await fetch("api/books?" + params.toString());
        if (!response.ok) throw new Error("Catalog query failed");
        books = await response.json();
      } catch (_) {
        books = window.getCombinedBooks().filter(b => {
          const textMatch = !q || [b.title, b.author].some(value => String(value || "").toLowerCase().includes(q.toLowerCase()));
          return textMatch && (!genre || b.genre === genre) && (!country || b.country === country);
        });
      }
      if (version !== renderVersion) return;

      const storedReviews = getStoredReviews();
      books.forEach(b => {
        b.computedStats = getBookStats(b, storedReviews);
      });

      if (sort === "rating") {
        books.sort((a, b) => {
          const ratingA = a.computedStats.avgRating !== null ? a.computedStats.avgRating : (a.rating || 0);
          const ratingB = b.computedStats.avgRating !== null ? b.computedStats.avgRating : (b.rating || 0);
          return ratingB - ratingA;
        });
      } else if (sort === "reviews") {
        books.sort((a, b) => b.computedStats.reviewCount - a.computedStats.reviewCount);
      } else if (sort === "newest") {
        books.sort((a, b) => (b.publicationYear || 0) - (a.publicationYear || 0));
      }

      if (countBadge) {
        const agg = calculateAggregatedStats(allCurrentBooks, storedReviews);
        countBadge.textContent = `${books.length} Books Cataloged · ${agg.totalReviews} Total Reviews`;
      }

      if (books.length === 0) {
        grid.innerHTML = `<div style="grid-column: 1/-1; text-align:center; padding: 60px 0; color: var(--text-muted);">
          No books matching your filter criteria were found.
        </div>`;
        return;
      }

      grid.innerHTML = books.map(b => renderBookCard(b, false)).join("");
    }

    if (searchInput) searchInput.addEventListener("input", render);
    if (genreFilter) genreFilter.addEventListener("change", render);
    if (countryFilter) countryFilter.addEventListener("change", render);
    if (sortSelect) sortSelect.addEventListener("change", render);

    const filterToggleBtn = document.getElementById("filterToggleBtn");
    const filterDrawer = document.getElementById("filterDrawer");
    if (filterToggleBtn && filterDrawer) {
      filterToggleBtn.addEventListener("click", () => {
        filterDrawer.classList.toggle("hidden");
      });
    }

    render();
  }

  // Initialize Hidden Gems Section (Requirement 4)
  function initHiddenGems() {
    const homeGemsGrid = document.getElementById("homeHiddenGemsGrid");
    const pageGemsGrid = document.getElementById("hiddenGemsGrid");
    const countBadge = document.getElementById("gemsCountBadge");

    if (!homeGemsGrid && !pageGemsGrid) return;

    const books = window.getCombinedBooks();
    const storedReviews = getStoredReviews();
    const gems = getHiddenGems(books, storedReviews);

    if (countBadge) {
      countBadge.textContent = `${gems.length} Hidden Gem${gems.length === 1 ? '' : 's'} Identified`;
    }

    const htmlContent = gems.length === 0
      ? `<div style="grid-column: 1/-1; text-align:center; padding: 60px 0; color: #82786b;">
          No books currently meet the Hidden Gems criteria (average rating &ge; 4.0 ★ with 1 to 5 reviews).
        </div>`
      : gems.map(g => renderBookCard(g, true)).join("");

    if (homeGemsGrid) {
      homeGemsGrid.innerHTML = htmlContent;
    }
    if (pageGemsGrid) {
      pageGemsGrid.innerHTML = htmlContent;
    }
  }

  // Initialize Minimalist Analytics Section (Requirement 3)
  function initAnalytics() {
    const statsGrid = document.getElementById("homeAnalyticsStatsGrid");
    const tableBody = document.getElementById("homeGenreStatsTableBody");
    if (!statsGrid && !tableBody) return;

    const books = window.getCombinedBooks();
    const storedReviews = getStoredReviews();
    const stats = calculateAggregatedStats(books, storedReviews);

    if (statsGrid) {
      statsGrid.innerHTML = `
        <div class="admin-stat-card">
          <label>Overall Average Rating</label>
          <div class="val">${esc(stats.overallAverageFormatted)} <span style="font-size:16px;font-family:'DM Sans',sans-serif;color:#82786b;">/ 5.0</span></div>
        </div>
        <div class="admin-stat-card">
          <label>Total Community Reviews</label>
          <div class="val">${stats.totalReviews}</div>
        </div>
        <div class="admin-stat-card">
          <label>Books in Catalog</label>
          <div class="val">${stats.totalBooks}</div>
        </div>
        <div class="admin-stat-card">
          <label>Genres Represented</label>
          <div class="val">${stats.genreStats.length}</div>
        </div>
      `;
    }

    if (tableBody) {
      if (stats.genreStats.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:#82786b;padding:30px;">No genre data available.</td></tr>`;
      } else {
        tableBody.innerHTML = stats.genreStats.map(g => `
          <tr>
            <td style="font-weight:500;">${esc(g.genre)}</td>
            <td>${g.booksCount} ${g.booksCount === 1 ? 'book' : 'books'}</td>
            <td>${g.reviewCount} ${g.reviewCount === 1 ? 'review' : 'reviews'}</td>
            <td>
              <span style="font-weight:600;color:#8b5e46;">${g.avgRatingFormatted !== "—" ? `${g.avgRatingFormatted} ★` : "—"}</span>
            </td>
          </tr>
        `).join("");
      }
    }
  }

  // Initialize Review form logic (review.html)
  function initReviewForm() {
    const form = document.getElementById("reviewSubmissionForm");
    const bookSelect = document.getElementById("reviewBookSelect");
    const ratingPicker = document.getElementById("starRatingPicker");
    const ratingInput = document.getElementById("reviewRatingInput");
    const alertBox = document.getElementById("formErrorAlert");

    if (!form) return;

    const books = window.getCombinedBooks();
    const params = new URLSearchParams(window.location.search);
    const prefillBookId = params.get("bookId") || params.get("id");
    const prefillTitle = params.get("title");
    const prefillAuthor = params.get("author");

    if (bookSelect) {
      bookSelect.innerHTML = `<option value="">-- Select a Book --</option>` +
        books.map(b => `<option value="${b.id}">${esc(b.title)} (by ${esc(b.author)})</option>`).join("");

      if (prefillBookId) {
        bookSelect.value = prefillBookId;
      } else if (prefillTitle) {
        const found = books.find(b => b.title.toLowerCase() === prefillTitle.toLowerCase());
        if (found) bookSelect.value = found.id;
      }
    }

    // Auto fill reviewer name if logged in
    const currentUser = window.getCurrentUser ? window.getCurrentUser() : null;
    const nameField = document.getElementById("reviewerName");
    if (nameField && currentUser && currentUser.name) {
      nameField.value = currentUser.name;
    }

    const draftKey = "draft_review_submission";
    const draft = JSON.parse(sessionStorage.getItem(draftKey) || "null");
    if (draft) {
      if (bookSelect && draft.bookId) bookSelect.value = draft.bookId;
      if (nameField && draft.name) nameField.value = draft.name;
      if (document.getElementById("reviewComment")) {
        document.getElementById("reviewComment").value = draft.text || "";
      }
      if (document.getElementById("recommendToggle")) {
        document.getElementById("recommendToggle").checked = !!draft.recommend;
      }
    }

    if (ratingPicker && ratingInput) {
      const stars = ratingPicker.querySelectorAll(".star");
      function setRating(value) {
        ratingInput.value = value;
        stars.forEach(s => {
          if (Number(s.getAttribute("data-val")) <= Number(value)) s.classList.add("active");
          else s.classList.remove("active");
        });
      }
      stars.forEach(star => {
        star.addEventListener("click", () => {
          setRating(star.getAttribute("data-val"));
          saveDraft();
        });
      });
      if (draft && draft.rating) setRating(draft.rating);
    }

    function saveDraft() {
      sessionStorage.setItem(draftKey, JSON.stringify({
        bookId: bookSelect ? bookSelect.value : "",
        name: nameField ? nameField.value : "",
        rating: ratingInput ? ratingInput.value : "0",
        text: document.getElementById("reviewComment") ? document.getElementById("reviewComment").value : "",
        recommend: document.getElementById("recommendToggle") ? document.getElementById("recommendToggle").checked : true
      }));
    }
    form.addEventListener("input", saveDraft);
    form.addEventListener("change", saveDraft);

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const selectedBookId = bookSelect ? bookSelect.value : "";
      const reviewerName = nameField ? nameField.value.trim() : "";
      const ratingVal = ratingInput ? ratingInput.value : "0";
      const commentVal = document.getElementById("reviewComment") ? document.getElementById("reviewComment").value.trim() : "";
      const recommend = document.getElementById("recommendToggle") ? document.getElementById("recommendToggle").checked : true;

      const numRating = Number(ratingVal);
      if (!selectedBookId || !reviewerName || isNaN(numRating) || numRating < 1 || numRating > 5 || commentVal.length < 15) {
        if (alertBox) {
          alertBox.style.display = "block";
          alertBox.style.color = "var(--accent-error, #a34d3d)";
          alertBox.textContent = "Please select a book, enter your name, select a rating from 1 to 5 stars, and write at least 15 characters of review text.";
        } else {
          alert("Please complete all required fields properly.");
        }
        return;
      }

      const book = books.find(b => String(b.id) === String(selectedBookId)) || { id: selectedBookId, title: prefillTitle || "Book Review", author: prefillAuthor || "" };

      // Save to localStorage reviews store
      const newReview = {
        id: "rev-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
        bookId: String(book.id),
        bookTitle: book.title,
        bookAuthor: book.author,
        name: reviewerName,
        userEmail: currentUser ? currentUser.email : "",
        rating: numRating,
        date: new Date().toISOString().split("T")[0],
        text: commentVal,
        recommend: recommend
      };

      const dbReviews = getStoredReviews();
      dbReviews.push(newReview);
      localStorage.setItem("db_reviews", JSON.stringify(dbReviews));

      sessionStorage.removeItem(draftKey);

      // Trigger recalculation of all affected statistics
      window.dispatchEvent(new CustomEvent("shelfReviewAdded", { detail: newReview }));

      // Also attempt backend POST if servlet is reachable, but handle offline gracefully
      const submitButton = form.querySelector('[type="submit"]');
      if (submitButton) submitButton.disabled = true;

      fetch("api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newReview)
      }).catch(err => {
        console.warn("Backend API not reachable; saved locally in db_reviews", err);
      }).finally(() => {
        if (alertBox) {
          alertBox.style.display = "block";
          alertBox.style.color = "#3b6e4c";
          alertBox.textContent = "Review published successfully! Recalculating shelf statistics…";
        }
        setTimeout(() => {
          window.location.href = `book.html?id=${encodeURIComponent(book.id)}`;
        }, 600);
      });
    });
  }

  // Initialize My Reviews & Uploaded Books page (my-reviews.html)
  function initMyReviews() {
    const reviewsContainer = document.getElementById("myReviewsContainer");
    const booksContainer = document.getElementById("myBooksContainer");
    if (!reviewsContainer && !booksContainer) return;

    const user = window.getCurrentUser ? window.getCurrentUser() : null;
    const allReviews = getStoredReviews();
    const allBooks = window.getCombinedBooks ? window.getCombinedBooks() : [];
    const dbBooks = JSON.parse(localStorage.getItem("db_books") || "[]");

    const userEmail = user && user.email ? user.email.toLowerCase() : "";
    const userName = user && user.name ? user.name.toLowerCase() : "";

    // 1. Filter Reviews written by this user (or all local reviews if guest/testing)
    let myReviews = [];
    if (user) {
      myReviews = allReviews.filter(r => {
        if (r.userEmail && userEmail && r.userEmail.toLowerCase() === userEmail) return true;
        if (r.name && userName && r.name.toLowerCase() === userName) return true;
        return false;
      });
      // Fallback: If no match by strict email/name for admin/demo user, include community reviews
      if (myReviews.length === 0 && allReviews.length > 0 && user.isAdmin) {
        myReviews = allReviews;
      }
    } else {
      myReviews = allReviews;
    }
    myReviews.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));

    // 2. Filter Books uploaded by this user (or all user-uploaded books if guest/testing)
    let myBooks = [];
    if (user) {
      myBooks = dbBooks.filter(b => {
        if (b.addedBy && userName && b.addedBy.toLowerCase() === userName) return true;
        if (b.isUserAdded) return true;
        return false;
      });
      if (myBooks.length === 0 && dbBooks.length > 0 && user.isAdmin) {
        myBooks = dbBooks;
      }
    } else {
      myBooks = dbBooks;
    }

    // 3. Render Guest Notice if not logged in
    const guestNotice = document.getElementById("guestArchiveNotice");
    if (guestNotice) {
      if (!user) {
        guestNotice.innerHTML = `
          <div class="guest-banner">
            <div>
              <strong style="font-family:'Playfair Display',serif; font-size:16px; color:#292824; display:block; margin-bottom:4px;">Viewing Local Browser Contributions</strong>
              <p>You are viewing reviews and books saved in this browser. <a href="login.html" style="text-decoration:underline; font-weight:600; color:#8b5e46;">Log in</a> or <a href="signup.html" style="text-decoration:underline; font-weight:600; color:#8b5e46;">sign up</a> to link them permanently to your personal profile.</p>
            </div>
            <div style="display:flex; gap:10px;">
              <a href="login.html" class="button" style="padding:8px 16px; font-size:10px;">Log In</a>
              <a href="signup.html" class="button-secondary" style="padding:8px 16px; font-size:10px; border:1px solid #292824; color:#292824;">Sign Up</a>
            </div>
          </div>
        `;
      } else {
        guestNotice.innerHTML = `
          <div class="guest-banner" style="border-left-color:#3b6e4c;">
            <div>
              <strong style="font-family:'Playfair Display',serif; font-size:16px; color:#292824; display:block; margin-bottom:4px;">Signed in as ${esc(user.name)}</strong>
              <p>All contributions below are tied to your reader profile (${esc(user.email)}).</p>
            </div>
            <a href="add-book.html" class="button" style="padding:8px 16px; font-size:10px;">+ Add Another Book</a>
          </div>
        `;
      }
    }

    // 4. Calculate User Specific Stats
    let totalRatingSum = 0;
    let validRatingsCount = 0;
    let recommendCount = 0;
    myReviews.forEach(r => {
      const num = Number(r.rating);
      if (!isNaN(num) && num >= 1 && num <= 5) {
        totalRatingSum += num;
        validRatingsCount++;
      }
      if (r.recommend) recommendCount++;
    });
    const avgRatingGiven = validRatingsCount > 0 ? (totalRatingSum / validRatingsCount).toFixed(1) : "—";

    // 5. Render Stat Cards
    const statsGrid = document.getElementById("myArchiveStatsGrid");
    if (statsGrid) {
      statsGrid.innerHTML = `
        <div class="admin-stat-card">
          <label>Reviews Written</label>
          <div class="val" style="color:#8b5e46;">${myReviews.length}</div>
        </div>
        <div class="admin-stat-card">
          <label>Books Uploaded</label>
          <div class="val" style="color:#8b5e46;">${myBooks.length}</div>
        </div>
        <div class="admin-stat-card">
          <label>Average Rating Given</label>
          <div class="val">${avgRatingGiven !== "—" ? `${avgRatingGiven} <span style="font-size:16px;font-family:'DM Sans',sans-serif;color:#82786b;">/ 5.0</span>` : "—"}</div>
        </div>
        <div class="admin-stat-card">
          <label>Recommended Books</label>
          <div class="val">${recommendCount}</div>
        </div>
      `;
    }

    // 6. Update Tab Badges
    const reviewsBadge = document.getElementById("myReviewsBadge");
    const booksBadge = document.getElementById("myBooksBadge");
    if (reviewsBadge) reviewsBadge.textContent = myReviews.length;
    if (booksBadge) booksBadge.textContent = myBooks.length;

    // 7. Render Reviews Tab Panel
    if (reviewsContainer) {
      if (myReviews.length === 0) {
        reviewsContainer.innerHTML = `
          <div style="text-align: center; padding: 70px 20px; background: #ffffff; border: 1px solid #d8d1c5; box-shadow: 4px 4px 0 #d5cdbf;">
            <p style="font-size: 26px; font-family: 'Playfair Display', serif; margin-bottom: 8px;">No reviews published yet.</p>
            <p style="color: #706a61; max-width: 460px; margin: 0 auto 25px; font-size: 14px; line-height: 1.6;">Share your honest critique and thoughts on a book you've read to help fellow readers discover worth-reading stories.</p>
            <a href="review.html" class="button">Write Your First Review →</a>
          </div>
        `;
      } else {
        reviewsContainer.innerHTML = myReviews.map(r => {
          const ratingNum = Math.round(Number(r.rating) || 5);
          const stars = '★'.repeat(ratingNum) + '☆'.repeat(5 - ratingNum);
          return `
            <article class="review-card" style="background:#ffffff; border:1px solid #d8d1c5; padding:26px 30px; margin-bottom:24px; box-shadow:6px 6px 0 #d5cdbf;">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:14px; flex-wrap:wrap; gap:12px;">
                <div>
                  <div class="stars" style="font-size:16px; color:#8b5e46; margin-bottom:6px;">${stars} <span style="color:#292824; font-size:13px; font-weight:600; margin-left:4px;">(${r.rating}/5)</span></div>
                  <h3 style="font-family:'Playfair Display',serif; font-size:22px; margin:0 0 4px;">
                    <a href="book.html?id=${encodeURIComponent(r.bookId)}" style="text-decoration:underline;">${esc(r.bookTitle || "Book Review")}</a>
                  </h3>
                  <p style="font-size:12px; color:#82786b; text-transform:uppercase; letter-spacing:1px; margin:0;">by ${esc(r.bookAuthor || "Author")}</p>
                </div>
                ${r.recommend ? '<span class="badge-gem" style="margin:0;">✦ RECOMMENDED</span>' : ''}
              </div>
              <p style="font-size:15px; line-height:1.7; color:#292824; font-style:italic; margin-bottom:18px;">"${esc(r.text)}"</p>
              <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid #ede8df; padding-top:14px; font-size:11px; color:#82786b; flex-wrap:wrap; gap:10px;">
                <span>Review submitted by <strong>${esc(r.name || (user ? user.name : "You"))}</strong> · ${esc(r.date || "Recent")}</span>
                <div style="display:flex; gap:10px;">
                  <a href="book.html?id=${encodeURIComponent(r.bookId)}" class="button" style="padding:6px 14px; font-size:10px;">View Book Page →</a>
                  <a href="review.html?bookId=${encodeURIComponent(r.bookId)}" class="button-secondary" style="padding:6px 14px; font-size:10px; border:1px solid #292824; color:#292824;">Edit / Re-review</a>
                </div>
              </div>
            </article>
          `;
        }).join("");
      }
    }

    // 8. Render Books Tab Panel
    if (booksContainer) {
      if (myBooks.length === 0) {
        booksContainer.innerHTML = `
          <div style="text-align: center; padding: 70px 20px; background: #ffffff; border: 1px solid #d8d1c5; box-shadow: 4px 4px 0 #d5cdbf;">
            <p style="font-size: 26px; font-family: 'Playfair Display', serif; margin-bottom: 8px;">No books uploaded yet.</p>
            <p style="color: #706a61; max-width: 460px; margin: 0 auto 25px; font-size: 14px; line-height: 1.6;">Know an overlooked masterpiece or translated treasure that belongs on The Hidden Shelf? Add it to the archive now.</p>
            <a href="add-book.html" class="button">+ Put a Book on the Shelf →</a>
          </div>
        `;
      } else {
        booksContainer.innerHTML = myBooks.map(b => {
          const stats = window.HiddenShelf && window.HiddenShelf.getBookStats ? window.HiddenShelf.getBookStats(b) : null;
          const displayRating = stats && stats.ratingFormatted ? `${stats.ratingFormatted} ★` : (b.rating ? `${b.rating} ★` : "No ratings");
          const displayReviews = stats ? stats.reviewCount : (b.reviewCount || 0);

          return `
            <article class="review-card" style="background:#ffffff; border:1px solid #d8d1c5; padding:26px 30px; margin-bottom:24px; box-shadow:6px 6px 0 #d5cdbf;">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:16px;">
                <div style="flex:1; min-width:260px;">
                  <span class="badge-genre">${esc((b.genre || "Fiction").toUpperCase())}</span>
                  <h3 style="font-family:'Playfair Display',serif; font-size:24px; margin:4px 0 6px;">
                    <a href="book.html?id=${encodeURIComponent(b.id)}" style="text-decoration:underline;">${esc(b.title)}</a>
                  </h3>
                  <p style="font-size:13px; color:#706a61; margin-bottom:12px;">by <strong>${esc(b.author)}</strong> · Year: ${esc(b.publicationYear || b.year || "—")} · Country: ${esc(b.country || "Translated")}</p>
                  <p style="font-size:14px; line-height:1.6; color:#3d3730; margin-bottom:16px;">${esc(b.description)}</p>
                  <div style="display:flex; gap:15px; align-items:center; font-size:11px; color:#82786b; text-transform:uppercase; letter-spacing:1px; flex-wrap:wrap;">
                    <span>Added by: <strong>${esc(b.addedBy || (user ? user.name : "Community Reader"))}</strong></span>
                    <span>·</span>
                    <span>Average: <strong>${displayRating}</strong></span>
                    <span>·</span>
                    <span>${displayReviews} review${displayReviews === 1 ? '' : 's'}</span>
                  </div>
                </div>
                <div style="display:flex; flex-direction:column; gap:10px; align-self:center; min-width:140px;">
                  <a href="book.html?id=${encodeURIComponent(b.id)}" class="button" style="text-align:center; padding:10px 18px; font-size:10px;">View Book Page →</a>
                  <a href="review.html?bookId=${encodeURIComponent(b.id)}&title=${encodeURIComponent(b.title)}&author=${encodeURIComponent(b.author)}" class="button-secondary" style="text-align:center; padding:8px 18px; font-size:10px; border:1px solid #292824; color:#292824;">Write a Review</a>
                </div>
              </div>
            </article>
          `;
        }).join("");
      }
    }

    // 9. Tab Switching Logic
    const tabReviewsBtn = document.getElementById("tabMyReviewsBtn");
    const tabBooksBtn = document.getElementById("tabMyBooksBtn");

    if (tabReviewsBtn && tabBooksBtn && reviewsContainer && booksContainer) {
      tabReviewsBtn.onclick = function () {
        tabReviewsBtn.classList.add("active");
        tabBooksBtn.classList.remove("active");
        reviewsContainer.style.display = "block";
        booksContainer.style.display = "none";
      };
      tabBooksBtn.onclick = function () {
        tabBooksBtn.classList.add("active");
        tabReviewsBtn.classList.remove("active");
        booksContainer.style.display = "block";
        reviewsContainer.style.display = "none";
      };
    }
  }

  // Initialize Literary Insights page (insights.html)
  function initInsights() {
    const statsContainer = document.getElementById("insightsStatsGrid");
    if (!statsContainer) return;

    const books = window.getCombinedBooks();
    const storedReviews = getStoredReviews();
    const aggStats = calculateAggregatedStats(books, storedReviews);

    statsContainer.classList.add("admin-stats-grid");
    statsContainer.innerHTML = [
      ["Books in catalog", aggStats.totalBooks],
      ["Community reviews", aggStats.totalReviews],
      ["Average review rating", aggStats.overallAverage !== null ? aggStats.overallAverageFormatted + " / 5.0" : "No ratings yet"],
      ["Genres represented", aggStats.genreStats.length]
    ].map(item => `<div class="admin-stat-card"><label>${esc(item[0])}</label><div class="val">${esc(item[1])}</div></div>`).join("");

    const genreTarget = document.getElementById("genreChartContainer");
    if (genreTarget) {
      genreTarget.innerHTML = aggStats.genreStats.length
        ? `<table class="admin-table">
            <thead>
              <tr>
                <th>Genre</th>
                <th>Books</th>
                <th>Reviews</th>
                <th>Average Rating</th>
              </tr>
            </thead>
            <tbody>
              ${aggStats.genreStats.map(row => `
                <tr>
                  <td>${esc(row.genre)}</td>
                  <td>${row.booksCount}</td>
                  <td>${row.reviewCount}</td>
                  <td><span style="font-weight:600;color:#8b5e46;">${row.avgRatingFormatted !== "—" ? row.avgRatingFormatted + " ★" : "—"}</span></td>
                </tr>
              `).join("")}
            </tbody>
          </table>`
        : "<p style='padding:20px;color:#82786b;'>No catalog data available.</p>";
    }

    const ratingTarget = document.getElementById("ratingChartContainer");
    if (ratingTarget) {
      const ratings = [0, 0, 0, 0, 0];
      books.forEach(b => {
        const bStats = getBookStats(b, storedReviews);
        bStats.reviews.forEach(r => {
          const rating = Number(r.rating);
          if (rating >= 1 && rating <= 5) ratings[rating - 1]++;
        });
      });

      ratingTarget.innerHTML = `
        <table class="admin-table">
          <thead>
            <tr>
              <th>Rating Tier</th>
              <th>Reviews Count</th>
            </tr>
          </thead>
          <tbody>
            ${ratings.map((count, i) => `
              <tr>
                <td>${i + 1} star${i ? "s" : ""}</td>
                <td>${count}</td>
              </tr>
            `).reverse().join("")}
          </tbody>
        </table>
      `;
    }
  }

  // Initialize Page components
  function initPage() {
    initCatalog();
    initHiddenGems();
    initAnalytics();
    initReviewForm();
    initMyReviews();
    initInsights();
  }

  // Expose global helper API for cross-page scripts and verification
  window.HiddenShelf = {
    getCombinedBooks: window.getCombinedBooks,
    getStoredReviews: getStoredReviews,
    getBookReviews: getBookReviews,
    getBookStats: getBookStats,
    calculateAggregatedStats: calculateAggregatedStats,
    getHiddenGems: getHiddenGems,
    recalculateAll: initPage,
    catalogReady: false   // set to true once loadBooks() resolves
  };

  // Listen for review and book updates to refresh view automatically
  window.addEventListener("shelfReviewAdded", () => {
    initCatalog();
    initHiddenGems();
    initAnalytics();
    initInsights();
    initMyReviews();
  });

  window.addEventListener("shelfBookAdded", () => {
    initCatalog();
    initHiddenGems();
    initAnalytics();
    initInsights();
    initMyReviews();
  });

  window.addEventListener("storage", (e) => {
    if (e.key === "db_reviews" || e.key === "db_books") {
      initCatalog();
      initHiddenGems();
      initAnalytics();
      initInsights();
      initMyReviews();
    }
  });

  document.addEventListener("DOMContentLoaded", loadBooks);
})();
