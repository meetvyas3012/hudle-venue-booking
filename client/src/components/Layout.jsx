import { NavLink, Link, Outlet } from 'react-router-dom';

export default function Layout() {
  return (
    <div className="app">
      <header className="topbar">
        <div className="container topbar__inner">
          <Link to="/" className="brand" aria-label="PlaySpot home">
            <span className="brand__mark" aria-hidden="true">
              ●
            </span>
            PlaySpot
          </Link>
          <nav className="nav" aria-label="Main">
            <NavLink to="/" end>
              Venues
            </NavLink>
            <NavLink to="/bookings">My bookings</NavLink>
            <NavLink to="/admin">Admin</NavLink>
          </nav>
        </div>
      </header>
      <main className="container main">
        <Outlet />
      </main>
      <footer className="footer">
        <div className="container">PlaySpot · Find a court, pick a slot, play.</div>
      </footer>
    </div>
  );
}
