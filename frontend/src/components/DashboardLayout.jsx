/**
 * Shared shell for Student and Teacher dashboards.
 */
export default function DashboardLayout({ user, roleLabel, subtitle, onLogout, children }) {
  return (
    <div className="page-shell">
      <header className="navbar">
        <div className="navbar-inner">
          <div className="brand">
            <span className="brand-badge" aria-hidden="true">
              E
            </span>
            <span className="brand-name">EduFlow</span>
            <span className="role-pill">{roleLabel}</span>
          </div>

          <div className="navbar-actions">
            <span className="user-chip">{user.email}</span>
            <button type="button" className="btn btn-secondary" onClick={onLogout}>
              Log Out
            </button>
          </div>
        </div>
      </header>

      <main className="dashboard-main">
        <section className="dashboard-banner">
          <div>
            <span className="eyebrow">Authenticated via Email OTP + JWT</span>
            <h1>Welcome, {user.full_name}</h1>
            <p className="hero-subtitle">{subtitle}</p>
          </div>
          <div className="session-box">
            <strong>Account Status</strong>
            <span>Role: {user.role}</span>
            <span>Email Verified: {user.is_verified ? 'Yes' : 'No'}</span>
          </div>
        </section>

        <section className="dashboard-grid">{children}</section>
      </main>
    </div>
  )
}
