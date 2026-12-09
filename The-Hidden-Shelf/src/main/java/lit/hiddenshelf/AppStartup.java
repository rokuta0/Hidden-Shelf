package lit.hiddenshelf;

import jakarta.servlet.ServletContextEvent;
import jakarta.servlet.ServletContextListener;
import jakarta.servlet.annotation.WebListener;
import java.sql.Connection;

@WebListener
public class AppStartup implements ServletContextListener {
    @Override
    public void contextInitialized(ServletContextEvent event) {
        try {
            try (Connection conn = Database.connect()) {
                event.getServletContext().log("The Hidden Shelf successfully connected to PostgreSQL on startup.");
            }
        } catch (Exception e) {
            event.getServletContext().log("The Hidden Shelf startup warning (will retry on requests): " + e.getMessage());
        }
    }
}
