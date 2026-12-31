import { useState } from 'react'
import Navbar from '../components/Navbar.jsx'
import AuthForm from '../components/AuthForm.jsx'

const TRACKS = [
  {
    role: 'student',
    badge: 'For Students',
    title: 'Learn step by step',
    points: [
      'Explore structured courses and interactive lessons',
      'Track completed modules and quiz progress',
      'Save notes and continue where you left off',
    ],
    cta: 'Start as a Student',
  },
  {
    role: 'teacher',
    badge: 'For Teachers',
    title: 'Teach with clarity',
    points: [
      'Publish courses organized into modules and lessons',
      'Share assignments and review student progress',
      'Manage enrollments from one clean dashboard',
    ],
    cta: 'Start as a Teacher',
  },
]

export default function HomePage({ onAuthSuccess }) {
  const [authMode, setAuthMode] = useState('signup')
  const [role, setRole] = useState('student')

  function handleQuickStart(selectedRole, selectedMode = 'signup') {
    setRole(selectedRole)
    setAuthMode(selectedMode)
    const authElement = document.getElementById('auth-panel')
    authElement?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return (
    <div id="top" className="page-shell">
      <Navbar activeMode={authMode} onSelectAuth={(mode) => handleQuickStart(role, mode)} />

      <main className="landing-main">
        <section className="hero-grid">
          <div className="hero-copy">
            <span className="eyebrow">Interactive Learning Platform</span>
            <h1>Learn faster. Teach smarter. All in one place.</h1>
            <p className="hero-subtitle">
              EduFlow brings students and teachers together with structured
              courses, clear progress tracking, and focused classrooms.
            </p>

            <div className="hero-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleQuickStart('student', 'signup')}
              >
                Create Student Account
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => handleQuickStart('teacher', 'signup')}
              >
                Create Teacher Account
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => handleQuickStart(role, 'login')}
              >
                Already have an account? Log In
              </button>
            </div>

            <div className="tracks-grid">
              {TRACKS.map((track) => (
                <article
                  key={track.role}
                  className={`track-card ${role === track.role ? 'is-highlighted' : ''}`}
                >
                  <span className="track-badge">{track.badge}</span>
                  <h3>{track.title}</h3>
                  <ul>
                    {track.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    className="track-link"
                    onClick={() => handleQuickStart(track.role, 'signup')}
                  >
                    {track.cta} →
                  </button>
                </article>
              ))}
            </div>
          </div>

          <div id="auth-panel" className="hero-auth">
            <AuthForm
              mode={authMode}
              role={role}
              onModeChange={setAuthMode}
              onRoleChange={setRole}
              onAuthSuccess={onAuthSuccess}
            />
          </div>
        </section>
      </main>
    </div>
  )
}
