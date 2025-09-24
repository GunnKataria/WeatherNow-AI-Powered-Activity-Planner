const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { db } = require('../database/init');

class User {
  constructor(data) {
    this.id = data.id;
    this.name = data.name;
    this.email = data.email;
    this.password = data.password;
    this.created_at = data.created_at;
    this.updated_at = data.updated_at;
    this.last_login = data.last_login;
    this.is_active = data.is_active;
  }

  // Create a new user
  static async create(userData) {
    return new Promise((resolve, reject) => {
      const { name, email, password } = userData;
      
      // Hash the password
      const saltRounds = 12;
      bcrypt.hash(password, saltRounds, (err, hashedPassword) => {
        if (err) {
          reject(new Error('Failed to hash password'));
          return;
        }

        const query = `
          INSERT INTO users (name, email, password)
          VALUES (?, ?, ?)
        `;
        
        db.run(query, [name, email, hashedPassword], function(err) {
          if (err) {
            if (err.message.includes('UNIQUE constraint failed')) {
              reject(new Error('Email already exists'));
            } else {
              reject(new Error('Failed to create user'));
            }
            return;
          }

          // Return user without password
          resolve({
            id: this.lastID,
            name,
            email,
            created_at: new Date().toISOString()
          });
        });
      });
    });
  }

  // Find user by email
  static async findByEmail(email) {
    return new Promise((resolve, reject) => {
      const query = 'SELECT * FROM users WHERE email = ? AND is_active = 1';
      
      db.get(query, [email], (err, row) => {
        if (err) {
          reject(new Error('Database error'));
          return;
        }
        
        resolve(row ? new User(row) : null);
      });
    });
  }

  // Find user by ID
  static async findById(id) {
    return new Promise((resolve, reject) => {
      const query = 'SELECT * FROM users WHERE id = ? AND is_active = 1';
      
      db.get(query, [id], (err, row) => {
        if (err) {
          reject(new Error('Database error'));
          return;
        }
        
        resolve(row ? new User(row) : null);
      });
    });
  }

  // Verify password
  async verifyPassword(password) {
    return new Promise((resolve, reject) => {
      bcrypt.compare(password, this.password, (err, result) => {
        if (err) {
          reject(new Error('Password verification failed'));
          return;
        }
        resolve(result);
      });
    });
  }

  // Update last login time
  async updateLastLogin() {
    return new Promise((resolve, reject) => {
      const query = 'UPDATE users SET last_login = datetime("now") WHERE id = ?';
      
      db.run(query, [this.id], (err) => {
        if (err) {
          reject(new Error('Failed to update last login'));
          return;
        }
        resolve();
      });
    });
  }

  // Generate JWT token
  generateToken() {
    const payload = {
      userId: this.id,
      email: this.email,
      name: this.name
    };

    return jwt.sign(
      payload,
      process.env.JWT_SECRET || 'your-secret-key-change-in-production',
      { expiresIn: '7d' }
    );
  }

  // Verify JWT token
  static async verifyToken(token) {
    return new Promise((resolve, reject) => {
      try {
        const decoded = jwt.verify(
          token,
          process.env.JWT_SECRET || 'your-secret-key-change-in-production'
        );
        resolve(decoded);
      } catch (err) {
        reject(new Error('Invalid token'));
      }
    });
  }

  // Get user without sensitive data
  toJSON() {
    return {
      id: this.id,
      name: this.name,
      email: this.email,
      created_at: this.created_at,
      last_login: this.last_login
    };
  }

  // Create or update user preferences
  async setPreferences(preferences) {
    return new Promise((resolve, reject) => {
      const { theme = 'light', units = 'metric', default_location, weather_alerts = true } = preferences;
      
      const query = `
        INSERT INTO user_preferences (user_id, theme, units, default_location, weather_alerts)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET
          theme = excluded.theme,
          units = excluded.units,
          default_location = excluded.default_location,
          weather_alerts = excluded.weather_alerts,
          updated_at = CURRENT_TIMESTAMP
      `;
      
      db.run(query, [this.id, theme, units, default_location, weather_alerts], (err) => {
        if (err) {
          reject(new Error('Failed to save preferences'));
          return;
        }
        resolve();
      });
    });
  }

  // Get user preferences
  async getPreferences() {
    return new Promise((resolve, reject) => {
      const query = 'SELECT * FROM user_preferences WHERE user_id = ?';
      
      db.get(query, [this.id], (err, row) => {
        if (err) {
          reject(new Error('Failed to get preferences'));
          return;
        }
        
        resolve(row || {
          theme: 'light',
          units: 'metric',
          default_location: null,
          weather_alerts: true
        });
      });
    });
  }

  // Add weather search to history
  async addWeatherSearch(location, latitude = null, longitude = null) {
    return new Promise((resolve, reject) => {
      const query = `
        INSERT INTO user_weather_history (user_id, location, latitude, longitude)
        VALUES (?, ?, ?, ?)
      `;
      
      db.run(query, [this.id, location, latitude, longitude], (err) => {
        if (err) {
          reject(new Error('Failed to save weather search'));
          return;
        }
        
        // Keep only last 10 searches per user
        const cleanupQuery = `
          DELETE FROM user_weather_history 
          WHERE user_id = ? AND id NOT IN (
            SELECT id FROM user_weather_history 
            WHERE user_id = ? 
            ORDER BY searched_at DESC 
            LIMIT 10
          )
        `;
        
        db.run(cleanupQuery, [this.id, this.id], (err) => {
          if (err) {
            console.error('Error cleaning up weather history:', err.message);
          }
          resolve();
        });
      });
    });
  }

  // Get weather search history
  async getWeatherHistory() {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT location, latitude, longitude, searched_at
        FROM user_weather_history 
        WHERE user_id = ? 
        ORDER BY searched_at DESC 
        LIMIT 10
      `;
      
      db.all(query, [this.id], (err, rows) => {
        if (err) {
          reject(new Error('Failed to get weather history'));
          return;
        }
        resolve(rows);
      });
    });
  }
}

module.exports = User;
