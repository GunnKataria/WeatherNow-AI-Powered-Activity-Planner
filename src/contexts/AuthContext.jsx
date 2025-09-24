"use client"

import { createContext, useContext, useState, useEffect } from "react"

const AuthContext = createContext()

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}

export function AuthProvider({ children }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [preferences, setPreferences] = useState(null)

  const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000'

  useEffect(() => {
    const token = localStorage.getItem("weathernow_token")
    
    if (token) {
      // Verify token with backend
      verifyToken(token)
    } else {
      setLoading(false)
    }
  }, [])

  const verifyToken = async (token) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/verify`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })

      if (response.ok) {
        const data = await response.json()
        if (data.success) {
          setIsAuthenticated(true)
          setUser(data.data.user)
          // Get user preferences
          await fetchUserPreferences(token)
        } else {
          // Token is invalid, remove it
          localStorage.removeItem("weathernow_token")
          localStorage.removeItem("weathernow_user")
        }
      } else {
        // Token verification failed
        localStorage.removeItem("weathernow_token")
        localStorage.removeItem("weathernow_user")
      }
    } catch (error) {
      console.error('Token verification failed:', error)
      localStorage.removeItem("weathernow_token")
      localStorage.removeItem("weathernow_user")
    } finally {
      setLoading(false)
    }
  }

  const fetchUserPreferences = async (token) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/profile`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })

      if (response.ok) {
        const data = await response.json()
        if (data.success) {
          setPreferences(data.data.preferences)
        }
      }
    } catch (error) {
      console.error('Failed to fetch preferences:', error)
    }
  }

  const login = async (email, password) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email, password })
      })

      const data = await response.json()

      if (data.success) {
        const { user: userData, token, preferences: userPreferences } = data.data

        localStorage.setItem("weathernow_token", token)
        localStorage.setItem("weathernow_user", JSON.stringify(userData))

        setIsAuthenticated(true)
        setUser(userData)
        setPreferences(userPreferences)

        return { success: true }
      } else {
        return { success: false, error: data.error || "Login failed" }
      }
    } catch (error) {
      console.error('Login error:', error)
      return { success: false, error: "Network error. Please try again." }
    }
  }

  const register = async (email, password, confirmPassword, name) => {
    try {
      if (password !== confirmPassword) {
        return { success: false, error: "Passwords do not match" }
      }

      const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email, password, confirmPassword, name })
      })

      const data = await response.json()

      if (data.success) {
        const { user: userData, token } = data.data

        localStorage.setItem("weathernow_token", token)
        localStorage.setItem("weathernow_user", JSON.stringify(userData))

        setIsAuthenticated(true)
        setUser(userData)
        setPreferences({
          theme: 'light',
          units: 'metric',
          weather_alerts: true
        })

        return { success: true }
      } else {
        return { success: false, error: data.error || "Registration failed" }
      }
    } catch (error) {
      console.error('Registration error:', error)
      return { success: false, error: "Network error. Please try again." }
    }
  }

  const logout = async () => {
    try {
      const token = localStorage.getItem("weathernow_token")
      
      if (token) {
        // Notify backend about logout (optional)
        await fetch(`${API_BASE_URL}/api/auth/logout`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        })
      }
    } catch (error) {
      console.error('Logout error:', error)
    } finally {
      localStorage.removeItem("weathernow_token")
      localStorage.removeItem("weathernow_user")
      setIsAuthenticated(false)
      setUser(null)
      setPreferences(null)
    }
  }

  const updatePreferences = async (newPreferences) => {
    try {
      const token = localStorage.getItem("weathernow_token")
      
      const response = await fetch(`${API_BASE_URL}/api/auth/preferences`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(newPreferences)
      })

      const data = await response.json()

      if (data.success) {
        setPreferences(data.data)
        return { success: true }
      } else {
        return { success: false, error: data.error || "Failed to update preferences" }
      }
    } catch (error) {
      console.error('Preferences update error:', error)
      return { success: false, error: "Network error. Please try again." }
    }
  }

  const saveWeatherSearch = async (location, latitude = null, longitude = null) => {
    try {
      const token = localStorage.getItem("weathernow_token")
      
      await fetch(`${API_BASE_URL}/api/auth/weather-search`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ location, latitude, longitude })
      })
    } catch (error) {
      console.error('Failed to save weather search:', error)
    }
  }

  const getWeatherHistory = async () => {
    try {
      const token = localStorage.getItem("weathernow_token")
      
      const response = await fetch(`${API_BASE_URL}/api/auth/weather-history`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })

      const data = await response.json()

      if (data.success) {
        return data.data
      } else {
        return []
      }
    } catch (error) {
      console.error('Failed to fetch weather history:', error)
      return []
    }
  }

  const value = {
    isAuthenticated,
    user,
    preferences,
    login,
    register,
    logout,
    updatePreferences,
    saveWeatherSearch,
    getWeatherHistory,
    loading,
  }

  return <AuthContext.Provider value={value}>{!loading && children}</AuthContext.Provider>
}
