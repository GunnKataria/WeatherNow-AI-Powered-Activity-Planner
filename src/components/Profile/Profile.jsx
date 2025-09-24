"use client"

import React, { useState, useEffect } from "react"
import { useAuth } from "../../contexts/AuthContext"
import { useCalendar } from "../../contexts/CalendarContext"
import { useTheme } from "../../contexts/ThemeContext"
import { useWeather } from "../../contexts/WeatherContext"
import Toast from "../UI/Toast"
import "./Profile.css"

function Profile() {
  const { user, logout, preferences, updatePreferences } = useAuth()
  const { isAuthorized, authorizeCalendar, signOutFromCalendar, gapiLoaded, gisLoaded } = useCalendar()
  const { theme, units, language } = useTheme()
  const { recentSearches } = useWeather()
  const [toast, setToast] = useState(null)
  const { translate } = useTheme()
  const [weatherHistory, setWeatherHistory] = useState([])
  const [loadingHistory, setLoadingHistory] = useState(false)

  const handleConnectCalendar = async () => {
    if (!gapiLoaded || !gisLoaded) {
      setToast({ type: "error", message: "Google API is still loading. Please try again in a moment." })
      return
    }

    try {
      await authorizeCalendar()
    } catch (error) {
      console.error("Calendar connection error:", error)
      setToast({ type: "error", message: "Failed to connect to Google Calendar" })
    }
  }

  const handleDisconnectCalendar = async () => {
    try {
      await signOutFromCalendar()
    } catch (error) {
      console.error("Calendar disconnection error:", error)
      setToast({ type: "error", message: "Failed to disconnect from Google Calendar" })
    }
  }

  const getConnectionStatus = () => {
    if (!gapiLoaded || !gisLoaded) {
      return "Loading..."
    }
    return isAuthorized ? "Connected" : "Not connected"
  }

  const handleLogout = async () => {
    try {
      await logout()
      setToast({ type: "success", message: "Logged out successfully" })
    } catch (error) {
      setToast({ type: "error", message: "Failed to logout" })
    }
  }

  const { getWeatherHistory } = useAuth()

  const loadWeatherHistory = async () => {
    setLoadingHistory(true)
    try {
      const history = await getWeatherHistory()
      setWeatherHistory(history)
    } catch (error) {
      console.error('Failed to load weather history:', error)
    } finally {
      setLoadingHistory(false)
    }
  }

  // Load weather history on component mount
  useEffect(() => {
    loadWeatherHistory()
  }, [])

  return (
    <div className="profile-container">
      <div className="profile-header">
        <h1>{translate("yourProfile")}</h1>
        <p>{translate("profileTabDescription")}</p>
      </div>

      <div className="profile-content">
        <div className="profile-card user-info">
          <div className="card-header">
            <h2>{translate("accountInformation")}</h2>
          </div>
          <div className="card-content">
            <div className="profile-avatar">{user?.name?.charAt(0).toUpperCase() || "U"}</div>
            <div className="profile-details">
              <div className="detail-item">
                <span className="detail-label">{translate("name")}</span>
                <span className="detail-value">{user?.name || "User"}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">{translate("email")}</span>
                <span className="detail-value">{user?.email || "No email provided"}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">{translate("memSince")}</span>
                <span className="detail-value">
                  {user?.created_at ? new Date(user.created_at).toLocaleDateString() : "Unknown"}
                </span>
              </div>
              {user?.last_login && (
                <div className="detail-item">
                  <span className="detail-label">Last Login</span>
                  <span className="detail-value">
                    {new Date(user.last_login).toLocaleString()}
                  </span>
                </div>
              )}
            </div>
            <div className="profile-actions">
              <button className="logout-button" onClick={handleLogout}>
                Logout
              </button>
            </div>
          </div>
        </div>

        <div className="profile-card integrations">
          <div className="card-header">
            <h2>{translate("connServices")}</h2>
          </div>
          <div className="card-content">
            <div className="integration-item">
              <div className="integration-info">
                <div className="integration-icon">📅</div>
                <div className="integration-details">
                  <h3>{translate("googleCalendar")}</h3>
                  <p>{getConnectionStatus()}</p>
                </div>
              </div>
              <button
                className={`integration-button ${isAuthorized ? "disconnect" : "connect"}`}
                onClick={isAuthorized ? handleDisconnectCalendar : handleConnectCalendar}
                disabled={!gapiLoaded || !gisLoaded}
              >
                {!gapiLoaded || !gisLoaded ? "Loading..." : isAuthorized ? "Disconnect" : "Connect"}
              </button>
            </div>
          </div>
        </div>

        <div className="profile-card preferences">
          <div className="card-header">
            <h2>{translate("preferences")}</h2>
          </div>
          <div className="card-content">
            <div className="preference-item">
              <span className="preference-label">{translate("theme")}</span>
              <span className="preference-value">
                {preferences?.theme === "light" ? "Light Mode" : "Dark Mode"}
              </span>
            </div>
            <div className="preference-item">
              <span className="preference-label">{translate("tempUnit")}</span>
              <span className="preference-value">
                {preferences?.units === "metric" ? "Celsius (°C)" : "Fahrenheit (°F)"}
              </span>
            </div>
            <div className="preference-item">
              <span className="preference-label">{translate("language")}</span>
              <span className="preference-value">{language === "en" ? "English" : "German"}</span>
            </div>
            <div className="preference-item">
              <span className="preference-label">Default Location</span>
              <span className="preference-value">
                {preferences?.default_location || "Not set"}
              </span>
            </div>
            <div className="preference-item">
              <span className="preference-label">Weather Alerts</span>
              <span className="preference-value">
                {preferences?.weather_alerts ? "Enabled" : "Disabled"}
              </span>
            </div>
          </div>
        </div>

        <div className="profile-card weather-history">
          <div className="card-header">
            <h2>Weather Search History</h2>
            <button 
              className="refresh-button" 
              onClick={loadWeatherHistory}
              disabled={loadingHistory}
            >
              {loadingHistory ? "Loading..." : "Refresh"}
            </button>
          </div>
          <div className="card-content">
            {weatherHistory.length > 0 ? (
              <ul className="weather-history-list">
                {weatherHistory.map((search, index) => (
                  <li key={index} className="weather-history-item">
                    <span className="search-icon">📍</span>
                    <div className="search-details">
                      <span className="search-location">{search.location}</span>
                      <span className="search-date">
                        {new Date(search.searched_at).toLocaleString()}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="no-history">No weather search history available</p>
            )}
          </div>
        </div>

        <div className="profile-card recent-searches">
          <div className="card-header">
            <h2>{translate("recSearch")}</h2>
          </div>
          <div className="card-content">
            {recentSearches.length > 0 ? (
              <ul className="searches-list">
                {recentSearches.map((city, index) => (
                  <li key={index} className="search-item">
                    <span className="search-icon">📍</span>
                    <span className="search-city">{city}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="no-searches">{translate("noRecSearch")}</p>
            )}
          </div>
        </div>
      </div>

      {toast && <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />}
    </div>
  )
}

export default Profile
