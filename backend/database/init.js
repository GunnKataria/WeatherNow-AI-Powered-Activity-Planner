const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'weathernow.db');

// Create database connection
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('📊 Connected to SQLite database');
  }
});

// Initialize database tables
const initializeDatabase = () => {
  return new Promise((resolve, reject) => {
    // Create users table
    const createUsersTable = `
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        last_login DATETIME,
        is_active BOOLEAN DEFAULT 1
      )
    `;

    // Create user_sessions table for session management
    const createSessionsTable = `
      CREATE TABLE IF NOT EXISTS user_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        token TEXT UNIQUE NOT NULL,
        expires_at DATETIME NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        is_active BOOLEAN DEFAULT 1,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      )
    `;

    // Create user_preferences table for storing user settings
    const createPreferencesTable = `
      CREATE TABLE IF NOT EXISTS user_preferences (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        theme TEXT DEFAULT 'light',
        units TEXT DEFAULT 'metric',
        default_location TEXT,
        weather_alerts BOOLEAN DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
        UNIQUE(user_id)
      )
    `;

    // Create user_weather_history table for storing recent searches
    const createWeatherHistoryTable = `
      CREATE TABLE IF NOT EXISTS user_weather_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        location TEXT NOT NULL,
        latitude REAL,
        longitude REAL,
        searched_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      )
    `;

    // Execute table creation queries
    db.serialize(() => {
      db.run(createUsersTable, (err) => {
        if (err) {
          console.error('Error creating users table:', err.message);
          reject(err);
          return;
        }
        console.log('✅ Users table created/verified');
      });

      db.run(createSessionsTable, (err) => {
        if (err) {
          console.error('Error creating sessions table:', err.message);
          reject(err);
          return;
        }
        console.log('✅ Sessions table created/verified');
      });

      db.run(createPreferencesTable, (err) => {
        if (err) {
          console.error('Error creating preferences table:', err.message);
          reject(err);
          return;
        }
        console.log('✅ Preferences table created/verified');
      });

      db.run(createWeatherHistoryTable, (err) => {
        if (err) {
          console.error('Error creating weather history table:', err.message);
          reject(err);
          return;
        }
        console.log('✅ Weather history table created/verified');
      });

      // Create indexes for better performance
      db.run('CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)', (err) => {
        if (err) console.error('Error creating email index:', err.message);
      });

      db.run('CREATE INDEX IF NOT EXISTS idx_sessions_token ON user_sessions(token)', (err) => {
        if (err) console.error('Error creating token index:', err.message);
      });

      db.run('CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON user_sessions(user_id)', (err) => {
        if (err) console.error('Error creating user_id index:', err.message);
      });

      db.run('CREATE INDEX IF NOT EXISTS idx_weather_history_user_id ON user_weather_history(user_id)', (err) => {
        if (err) console.error('Error creating weather history index:', err.message);
      });

      resolve();
    });
  });
};

// Clean up expired sessions
const cleanupExpiredSessions = () => {
  const query = `
    UPDATE user_sessions 
    SET is_active = 0 
    WHERE expires_at < datetime('now') AND is_active = 1
  `;
  
  db.run(query, (err) => {
    if (err) {
      console.error('Error cleaning up expired sessions:', err.message);
    } else {
      console.log('🧹 Cleaned up expired sessions');
    }
  });
};

// Run cleanup every hour
setInterval(cleanupExpiredSessions, 60 * 60 * 1000);

module.exports = {
  db,
  initializeDatabase,
  cleanupExpiredSessions
};
