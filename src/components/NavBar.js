import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import '../styles/NavBar.css';

function NavBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);
  const [failedUser, setFailedUser] = useState(null);

  async function handleLogout() {
    setFailedUser(null);
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch {
      setFailedUser(user);
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <nav className="navbar">
      {user ? (
        <>
          {user.role === 'admin' ? <Link to="/admin">Admin dashboard</Link> : (
            <>
              <Link to="/">Home</Link>
              <Link to="/about">About</Link>
              <Link to="/features">Features</Link>
              <Link to="/contact">Contact</Link>
              <Link to="/requests">Blood Requests</Link>
              <Link to="/dashboard">My dashboard</Link>
            </>
          )}
          <button type="button" onClick={handleLogout} disabled={loggingOut}>
            {loggingOut ? 'Logging out…' : 'Log out'}
          </button>
          {failedUser === user && <span className="nav-auth-error" role="alert">Unable to log out. Please try again.</span>}
        </>
      ) : (
        <>
          <Link to="/requests">Blood Requests</Link>
          <Link to="/login">Log in</Link>
          <Link to="/register">Register</Link>
        </>
      )}
    </nav>
  );
}

export default NavBar;
