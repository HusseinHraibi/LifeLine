import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../auth/AuthContext';
import RequestCard from './RequestCard';
import RequestForm from './RequestForm';
import bloodTypes from '../data/bloodTypes';
import { requestStatuses } from '../data/workflows';
import '../styles/Requests.css';

function RequestPanel({ scope, version = 0, onUpdated }) {
  const { user, token } = useAuth();
  const endpoint = scope ? `/requests/${scope}` : '/requests';
  const ListHeading = scope ? 'h3' : 'h2';
  const config = useMemo(() => token ? { headers: { Authorization: `Bearer ${token}` } } : {}, [token]);
  const [requestList, setRequestList] = useState([]);
  const [selectedType, setSelectedType] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [revision, setRevision] = useState(0);
  const [editingRequest, setEditingRequest] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [closing, setClosing] = useState(false);
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const formPosition = useRef(null);
  const actionsDisabled = saving || closing || deletingId !== null;

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');

    api.get(endpoint, { ...config, signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setRequestList(data.requests);
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setLoadError(error.response?.data?.error || 'Unable to load blood requests.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [config, endpoint, revision, version]);

  const visibleRequests = requestList.filter((request) => {
    return (!selectedType || request.bloodType === selectedType) && (!selectedStatus || request.status === selectedStatus);
  });

  function reloadRequests() {
    setRevision(current => current + 1);
  }

  function startEdit(request) {
    setEditingRequest(request);
    setNotice('');
    setActionError('');
    formPosition.current?.scrollIntoView?.({ block: 'start' });
  }

  async function saveRequest(values) {
    setSaving(true);
    setNotice('');
    setActionError('');

    try {
      if (editingRequest) {
        await api.put(`/requests/${editingRequest.id}`, values, config);
        setNotice('Blood request updated.');
      } else {
        await api.post('/requests', values, config);
        setNotice('Your request has been added.');
      }
      setEditingRequest(null);
      setSelectedType('');
      setSelectedStatus('');
      reloadRequests();
      onUpdated?.();
      return true;
    } catch (error) {
      setActionError(error.response?.data?.error || 'Unable to save the blood request.');
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function deleteRequest(request) {
    if (!window.confirm('Delete this blood request and all its donation offers?')) return;

    setDeletingId(request.id);
    setNotice('');
    setActionError('');
    try {
      await api.delete(`/requests/${request.id}`, config);
      setEditingRequest(current => current?.id === request.id ? null : current);
      setNotice('Blood request deleted.');
      reloadRequests();
      onUpdated?.();
    } catch (error) {
      setActionError(error.response?.data?.error || 'Unable to delete the blood request.');
    } finally {
      setDeletingId(null);
    }
  }

  async function closeRequest(request, status) {
    const question = status === 'fulfilled'
      ? 'Mark this request fulfilled? Confirm only after the donation has been arranged and confirmed outside Lifeline.'
      : 'Cancel this request and close its active donation offers?';
    if (!window.confirm(question)) return;
    setClosing(true);
    setNotice('');
    setActionError('');
    try {
      await api.patch(`/requests/${request.id}/status`, { status }, config);
      setEditingRequest(current => current?.id === request.id ? null : current);
      setNotice(`Blood request ${status}.`);
      reloadRequests();
      onUpdated?.();
    } catch (error) {
      setActionError(error.response?.data?.error || 'Unable to close the blood request.');
    } finally {
      setClosing(false);
    }
  }

  return (
    <>
      {scope && (
        <>
          <h2 id="dashboard-requests-title">{scope === 'mine' ? 'My blood requests' : 'All blood requests'}</h2>
          {!loading && !loadError && (
            <p className="dashboard-count"><strong>{requestList.length}</strong> total requests</p>
          )}
          <p className="dashboard-note">Demo requests are fictional examples. Lifeline does not notify hospitals.</p>
        </>
      )}
      {token ? (
        <div ref={formPosition}>
          {(user?.role === 'user' || editingRequest) && <RequestForm
            key={editingRequest?.id ?? 'new'}
            request={editingRequest}
            onSave={saveRequest}
            onCancel={() => { setEditingRequest(null); setActionError(''); }}
            saving={saving}
            disabled={actionsDisabled}
          />}
        </div>
      ) : <p><Link to="/login">Log in</Link> to add or manage your requests.</p>}
      {notice && <p role="status">{notice}</p>}
      {actionError && <p className="form-message" role="alert">{actionError}</p>}
      <div className="request-filter">
        <label htmlFor="filter-type">Filter by blood type</label>
        <select id="filter-type" value={selectedType} onChange={(e) => setSelectedType(e.target.value)}>
          <option value="">All blood types</option>
          {bloodTypes.map((type) => <option key={type} value={type}>{type}</option>)}
        </select>
      </div>
      <div className="request-filter">
        <label htmlFor="filter-status">Filter by status</label>
        <select id="filter-status" value={selectedStatus} onChange={event => setSelectedStatus(event.target.value)}>
          <option value="">All statuses</option>
          {Object.entries(requestStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <ListHeading className="requests-list-heading">
        {loading || loadError ? 'Requests' : `Requests (${visibleRequests.length})`}
      </ListHeading>
      {loading && <p role="status">Loading blood requests…</p>}
      {loadError && (
        <div className="request-load-error">
          <p role="alert">{loadError}</p>
          <button type="button" onClick={reloadRequests}>Try again</button>
        </div>
      )}
      {!loading && !loadError && (
        <div className="requests-list">
          {visibleRequests.length === 0 && <p>No matching requests.</p>}
          {visibleRequests.map(request => {
            const canManage = token && request.canManage;
            return (
              <RequestCard
                key={request.id}
                request={request}
                onEdit={canManage ? () => startEdit(request) : undefined}
                onDelete={canManage ? () => deleteRequest(request) : undefined}
                onClose={canManage ? status => closeRequest(request, status) : undefined}
                showChecker={!scope}
                actionsDisabled={actionsDisabled}
                deleting={deletingId === request.id}
              />
            );
          })}
        </div>
      )}
    </>
  );
}

export default RequestPanel;
