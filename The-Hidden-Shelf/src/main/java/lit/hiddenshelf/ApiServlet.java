package lit.hiddenshelf;

import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.PrintWriter;
import java.sql.*;
import java.util.*;

@WebServlet("/api/*")
public class ApiServlet extends HttpServlet {

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        String path = Optional.ofNullable(req.getPathInfo()).orElse("/");
        try (Connection db = Database.connect()) {
            if ("/books".equals(path) || "/books/".equals(path)) {
                sendBooks(db, req, resp);
            } else if (path.startsWith("/books/")) {
                String idStr = path.substring("/books/".length()).trim();
                sendSingleBook(db, idStr, resp);
            } else if ("/reviews".equals(path) || "/reviews/".equals(path)) {
                String bookIdStr = req.getParameter("bookId");
                if (bookIdStr == null || bookIdStr.isBlank()) {
                    bookIdStr = req.getParameter("book_id");
                }
                if (bookIdStr == null || bookIdStr.isBlank()) {
                    bookIdStr = req.getParameter("id");
                }
                if (bookIdStr == null || bookIdStr.isBlank()) {
                    sendError(resp, 400, "bookId parameter is required.");
                    return;
                }
                sendReviews(db, bookIdStr, resp);
            } else if ("/genres".equals(path)) {
                sendGenres(db, resp);
            } else {
                sendError(resp, 404, "Endpoint not found: " + path);
            }
        } catch (SQLException e) {
            getServletContext().log("Database error in doGet", e);
            sendError(resp, 500, "Database error: " + e.getMessage());
        }
    }

    @Override
    protected void doPost(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        String path = Optional.ofNullable(req.getPathInfo()).orElse("/");
        Map<String, String> body = parseJsonOrFormParams(req);

        try (Connection db = Database.connect()) {
            if ("/reviews".equals(path) || "/reviews/".equals(path)) {
                createReview(db, body, resp);
            } else if ("/reviews/delete".equals(path)) {
                deleteReview(db, body.get("id"), resp);
            } else if ("/reviews/edit".equals(path)) {
                editReview(db, body, resp);
            } else if ("/books".equals(path) || "/books/".equals(path)) {
                createBook(db, body, resp);
            } else {
                sendError(resp, 404, "Endpoint not found: " + path);
            }
        } catch (SQLException e) {
            getServletContext().log("Database error in doPost", e);
            sendError(resp, 500, "Database error: " + e.getMessage());
        }
    }

    @Override
    protected void doDelete(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        String path = Optional.ofNullable(req.getPathInfo()).orElse("/");
        String idStr = req.getParameter("id");
        if (idStr == null || idStr.isBlank()) {
            if (path.startsWith("/reviews/")) {
                idStr = path.substring("/reviews/".length()).trim();
            }
        }
        try (Connection db = Database.connect()) {
            deleteReview(db, idStr, resp);
        } catch (SQLException e) {
            getServletContext().log("Database error in doDelete", e);
            sendError(resp, 500, "Database error: " + e.getMessage());
        }
    }

    @Override
    protected void doPut(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        Map<String, String> body = parseJsonOrFormParams(req);
        try (Connection db = Database.connect()) {
            editReview(db, body, resp);
        } catch (SQLException e) {
            getServletContext().log("Database error in doPut", e);
            sendError(resp, 500, "Database error: " + e.getMessage());
        }
    }

    // --- Books Query Handlers ---

    private void sendBooks(Connection db, HttpServletRequest req, HttpServletResponse resp) throws SQLException, IOException {
        String search = req.getParameter("search");
        String genre = req.getParameter("genre");
        String country = req.getParameter("country");

        StringBuilder sql = new StringBuilder(
            "SELECT b.book_id, b.title, b.author, COALESCE(g.genre_name, 'Fiction') AS genre_name, " +
            "       b.country, b.publication_year, b.description, b.cover_image, b.added_by, " +
            "       COUNT(r.review_id) AS review_count, " +
            "       ROUND(AVG(r.rating)::numeric, 1) AS average_rating " +
            "FROM books b " +
            "LEFT JOIN genres g ON b.genre_id = g.genre_id " +
            "LEFT JOIN reviews r ON r.book_id = b.book_id " +
            "WHERE 1=1 "
        );

        List<Object> params = new ArrayList<>();
        if (search != null && !search.trim().isBlank()) {
            sql.append("AND (b.title ILIKE ? OR b.author ILIKE ?) ");
            String term = "%" + search.trim() + "%";
            params.add(term);
            params.add(term);
        }
        if (genre != null && !genre.trim().isBlank()) {
            sql.append("AND (g.genre_name = ? OR g.genre_name ILIKE ?) ");
            params.add(genre.trim());
            params.add("%" + genre.trim() + "%");
        }
        if (country != null && !country.trim().isBlank()) {
            sql.append("AND b.country ILIKE ? ");
            params.add("%" + country.trim() + "%");
        }

        sql.append("GROUP BY b.book_id, g.genre_name ORDER BY b.book_id ASC");

        try (PreparedStatement ps = db.prepareStatement(sql.toString())) {
            for (int i = 0; i < params.size(); i++) {
                ps.setObject(i + 1, params.get(i));
            }
            try (ResultSet rs = ps.executeQuery()) {
                StringBuilder json = new StringBuilder("[");
                boolean first = true;
                while (rs.next()) {
                    if (!first) json.append(",");
                    first = false;
                    appendBookJson(json, rs);
                }
                json.append("]");
                sendJson(resp, 200, json.toString());
            }
        }
    }

    private void sendSingleBook(Connection db, String idStr, HttpServletResponse resp) throws SQLException, IOException {
        int bookId = parseBookId(idStr);
        String sql =
            "SELECT b.book_id, b.title, b.author, COALESCE(g.genre_name, 'Fiction') AS genre_name, " +
            "       b.country, b.publication_year, b.description, b.cover_image, b.added_by, " +
            "       COUNT(r.review_id) AS review_count, " +
            "       ROUND(AVG(r.rating)::numeric, 1) AS average_rating " +
            "FROM books b " +
            "LEFT JOIN genres g ON b.genre_id = g.genre_id " +
            "LEFT JOIN reviews r ON r.book_id = b.book_id " +
            "WHERE b.book_id = ? " +
            "GROUP BY b.book_id, g.genre_name";

        try (PreparedStatement ps = db.prepareStatement(sql)) {
            ps.setInt(1, bookId);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    StringBuilder json = new StringBuilder();
                    appendBookJson(json, rs);
                    sendJson(resp, 200, json.toString());
                } else {
                    sendError(resp, 404, "Book not found with ID: " + idStr);
                }
            }
        }
    }

    private void appendBookJson(StringBuilder sb, ResultSet rs) throws SQLException {
        int id = rs.getInt("book_id");
        String title = rs.getString("title");
        String author = rs.getString("author");
        String genre = rs.getString("genre_name");
        String country = rs.getString("country");
        int year = rs.getInt("publication_year");
        boolean hasYear = !rs.wasNull();
        String desc = rs.getString("description");
        String cover = rs.getString("cover_image");
        String addedBy = rs.getString("added_by");
        int reviewCount = rs.getInt("review_count");
        double avg = rs.getDouble("average_rating");
        boolean hasAvg = !rs.wasNull();

        sb.append("{")
          .append("\"id\":").append(id).append(",")
          .append("\"bookId\":").append(id).append(",")
          .append("\"title\":").append(quote(title)).append(",")
          .append("\"author\":").append(quote(author)).append(",")
          .append("\"genre\":").append(quote(genre != null ? genre : "Fiction")).append(",")
          .append("\"country\":").append(quote(country != null ? country : "")).append(",")
          .append("\"publicationYear\":").append(hasYear ? year : "null").append(",")
          .append("\"description\":").append(quote(desc != null ? desc : "")).append(",")
          .append("\"coverUrl\":").append(quote(cover != null ? cover : "")).append(",")
          .append("\"addedBy\":").append(quote(addedBy != null ? addedBy : "")).append(",")
          .append("\"reviewCount\":").append(reviewCount).append(",")
          .append("\"rating\":").append(hasAvg ? String.format(Locale.US, "%.1f", avg) : "null")
          .append("}");
    }

    // --- Reviews Query & Mutation Handlers ---

    private void sendReviews(Connection db, String bookIdStr, HttpServletResponse resp) throws SQLException, IOException {
        int bookId = parseBookId(bookIdStr);
        String sql =
            "SELECT r.review_id, r.book_id, " +
            "       COALESCE(r.reviewer_name, u.name, 'Anonymous Reader') AS reviewer_name, " +
            "       r.rating, r.review_text, r.would_recommend, r.review_date " +
            "FROM reviews r " +
            "LEFT JOIN users u ON r.user_id = u.user_id " +
            "WHERE r.book_id = ? " +
            "ORDER BY r.review_date DESC, r.review_id DESC";

        try (PreparedStatement ps = db.prepareStatement(sql)) {
            ps.setInt(1, bookId);
            try (ResultSet rs = ps.executeQuery()) {
                StringBuilder json = new StringBuilder("[");
                boolean first = true;
                while (rs.next()) {
                    if (!first) json.append(",");
                    first = false;
                    long reviewId = rs.getLong("review_id");
                    String name = rs.getString("reviewer_name");
                    int rating = rs.getInt("rating");
                    String text = rs.getString("review_text");
                    boolean rec = rs.getBoolean("would_recommend");
                    java.sql.Date date = rs.getDate("review_date");
                    String dateStr = date != null ? date.toString() : "";

                    json.append("{")
                        .append("\"id\":").append(reviewId).append(",")
                        .append("\"reviewId\":").append(reviewId).append(",")
                        .append("\"bookId\":").append(bookId).append(",")
                        .append("\"name\":").append(quote(name)).append(",")
                        .append("\"rating\":").append(rating).append(",")
                        .append("\"text\":").append(quote(text)).append(",")
                        .append("\"comment\":").append(quote(text)).append(",")
                        .append("\"recommend\":").append(rec).append(",")
                        .append("\"date\":").append(quote(dateStr))
                        .append("}");
                }
                json.append("]");
                sendJson(resp, 200, json.toString());
            }
        }
    }

    private void createReview(Connection db, Map<String, String> body, HttpServletResponse resp) throws SQLException, IOException {
        String bookIdRaw = body.get("bookId");
        if (bookIdRaw == null || bookIdRaw.isBlank()) {
            bookIdRaw = body.get("book_id");
        }
        if (bookIdRaw == null || bookIdRaw.isBlank()) {
            bookIdRaw = body.get("id");
        }

        String name = body.getOrDefault("name", body.getOrDefault("reviewer_name", body.getOrDefault("addedBy", ""))).trim();
        String ratingRaw = body.get("rating");
        String text = body.getOrDefault("text", body.getOrDefault("comment", body.getOrDefault("review", ""))).trim();
        boolean recommend = Boolean.parseBoolean(body.getOrDefault("recommend", "true"));

        // Validation
        if (bookIdRaw == null || bookIdRaw.isBlank()) {
            sendError(resp, 400, "Validation error: Book ID is required.");
            return;
        }
        int bookId = parseBookId(bookIdRaw);
        if (bookId <= 0) {
            sendError(resp, 400, "Validation error: Invalid Book ID.");
            return;
        }

        if (name.isBlank() || name.length() > 100 || hasControlCharacters(name)) {
            sendError(resp, 400, "Validation error: Reviewer name must be between 1 and 100 characters without invalid symbols.");
            return;
        }

        int rating;
        try {
            rating = Integer.parseInt(ratingRaw);
        } catch (Exception e) {
            rating = 0;
        }
        if (rating < 1 || rating > 5) {
            sendError(resp, 400, "Validation error: Rating must be an integer between 1 and 5 stars.");
            return;
        }

        if (text.length() < 15 || text.length() > 3000) {
            sendError(resp, 400, "Validation error: Review text must be between 15 and 3000 characters.");
            return;
        }

        // Verify book exists in database
        try (PreparedStatement check = db.prepareStatement("SELECT 1 FROM books WHERE book_id = ?")) {
            check.setInt(1, bookId);
            try (ResultSet rs = check.executeQuery()) {
                if (!rs.next()) {
                    sendError(resp, 404, "Validation error: The selected book does not exist in the database catalog.");
                    return;
                }
            }
        }

        // Check if name matches an existing user
        Integer userId = null;
        try (PreparedStatement uCheck = db.prepareStatement("SELECT user_id FROM users WHERE LOWER(name) = LOWER(?) LIMIT 1")) {
            uCheck.setString(1, name);
            try (ResultSet uRs = uCheck.executeQuery()) {
                if (uRs.next()) {
                    userId = uRs.getInt("user_id");
                }
            }
        }

        String insertSql =
            "INSERT INTO reviews (book_id, user_id, reviewer_name, rating, review_text, would_recommend, review_date) " +
            "VALUES (?, ?, ?, ?, ?, ?, CURRENT_DATE) RETURNING review_id, review_date";

        try (PreparedStatement ps = db.prepareStatement(insertSql)) {
            ps.setInt(1, bookId);
            if (userId != null) ps.setInt(2, userId); else ps.setNull(2, Types.INTEGER);
            ps.setString(3, name);
            ps.setInt(4, rating);
            ps.setString(5, text);
            ps.setBoolean(6, recommend);

            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    long id = rs.getLong("review_id");
                    java.sql.Date date = rs.getDate("review_date");
                    String res = "{\"success\":true,\"id\":" + id + ",\"reviewId\":" + id + ",\"bookId\":" + bookId +
                                 ",\"date\":" + quote(date != null ? date.toString() : "") +
                                 ",\"message\":\"Review saved permanently in PostgreSQL.\"}";
                    sendJson(resp, 201, res);
                } else {
                    sendError(resp, 500, "Failed to insert review into database.");
                }
            }
        }
    }

    private void deleteReview(Connection db, String reviewIdRaw, HttpServletResponse resp) throws SQLException, IOException {
        if (reviewIdRaw == null || reviewIdRaw.isBlank()) {
            sendError(resp, 400, "Validation error: Review ID is required to delete.");
            return;
        }
        long reviewId;
        try {
            reviewId = Long.parseLong(reviewIdRaw.trim());
        } catch (NumberFormatException e) {
            sendError(resp, 400, "Validation error: Invalid review ID.");
            return;
        }

        String sql = "DELETE FROM reviews WHERE review_id = ?";
        try (PreparedStatement ps = db.prepareStatement(sql)) {
            ps.setLong(1, reviewId);
            int rows = ps.executeUpdate();
            if (rows > 0) {
                sendJson(resp, 200, "{\"success\":true,\"message\":\"Review deleted successfully from PostgreSQL.\"}");
            } else {
                sendError(resp, 404, "Review not found or already deleted.");
            }
        }
    }

    private void editReview(Connection db, Map<String, String> body, HttpServletResponse resp) throws SQLException, IOException {
        String reviewIdRaw = body.get("id");
        if (reviewIdRaw == null || reviewIdRaw.isBlank()) {
            reviewIdRaw = body.get("reviewId");
        }
        if (reviewIdRaw == null || reviewIdRaw.isBlank()) {
            sendError(resp, 400, "Validation error: Review ID is required to update.");
            return;
        }
        long reviewId;
        try {
            reviewId = Long.parseLong(reviewIdRaw.trim());
        } catch (NumberFormatException e) {
            sendError(resp, 400, "Validation error: Invalid review ID.");
            return;
        }

        String ratingRaw = body.get("rating");
        String text = body.getOrDefault("text", body.getOrDefault("comment", body.getOrDefault("review", ""))).trim();
        boolean recommend = Boolean.parseBoolean(body.getOrDefault("recommend", "true"));

        int rating;
        try {
            rating = Integer.parseInt(ratingRaw);
        } catch (Exception e) {
            rating = 0;
        }
        if (rating < 1 || rating > 5) {
            sendError(resp, 400, "Validation error: Rating must be an integer between 1 and 5 stars.");
            return;
        }
        if (text.length() < 15 || text.length() > 3000) {
            sendError(resp, 400, "Validation error: Review text must be between 15 and 3000 characters.");
            return;
        }

        String sql = "UPDATE reviews SET rating = ?, review_text = ?, would_recommend = ?, updated_date = CURRENT_DATE WHERE review_id = ?";
        try (PreparedStatement ps = db.prepareStatement(sql)) {
            ps.setInt(1, rating);
            ps.setString(2, text);
            ps.setBoolean(3, recommend);
            ps.setLong(4, reviewId);
            int rows = ps.executeUpdate();
            if (rows > 0) {
                sendJson(resp, 200, "{\"success\":true,\"message\":\"Review updated successfully in PostgreSQL.\"}");
            } else {
                sendError(resp, 404, "Review not found with ID: " + reviewId);
            }
        }
    }

    private void createBook(Connection db, Map<String, String> body, HttpServletResponse resp) throws SQLException, IOException {
        String title = body.getOrDefault("title", "").trim();
        String author = body.getOrDefault("author", "").trim();
        String genreName = body.getOrDefault("genre", "").trim();
        String country = body.getOrDefault("country", "").trim();
        String description = body.getOrDefault("description", "").trim();
        String coverImage = body.getOrDefault("coverUrl", body.getOrDefault("cover_image", "")).trim();
        String addedBy = body.getOrDefault("addedBy", body.getOrDefault("added_by", "Anonymous Book Scout")).trim();

        String rawYear = body.getOrDefault("publicationYear", body.getOrDefault("year", ""));
        Integer publicationYear = null;
        if (!rawYear.isBlank()) {
            try {
                publicationYear = Integer.parseInt(rawYear.replaceAll("[^0-9]", ""));
            } catch (Exception ignored) {}
        }

        if (title.isBlank() || author.isBlank() || description.length() < 15) {
            sendError(resp, 400, "Validation error: Title, author, and description (at least 15 chars) are required.");
            return;
        }

        // Find or create genre_id in genres table
        Integer genreId = null;
        if (!genreName.isBlank()) {
            try (PreparedStatement gCheck = db.prepareStatement("SELECT genre_id FROM genres WHERE LOWER(genre_name) = LOWER(?)")) {
                gCheck.setString(1, genreName);
                try (ResultSet grs = gCheck.executeQuery()) {
                    if (grs.next()) {
                        genreId = grs.getInt("genre_id");
                    }
                }
            }
            if (genreId == null) {
                try (PreparedStatement gIns = db.prepareStatement("INSERT INTO genres (genre_name) VALUES (?) RETURNING genre_id")) {
                    gIns.setString(1, genreName);
                    try (ResultSet grs = gIns.executeQuery()) {
                        if (grs.next()) genreId = grs.getInt("genre_id");
                    }
                }
            }
        }

        String sql = "INSERT INTO books (title, author, genre_id, country, publication_year, description, cover_image, added_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING book_id";
        try (PreparedStatement ps = db.prepareStatement(sql)) {
            ps.setString(1, title);
            ps.setString(2, author);
            if (genreId != null) ps.setInt(3, genreId); else ps.setNull(3, Types.INTEGER);
            ps.setString(4, country);
            if (publicationYear != null) ps.setInt(5, publicationYear); else ps.setNull(5, Types.INTEGER);
            ps.setString(6, description);
            ps.setString(7, coverImage.isBlank() ? null : coverImage);
            ps.setString(8, addedBy.isBlank() ? "Anonymous Book Scout" : addedBy);

            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    int newId = rs.getInt("book_id");
                    StringBuilder json = new StringBuilder("{");
                    json.append("\"success\":true,")
                        .append("\"id\":").append(newId).append(",")
                        .append("\"bookId\":").append(newId).append(",")
                        .append("\"title\":").append(quote(title)).append(",")
                        .append("\"author\":").append(quote(author)).append(",")
                        .append("\"genre\":").append(quote(genreName)).append(",")
                        .append("\"country\":").append(quote(country)).append(",")
                        .append("\"publicationYear\":").append(publicationYear != null ? publicationYear : "null").append(",")
                        .append("\"description\":").append(quote(description)).append(",")
                        .append("\"coverUrl\":").append(quote(coverImage)).append(",")
                        .append("\"addedBy\":").append(quote(addedBy)).append(",")
                        .append("\"reviewCount\":0,")
                        .append("\"rating\":null,")
                        .append("\"message\":\"Book saved to PostgreSQL catalog successfully.\"")
                        .append("}");
                    sendJson(resp, 201, json.toString());
                }
            }
        }
    }

    private void sendGenres(Connection db, HttpServletResponse resp) throws SQLException, IOException {
        try (PreparedStatement ps = db.prepareStatement("SELECT genre_name FROM genres ORDER BY genre_name ASC");
             ResultSet rs = ps.executeQuery()) {
            StringBuilder json = new StringBuilder("[");
            boolean first = true;
            while (rs.next()) {
                if (!first) json.append(",");
                first = false;
                json.append(quote(rs.getString("genre_name")));
            }
            json.append("]");
            sendJson(resp, 200, json.toString());
        }
    }

    // --- Utility Methods ---

    private static int parseBookId(String idStr) {
        if (idStr == null) return 0;
        String digits = idStr.replaceAll("[^0-9]", "");
        if (digits.isBlank()) return 0;
        try {
            return Integer.parseInt(digits);
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    private static boolean hasControlCharacters(String s) {
        return s.codePoints().anyMatch(Character::isISOControl);
    }

    private static void sendJson(HttpServletResponse resp, int status, String json) throws IOException {
        resp.setStatus(status);
        resp.setCharacterEncoding("UTF-8");
        resp.setContentType("application/json;charset=UTF-8");
        PrintWriter out = resp.getWriter();
        out.print(json);
        out.flush();
    }

    private static void sendError(HttpServletResponse resp, int status, String message) throws IOException {
        sendJson(resp, status, "{\"error\":" + quote(message) + "}");
    }

    private static String quote(String s) {
        if (s == null) return "\"\"";
        StringBuilder sb = new StringBuilder("\"");
        for (char c : s.toCharArray()) {
            switch (c) {
                case '"' -> sb.append("\\\"");
                case '\\' -> sb.append("\\\\");
                case '\b' -> sb.append("\\b");
                case '\f' -> sb.append("\\f");
                case '\n' -> sb.append("\\n");
                case '\r' -> sb.append("\\r");
                case '\t' -> sb.append("\\t");
                default -> {
                    if (c < 32) sb.append(String.format("\\u%04x", (int) c));
                    else sb.append(c);
                }
            }
        }
        sb.append("\"");
        return sb.toString();
    }

    private static Map<String, String> parseJsonOrFormParams(HttpServletRequest req) throws IOException {
        Map<String, String> map = new LinkedHashMap<>();
        String contentType = req.getContentType();

        if (contentType != null && contentType.toLowerCase().contains("application/json")) {
            StringBuilder sb = new StringBuilder();
            try (BufferedReader reader = req.getReader()) {
                String line;
                while ((line = reader.readLine()) != null) sb.append(line);
            }
            String raw = sb.toString();
            int i = 0;
            int n = raw.length();
            while (i < n) {
                int keyStart = raw.indexOf('"', i);
                if (keyStart == -1) break;
                int keyEnd = raw.indexOf('"', keyStart + 1);
                if (keyEnd == -1) break;
                String key = raw.substring(keyStart + 1, keyEnd);
                int colon = raw.indexOf(':', keyEnd + 1);
                if (colon == -1) break;
                i = colon + 1;
                while (i < n && Character.isWhitespace(raw.charAt(i))) i++;
                if (i >= n) break;
                if (raw.charAt(i) == '"') {
                    int valStart = i + 1;
                    StringBuilder valSb = new StringBuilder();
                    boolean esc = false;
                    int j = valStart;
                    for (; j < n; j++) {
                        char c = raw.charAt(j);
                        if (esc) {
                            if (c == 'n') valSb.append('\n');
                            else if (c == 'r') valSb.append('\r');
                            else if (c == 't') valSb.append('\t');
                            else valSb.append(c);
                            esc = false;
                        } else if (c == '\\') {
                            esc = true;
                        } else if (c == '"') {
                            break;
                        } else {
                            valSb.append(c);
                        }
                    }
                    map.put(key, valSb.toString());
                    i = j + 1;
                } else {
                    int valStart = i;
                    while (i < n && raw.charAt(i) != ',' && raw.charAt(i) != '}') i++;
                    map.put(key, raw.substring(valStart, i).trim());
                }
            }
        } else {
            for (Map.Entry<String, String[]> entry : req.getParameterMap().entrySet()) {
                if (entry.getValue() != null && entry.getValue().length > 0) {
                    map.put(entry.getKey(), entry.getValue()[0]);
                }
            }
        }
        return map;
    }
}
