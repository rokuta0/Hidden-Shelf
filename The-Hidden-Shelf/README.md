# The Hidden Shelf

The site is a Java web application for Apache Tomcat 10.1 and PostgreSQL. The browser calls `/api/books` and `/api/reviews`; PostgreSQL is the source of truth for catalog entries and reviews. Existing `data/books.json` entries and their bundled sample reviews are imported on first startup when the `books` table is empty.

## Local setup

1. Create a PostgreSQL database, for example `createdb hidden_shelf`.
2. Set these environment variables for the Tomcat process:

   ```powershell
   $env:HIDDEN_SHELF_DB_URL = "jdbc:postgresql://localhost:5432/hidden_shelf"
   $env:HIDDEN_SHELF_DB_USER = "postgres"
   $env:HIDDEN_SHELF_DB_PASSWORD = "your-local-postgres-password"
   ```

   The schema and indexes are created automatically on application startup. The database role needs permission to create tables and indexes.

3. Build the WAR from this directory with `mvn package` and copy `target/hidden-shelf.war` to Tomcat 10.1's `webapps` directory. The app will be available under `/hidden-shelf/`.

Tomcat 10.1 uses the Jakarta Servlet 6 API. The application requires Java 17 and a reachable PostgreSQL server. The database password is intentionally required from the environment; do not put production credentials in source control.

## API

- `GET /api/books?search=&genre=&country=` searches and filters with SQL; results include review count and average rating.
- `GET /api/books/{id}` returns a book and its computed average rating.
- `GET /api/reviews?bookId={id}` returns persistent reviews newest first.
- `POST /api/books` creates a catalog entry.
- `POST /api/reviews` stores a review after server-side validation.

Review and book writes use JDBC `PreparedStatement`. Reviews reference their book with a foreign key and are stored in PostgreSQL, so they remain after Tomcat restarts.
