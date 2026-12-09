package lit.hiddenshelf;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;

public final class Database {
    private static final String DEFAULT_URL = "jdbc:postgresql://localhost:5433/hidden_shelf";
    private static final String FALLBACK_URL = "jdbc:postgresql://localhost:5432/hidden_shelf";
    private static final String DEFAULT_USER = "postgres";
    private static final String DEFAULT_PASS = "Krishna@1818";

    static {
        try {
            Class.forName("org.postgresql.Driver");
        } catch (ClassNotFoundException e) {
            System.err.println("PostgreSQL JDBC Driver not found on classpath: " + e.getMessage());
        }
    }

    private Database() {}

    public static Connection connect() throws SQLException {
        String configuredUrl = setting("HIDDEN_SHELF_DB_URL", setting("HS_DB_URL", null));
        String user = setting("HIDDEN_SHELF_DB_USER", setting("HS_DB_USER", DEFAULT_USER));
        String password = setting("HIDDEN_SHELF_DB_PASSWORD", setting("HS_DB_PASSWORD", DEFAULT_PASS));

        if (configuredUrl != null && !configuredUrl.isBlank()) {
            return DriverManager.getConnection(configuredUrl, user, password);
        }

        // Try primary port (5433), then fallback to standard port (5432)
        try {
            return DriverManager.getConnection(DEFAULT_URL, user, password);
        } catch (SQLException e) {
            try {
                return DriverManager.getConnection(FALLBACK_URL, user, password);
            } catch (SQLException ignored) {
                throw e; // rethrow initial error
            }
        }
    }

    public static String setting(String key, String fallback) {
        String value = System.getProperty(key);
        if (value == null || value.isBlank()) {
            value = System.getenv(key);
        }
        return (value == null || value.isBlank()) ? fallback : value.trim();
    }
}
