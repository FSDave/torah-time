import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => setMenuOpen(false), [location.pathname]);

  const links = [
    { to: '/learn', label: 'Learn' },
    { to: '/today', label: 'Today' },
    { to: '/explore', label: 'Explore' },
    ...(user ? [
      { to: '/dashboard', label: 'Dashboard' },
      { to: '/history', label: 'History' },
      { to: '/bookmarks', label: 'Bookmarks' },
    ] : []),
    ...(isAdmin ? [{ to: '/admin', label: 'Admin' }] : []),
  ];

  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">Skip to content</a>
      <header className="navbar">
        <div className="nav-inner">
          <Link to={user ? '/dashboard' : '/'} className="brand" aria-label="Torah Time home">
            <span className="brand-he">תורה</span>
            <span className="brand-en">Torah Time</span>
          </Link>

          <button className="icon-btn nav-toggle" aria-expanded={menuOpen} aria-controls="nav-menu"
            onClick={() => setMenuOpen(o => !o)} aria-label="Toggle menu">
            {menuOpen ? '✕' : '☰'}
          </button>

          <nav id="nav-menu" className={`nav-links ${menuOpen ? 'open' : ''}`}>
            {links.map(l => <NavLink key={l.to} to={l.to}>{l.label}</NavLink>)}
            <span className="nav-sep" />
            {user ? (
              <>
                <NavLink to="/settings" className="nav-user" title="Settings">
                  <span className="avatar" aria-hidden="true">{user.displayName[0]?.toUpperCase()}</span>
                  <span className="nav-user-name">{user.displayName}</span>
                </NavLink>
                <button className="btn btn-ghost btn-sm" onClick={async () => { await logout(); navigate('/'); }}>Log out</button>
              </>
            ) : (
              <>
                <NavLink to="/settings">Settings</NavLink>
                <NavLink to="/login">Log in</NavLink>
                <Link to="/register" className="btn btn-gold btn-sm">Sign up</Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main id="main" className="main">
        <Outlet />
      </main>

      <footer className="footer">
        <p>
          Texts courtesy of <a href="https://www.sefaria.org" target="_blank" rel="noreferrer">Sefaria</a> — a living library of Jewish texts.
        </p>
        <p className="muted">Torah Time · built with React, Express &amp; SQLite</p>
      </footer>
    </div>
  );
}
