import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand">
          <span className="brand-mark" aria-hidden="true">Y</span>
          <span>
            YatraBuddy
            <span className="brand-sub">Trip &amp; Budget Planner</span>
          </span>
        </Link>

        {user ? (
          <nav className="nav-actions">
            <span className="nav-user" title={user.email}>
              {user.name}
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
              Log out
            </button>
          </nav>
        ) : (
          <nav className="nav-actions">
            <Link to="/login" className="btn btn-ghost btn-sm">Log in</Link>
            <Link to="/register" className="btn btn-primary btn-sm">Sign up</Link>
          </nav>
        )}
      </div>
    </header>
  );
}