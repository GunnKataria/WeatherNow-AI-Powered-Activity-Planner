const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Validation middleware
const validateRegistration = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Name must be between 2 and 50 characters'),
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email'),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, and one number'),
  body('confirmPassword')
    .custom((value, { req }) => {
      if (value !== req.body.password) {
        throw new Error('Password confirmation does not match password');
      }
      return true;
    })
];

const validateLogin = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email'),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
];

// Helper function to handle validation errors
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      error: 'Validation failed',
      details: errors.array()
    });
  }
  next();
};

// Register new user
router.post('/register', validateRegistration, handleValidationErrors, async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // Check if user already exists
    const existingUser = await User.findByEmail(email);
    if (existingUser) {
      return res.status(409).json({
        success: false,
        error: 'User with this email already exists'
      });
    }

    // Create new user
    const newUser = await User.create({ name, email, password });

    // Generate token
    const user = await User.findByEmail(email);
    const token = user.generateToken();

    // Initialize user preferences
    await user.setPreferences({
      theme: 'light',
      units: 'metric',
      weather_alerts: true
    });

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        user: user.toJSON(),
        token
      }
    });

  } catch (error) {
    console.error('Registration error:', error.message);
    
    if (error.message === 'Email already exists') {
      return res.status(409).json({
        success: false,
        error: error.message
      });
    }

    res.status(500).json({
      success: false,
      error: 'Registration failed. Please try again.'
    });
  }
});

// Login user
router.post('/login', validateLogin, handleValidationErrors, async (req, res) => {
  try {
    const { email, password } = req.body;

    // Find user by email
    const user = await User.findByEmail(email);
    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Invalid email or password'
      });
    }

    // Verify password
    const isPasswordValid = await user.verifyPassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        error: 'Invalid email or password'
      });
    }

    // Update last login
    await user.updateLastLogin();

    // Generate token
    const token = user.generateToken();

    // Get user preferences
    const preferences = await user.getPreferences();

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: user.toJSON(),
        token,
        preferences
      }
    });

  } catch (error) {
    console.error('Login error:', error.message);
    res.status(500).json({
      success: false,
      error: 'Login failed. Please try again.'
    });
  }
});

// Get current user profile
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const preferences = await req.user.getPreferences();
    const weatherHistory = await req.user.getWeatherHistory();

    res.json({
      success: true,
      data: {
        user: req.user.toJSON(),
        preferences,
        weatherHistory
      }
    });

  } catch (error) {
    console.error('Profile error:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch profile'
    });
  }
});

// Update user preferences
router.put('/preferences', authenticateToken, async (req, res) => {
  try {
    const { theme, units, default_location, weather_alerts } = req.body;

    await req.user.setPreferences({
      theme,
      units,
      default_location,
      weather_alerts
    });

    const preferences = await req.user.getPreferences();

    res.json({
      success: true,
      message: 'Preferences updated successfully',
      data: preferences
    });

  } catch (error) {
    console.error('Preferences update error:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to update preferences'
    });
  }
});

// Add weather search to history
router.post('/weather-search', authenticateToken, async (req, res) => {
  try {
    const { location, latitude, longitude } = req.body;

    if (!location) {
      return res.status(400).json({
        success: false,
        error: 'Location is required'
      });
    }

    await req.user.addWeatherSearch(location, latitude, longitude);

    res.json({
      success: true,
      message: 'Weather search saved'
    });

  } catch (error) {
    console.error('Weather search error:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to save weather search'
    });
  }
});

// Get weather search history
router.get('/weather-history', authenticateToken, async (req, res) => {
  try {
    const weatherHistory = await req.user.getWeatherHistory();

    res.json({
      success: true,
      data: weatherHistory
    });

  } catch (error) {
    console.error('Weather history error:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch weather history'
    });
  }
});

// Verify token endpoint
router.get('/verify', authenticateToken, (req, res) => {
  res.json({
    success: true,
    message: 'Token is valid',
    data: {
      user: req.user.toJSON()
    }
  });
});

// Logout (client-side token removal, but we can log it)
router.post('/logout', authenticateToken, (req, res) => {
  res.json({
    success: true,
    message: 'Logged out successfully'
  });
});

module.exports = router;
