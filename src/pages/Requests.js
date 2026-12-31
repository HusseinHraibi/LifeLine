import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import RequestPanel from '../components/RequestPanel';

function Requests() {
  const { user } = useAuth();
  if (user?.role === 'admin') return <Navigate to="/admin" replace />;
  return (
    <main className="requests-page">
      <header className="requests-heading">
        <h1>Blood Requests</h1>
        <p>Find blood requests across Lebanon. Start with the blood type, then check the hospital and units needed.</p>
        <p className="requests-note">Demo requests are fictional examples. Lifeline does not notify hospitals.</p>
      </header>
      <RequestPanel />
    </main>
  );
}

export default Requests;
