import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../auth/AuthContext';
import '../styles/Forms.css';
import '../styles/Auth.css';

function AuthPage({ register = false }) {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const returnToRequests = location.state?.returnToRequests === true;

  if (user) {
    const destination = user.role === 'admin' ? '/admin' : returnToRequests ? '/requests' : '/';
    return <Navigate to={destination} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      if (register) {
        await api.post('/auth/register', { name, email, password });
        navigate('/login', { replace: true, state: { registered: true, returnToRequests } });
      } else {
        await login(email, password);
      }
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to reach the server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <h1>{register ? 'Register' : 'Log in'}</h1>
      {!register && location.state?.registered && <p role="status">Account created. You can now log in.</p>}
      <form className="lifeline-form" onSubmit={handleSubmit}>
        {register && (
          <>
            <label htmlFor="account-name">Name</label>
            <input id="account-name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} maxLength={100} required />
          </>
        )}
        <label htmlFor="account-email">Email</label>
        <input id="account-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} required />

        <label htmlFor="account-password">Password</label>
        {register && <p id="password-hint" className="auth-hint">Use at least 15 characters.</p>}
        <input
          id="account-password"
          type="password"
          autoComplete={register ? 'new-password' : 'current-password'}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-describedby={register ? 'password-hint' : undefined}
          minLength={register ? 15 : undefined}
          maxLength={72}
          required
        />

        <button type="submit" disabled={submitting}>
          {submitting ? 'Please wait…' : register ? 'Create account' : 'Log in'}
        </button>
        {error && <p className="form-message" role="alert">{error}</p>}
      </form>
      {register ? <p>Already have an account? <Link to="/login" state={{ returnToRequests }}>Log in</Link></p> : (
        <p>Need an account? <Link to="/register" state={{ returnToRequests }}>Register</Link></p>
      )}
    </main>
  );
}

export default AuthPage;
