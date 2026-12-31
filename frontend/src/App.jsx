import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { fetchCurrentUser } from './api/authApi.js'
import ClassroomPage from './pages/ClassroomPage.jsx'
import HomePage from './pages/HomePage.jsx'
import StudentDashboard from './pages/StudentDashboard.jsx'
import TeacherDashboard from './pages/TeacherDashboard.jsx'
import {
  clearAuthSession,
  getAuthToken,
  getDashboardPath,
  getStoredUser,
  saveAuthSession,
} from './utils/authSession.js'
import './App.css'

function RequireAuth({ user, role = null, children }) {
  if (!user) {
    return <Navigate to="/" replace />
  }
  if (role && user.role !== role) {
    return <Navigate to={getDashboardPath(user.role)} replace />
  }
  return children
}

function AppRoutes() {
  const navigate = useNavigate()
  const [user, setUser] = useState(() => (getAuthToken() ? getStoredUser() : null))

  useEffect(() => {
    const token = getAuthToken()
    if (!token) return

    let active = true
    fetchCurrentUser(token)
      .then((freshUser) => {
        if (!active) return
        saveAuthSession(token, freshUser)
        setUser(freshUser)
      })
      .catch(() => {
        if (!active) return
        clearAuthSession()
        setUser(null)
      })

    return () => {
      active = false
    }
  }, [])

  function handleAuthSuccess(authData) {
    saveAuthSession(authData.access_token, authData.user)
    setUser(authData.user)
    navigate(getDashboardPath(authData.user.role), { replace: true })
  }

  function handleLogout() {
    clearAuthSession()
    setUser(null)
    navigate('/', { replace: true })
  }

  return (
    <Routes>
      <Route
        path="/"
        element={
          user ? (
            <Navigate to={getDashboardPath(user.role)} replace />
          ) : (
            <HomePage onAuthSuccess={handleAuthSuccess} />
          )
        }
      />
      <Route
        path="/student-dashboard"
        element={
          <RequireAuth user={user} role="student">
            <StudentDashboard user={user} onLogout={handleLogout} />
          </RequireAuth>
        }
      />
      <Route
        path="/teacher-dashboard"
        element={
          <RequireAuth user={user} role="teacher">
            <TeacherDashboard user={user} onLogout={handleLogout} />
          </RequireAuth>
        }
      />
      <Route
        path="/classrooms/:classroomId"
        element={
          <RequireAuth user={user}>
            <ClassroomPage user={user} onLogout={handleLogout} />
          </RequireAuth>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}
