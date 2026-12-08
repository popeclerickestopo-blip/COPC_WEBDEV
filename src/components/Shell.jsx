import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { api, MODE } from '../api/index.js';
import { useAuth } from '../auth.jsx';
import { useCatalog, useData } from '../data.jsx';
import { Avatar, ErrorBox, Icon, Spinner, useAsync } from '../ui.jsx';
import { ROLE_LABEL } from '../lib/fmt.js';
import { isWaiting } from '../lib/stats.js';

const NAV = {
  faculty: [
    { to: '/', label: 'Dashboard', icon: 'dashboard', end: true },
    { to: '/submit', label: 'Submit evidence', icon: 'upload' },
  ],
  head: [
    { to: '/', label: 'Dashboard', icon: 'dashboard', end: true },
    { to: '/assign', label: 'Assign requests', icon: 'assign' },
    { to: '/status', label: 'Program status', icon: 'folder' },
    { to: '/reports', label: 'Reports', icon: 'chart' },
  ],
  coordinator: [
    { to: '/', label: 'Dashboard', icon: 'dashboard', end: true },
    { to: '/review', label: 'Review queue', icon: 'check', badge: true },
    { to: '/programs', label: 'Programs', icon: 'folder' },
    { to: '/reports', label: 'Reports', icon: 'chart' },
    { to: '/setup', label: 'Setup', icon: 'gear' },
  ],
};

export default function Shell() {
  const { user, logout } = useAuth();
  const { data, error, reload } = useData();
  if (error && !data) return <div className="boot"><ErrorBox error={error} onRetry={reload} /></div>;
  if (!data) return <div className="boot"><Spinner label="Loading COPC Monitor…" /></div>;
  return <Frame user={user} logout={logout} />;
}

function Frame({ user, logout }) {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const { semester } = useCatalog();
  useEffect(() => setOpen(false), [location.pathname]);

  const { data: reqs, reload } = useAsync(
    () => (user.role === 'coordinator' ? api.requests({ semesterId: semester.id }) : Promise.resolve([])),
    [user.role, semester.id],
  );
  useEffect(() => {
    window.addEventListener('copc:changed', reload);
    return () => window.removeEventListener('copc:changed', reload);
  }, [reload]);
  const waiting = (reqs || []).filter(isWaiting).length;

  return (
    <div className="app">
      <a href="#main" className="skip">Skip to content</a>
      <header className="topbar">
        <button className="icon-btn" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}><Icon name="menu" /></button>
        <strong>COPC Monitor</strong>
      </header>
      <aside className={`sidebar${open ? ' open' : ''}`} aria-label="Main navigation">
        <div className="brand"><strong>COPC Monitor</strong><span>Program compliance tracking</span></div>
        <nav>
          {NAV[user.role].map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className="nav-item">
              <Icon name={n.icon} /><span>{n.label}</span>
              {n.badge && waiting > 0 && <em className="badge" aria-label={`${waiting} waiting`}>{waiting}</em>}
            </NavLink>
          ))}
          <button className="nav-item" onClick={() => logout()}><Icon name="logout" /><span>Logout</span></button>
        </nav>
        <div className="sidebar-foot">
          {MODE === 'demo' && <p className="demo-tag">Demo mode: sample data saved in this browser</p>}
          <div className="usercard"><Avatar name={user.name} /><div><strong>{user.name}</strong><span>{ROLE_LABEL[user.role]}</span></div></div>
        </div>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <main id="main" className="main"><Outlet /></main>
    </div>
  );
}
