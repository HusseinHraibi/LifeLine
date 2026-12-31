import { useEffect, useState } from 'react';
import api from '../api';
import { useAuth } from '../auth/AuthContext';

export function useWorkflowResource(path, version = 0) {
  const { token } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    api.get(path, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal
    }).then(({ data }) => {
      if (!controller.signal.aborted) setData(data);
    }).catch(error => {
      if (!controller.signal.aborted) setError(error.response?.data?.error || 'Unable to load this section.');
    });
    return () => controller.abort();
  }, [path, token, version, revision]);

  return { data, error, reload: () => setRevision(current => current + 1) };
}

export function ResourceFeedback({ resource }) {
  if (resource.error) return (
    <div className="request-load-error">
      <p role="alert">{resource.error}</p>
      <button type="button" onClick={resource.reload}>Try again</button>
    </div>
  );
  return resource.data === null ? <p role="status">Loading…</p> : null;
}
