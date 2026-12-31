import { useState } from 'react';
import api from '../api';
import { useAuth } from '../auth/AuthContext';
import { ResourceFeedback, useWorkflowResource } from './WorkflowResource';

function AccountRow({ account, onUpdated }) {
  const { token } = useAuth();
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState({ name: account.name, email: account.email });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const endpoint = `/dashboard/admin/users/${account.id}`;

  async function change(action) {
    if (action === 'delete' && !window.confirm('Delete this regular account, its requests, and linked offers? Support history is kept.')) return;
    if (action === 'suspend' && !window.confirm('Suspend this account and sign this user out?')) return;
    setSaving(true);
    setError('');
    const config = { headers: { Authorization: `Bearer ${token}` } };
    try {
      if (action === 'edit') {
        await api.put(endpoint, values, config);
        setEditing(false);
      } else if (action === 'delete') {
        await api.delete(endpoint, config);
      } else {
        await api.patch(`${endpoint}/status`, { suspended: action === 'suspend' }, config);
      }
      onUpdated();
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to update the account.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <li>
      <h3>{account.name}</h3>
      <p className="dashboard-note">{account.email}</p>
      <p className={`workflow-status ${account.suspended ? 'status-cancelled' : 'status-open'}`}>
        {account.suspended ? 'Suspended' : 'Active'}
      </p>
      {editing ? (
        <form className="lifeline-form workflow-form" onSubmit={event => { event.preventDefault(); change('edit'); }}>
          <label htmlFor={`user-name-${account.id}`}>Name</label>
          <input id={`user-name-${account.id}`} value={values.name} onChange={event => setValues({ ...values, name: event.target.value })} maxLength={100} required disabled={saving} />
          <label htmlFor={`user-email-${account.id}`}>Email</label>
          <input id={`user-email-${account.id}`} type="email" value={values.email} onChange={event => setValues({ ...values, email: event.target.value })} maxLength={254} required disabled={saving} />
          <div className="request-form-actions">
            <button type="submit" disabled={saving}>Save account</button>
            <button type="button" onClick={() => setEditing(false)} disabled={saving}>Cancel</button>
          </div>
        </form>
      ) : (
        <div className="request-card-actions workflow-actions">
          <button type="button" disabled={saving} onClick={() => {
            setValues({ name: account.name, email: account.email });
            setError('');
            setEditing(true);
          }}>Edit account</button>
          <button type="button" disabled={saving} onClick={() => change(account.suspended ? 'reactivate' : 'suspend')}>
            {account.suspended ? 'Reactivate' : 'Suspend'}
          </button>
          <button type="button" disabled={saving} onClick={() => change('delete')}>Delete account</button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </li>
  );
}

export default function AccountManager({ version, onUpdated }) {
  const resource = useWorkflowResource('/dashboard/admin/users', version);
  return (
    <section className="dashboard-section" id="admin-users" aria-labelledby="admin-users-title">
      <h2 id="admin-users-title">Regular user accounts</h2>
      <ResourceFeedback resource={resource} />
      {resource.data && !resource.error && (resource.data.users.length ? (
        <ul className="dashboard-messages">
          {resource.data.users.map(account => <AccountRow key={account.id} account={account} onUpdated={onUpdated} />)}
        </ul>
      ) : <p>No regular user accounts yet.</p>)}
    </section>
  );
}
