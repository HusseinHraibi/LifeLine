import { useState } from 'react';
import api from '../api';
import { useAuth } from '../auth/AuthContext';
import { categories, statusLabel } from '../data/workflows';
import { ResourceFeedback, useWorkflowResource } from './WorkflowResource';

function MessageCard({ message, admin, onUpdated }) {
  const { token } = useAuth();
  const [reply, setReply] = useState(message.reply || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const newReply = reply.trim() && reply.trim() !== message.reply ? reply.trim() : undefined;

  async function save(resolve) {
    if (resolve && !window.confirm('Mark this inquiry resolved?')) return;
    setSaving(true);
    setError('');
    try {
      await api.patch(`/dashboard/admin/messages/${message.id}`, { reply: newReply, resolve }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      onUpdated();
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to save this inquiry.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <li>
      <h3>{categories[message.category]}</h3>
      <p className="dashboard-note">
        {admin && <>{message.name} · {message.email} · </>}
        <time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString()}</time>
      </p>
      <p className={`workflow-status status-${message.status}`}>{statusLabel(message.status)}</p>
      <p className="contact-message-body">{message.message}</p>
      {message.reply && <p className="contact-message-body"><strong>Administrator response</strong><br />{message.reply}</p>}
      {admin && message.status === 'open' && (
        <form className="lifeline-form workflow-form" onSubmit={event => { event.preventDefault(); save(false); }}>
          <label htmlFor={`reply-${message.id}`}>Reply</label>
          <textarea id={`reply-${message.id}`} value={reply} onChange={event => setReply(event.target.value)} maxLength={2000} disabled={saving} />
          <div className="request-form-actions">
            <button type="submit" disabled={saving || !newReply}>Save reply</button>
            <button type="button" disabled={saving} onClick={() => save(true)}>Resolve inquiry</button>
          </div>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </li>
  );
}

function ContactMessages({ admin = false, version, onUpdated }) {
  const resource = useWorkflowResource(admin ? '/dashboard/admin/messages' : '/contact/mine', version);

  function refresh() {
    resource.reload();
    onUpdated?.();
  }

  return (
    <section id="support-messages" className="dashboard-section" aria-labelledby="contact-messages-title">
      <h2 id="contact-messages-title">{admin ? 'Support inquiries' : 'My support messages'}</h2>
      <ResourceFeedback resource={resource} />
      {resource.data && !resource.error && (resource.data.messages.length ? (
        <ul className="dashboard-messages">
          {resource.data.messages.map(message => <MessageCard key={message.id} message={message} admin={admin} onUpdated={refresh} />)}
        </ul>
      ) : <p>No support messages yet.</p>)}
    </section>
  );
}

export default ContactMessages;
