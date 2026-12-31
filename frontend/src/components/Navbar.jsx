/**
 * Top navigation bar for the Ed-Tech platform.
 * Props:
 * - onSelectAuth(mode): switches the auth panel between 'login' and 'signup'
 * - activeMode: current auth mode ('login' | 'signup')
 */
export default function Navbar({ activeMode, onSelectAuth }) {
  return (
    <header className="navbar">
      <div className="navbar-inner">
        <a href="#top" className="brand">
          <span className="brand-badge" aria-hidden="true">
            E
          </span>
          <span className="brand-name">EduFlow</span>
        </a>

        <nav className="navbar-actions" aria-label="Authentication">
          <button
            type="button"
            className={`btn btn-ghost ${activeMode === 'login' ? 'is-active' : ''}`}
            onClick={() => onSelectAuth('login')}
          >
            Log In
          </button>
          <button
            type="button"
            className={`btn btn-primary ${activeMode === 'signup' ? 'is-active' : ''}`}
            onClick={() => onSelectAuth('signup')}
          >
            Create Account
          </button>
        </nav>
      </div>
    </header>
  )
}
