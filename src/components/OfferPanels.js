import { useState } from 'react';
import api from '../api';
import { useAuth } from '../auth/AuthContext';
import { statusLabel } from '../data/workflows';
import { ResourceFeedback, useWorkflowResource } from './WorkflowResource';

function OfferCard({ offer, mode, onUpdated }) {
  const { token } = useAuth();
  const [note, setNote] = useState(mode === 'incoming' ? offer.requesterReply || '' : offer.donorNote || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const admin = mode === 'admin';
  const active = ['pending', 'accepted'].includes(offer.status);
  const open = offer.requestStatus === 'open';

  async function act(action) {
    if (action === 'decline' && !window.confirm('Decline this donation offer?')) return;
    if (action === 'withdraw' && !window.confirm('Withdraw your donation offer?')) return;
    if (action === 'moderate' && !window.confirm('Close this donation offer?')) return;
    setSaving(true);
    setError('');
    try {
      await api.patch(`/offers/${offer.id}`, { action, note }, { headers: { Authorization: `Bearer ${token}` } });
      onUpdated();
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to update this offer.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <li>
      <h3>{offer.hospital}</h3>
      <p className="dashboard-note">{offer.area} · Request {statusLabel(offer.requestStatus).toLowerCase()}</p>
      {admin ? <p>{offer.donorName} offered to help {offer.requesterName}.</p> : (
        <p>{mode === 'incoming' ? `From ${offer.donorName}` : `For ${offer.requesterName}`} · Donor blood type {offer.donorBloodType}</p>
      )}
      <p className={`workflow-status status-${offer.status}`}>{statusLabel(offer.status)}</p>
      {!admin && offer.donorNote && <p className="contact-message-body"><strong>Donor note</strong><br />{offer.donorNote}</p>}
      {!admin && offer.requesterReply && <p className="contact-message-body"><strong>Requester reply</strong><br />{offer.requesterReply}</p>}
      {!admin && offer.status === 'accepted' && <p className="dashboard-note">An accepted offer is a plan to coordinate. It does not confirm donation or medical eligibility.</p>}

      {!admin && open && offer.status === 'accepted' && (
        <form className="lifeline-form workflow-form" onSubmit={event => { event.preventDefault(); act('message'); }}>
          <label htmlFor={`offer-message-${offer.id}`}>Private coordination message</label>
          <textarea id={`offer-message-${offer.id}`} value={note} onChange={event => setNote(event.target.value)} maxLength={1000} required disabled={saving} />
          <button type="submit" disabled={saving}>Save message</button>
        </form>
      )}
      <div className="request-card-actions workflow-actions">
        {open && mode === 'incoming' && offer.status === 'pending' && (
          <>
            <button type="button" onClick={() => act('accept')} disabled={saving}>Accept</button>
            <button type="button" onClick={() => act('decline')} disabled={saving}>Decline</button>
          </>
        )}
        {open && mode === 'submitted' && active && <button type="button" onClick={() => act('withdraw')} disabled={saving}>Withdraw offer</button>}
        {admin && active && <button type="button" onClick={() => act('moderate')} disabled={saving}>Close offer</button>}
      </div>
      {error && <p role="alert">{error}</p>}
    </li>
  );
}

function OfferSection({ title, id, offers, mode, resource, onUpdated }) {
  return (
    <section id={id} className="dashboard-section" aria-label={title}>
      <h2>{title}</h2>
      <ResourceFeedback resource={resource} />
      {offers && !resource.error && (offers.length ? (
        <ul className="dashboard-messages">
          {offers.map(offer => <OfferCard key={offer.id} offer={offer} mode={mode} onUpdated={onUpdated} />)}
        </ul>
      ) : <p>No offers yet.</p>)}
    </section>
  );
}

export function UserOffers({ version, onUpdated }) {
  const resource = useWorkflowResource('/offers/mine', version);
  function refresh() {
    resource.reload();
    onUpdated?.();
  }
  return (
    <>
      <OfferSection title="Incoming donation offers" id="incoming-offers" offers={resource.data?.incoming} mode="incoming" resource={resource} onUpdated={refresh} />
      <OfferSection title="My submitted donation offers" id="submitted-offers" offers={resource.data?.submitted} mode="submitted" resource={resource} onUpdated={refresh} />
    </>
  );
}

export function AdminOffers({ version, onUpdated }) {
  const resource = useWorkflowResource('/offers/admin', version);
  function refresh() {
    resource.reload();
    onUpdated();
  }
  return <OfferSection title="Donation offers" id="admin-offers" offers={resource.data?.offers} mode="admin" resource={resource} onUpdated={refresh} />;
}
