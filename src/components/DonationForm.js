import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../auth/AuthContext';
import bloodCompatibility from '../data/bloodCompatibility';
import bloodTypes from '../data/bloodTypes';

function DonationForm({ request }) {
  const { bloodType, isDemo, acceptsOffers } = request;
  const { user, token } = useAuth();
  const [donorType, setDonorType] = useState('');
  const [result, setResult] = useState('');
  const [compatible, setCompatible] = useState(false);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  function handleChange(e) {
    setDonorType(e.target.value);
    setResult('');
    setCompatible(false);
    setError('');
  }

  function handleSubmit(e) {
    e.preventDefault();

    if (donorType === '') {
      setResult('Please select your blood type.');
      return;
    }

    // Look up the request's recipient type, then check the selected donor type.
    const allowedDonors = bloodCompatibility[bloodType];
    const matches = allowedDonors.includes(donorType);
    setCompatible(matches);
    if (matches) {
      setResult('Your blood type is potentially compatible for red blood cell donation to this request.');
    } else {
      setResult('Your blood type is not listed as compatible for red blood cell donation to this request. You can check another request.');
    }
  }

  async function makeOffer(event) {
    event.preventDefault();
    setSending(true);
    setError('');
    try {
      await api.post('/offers', { requestId: request.id, bloodType: donorType, note }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSent(true);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to submit your offer.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="donation-form">
      <form onSubmit={handleSubmit}>
        <h3>Check your blood type</h3>
        <label>
          Your blood type
          <select value={donorType} onChange={handleChange} disabled={sending}>
            <option value="">Select blood type</option>
            {bloodTypes.map((type) => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={sending}>Check compatibility</button>
      </form>
      <p role="status">{result}</p>
      <p className="donation-note">Blood type alone does not determine donation eligibility. Hospital screening and cross-matching are required. This check applies to red blood cells, not plasma or platelets.</p>
      {compatible && !acceptsOffers && <p>{isDemo ? 'Demo requests do not accept offers.' : 'This request is not accepting offers.'}</p>}
      {compatible && acceptsOffers && !user && <p><Link to="/login" state={{ returnToRequests: true }}>Log in</Link> to offer to help.</p>}
      {sent && <p role="status">Offer submitted. Track it in <Link to="/dashboard">My dashboard</Link>.</p>}
      {compatible && acceptsOffers && user?.role === 'user' && !sent && (
        <form className="lifeline-form" onSubmit={makeOffer}>
          <label htmlFor={`offer-note-${request.id}`}>Private note for the requester (optional)</label>
          <textarea id={`offer-note-${request.id}`} value={note} onChange={event => setNote(event.target.value)} maxLength={1000} disabled={sending} />
          <button type="submit" disabled={sending}>{sending ? 'Submitting…' : 'Offer to help'}</button>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
    </div>
  );
}

export default DonationForm;
