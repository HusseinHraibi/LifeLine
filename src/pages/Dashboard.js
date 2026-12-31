import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import AccountManager from '../components/AccountManager';
import ContactMessages from '../components/ContactMessages';
import { AdminOffers, UserOffers } from '../components/OfferPanels';
import RequestPanel from '../components/RequestPanel';
import { ResourceFeedback, useWorkflowResource } from '../components/WorkflowResource';
import '../styles/Dashboard.css';

export function UserDashboard() {
  const { user } = useAuth();
  const [version, setVersion] = useState(0);

  return (
    <main className="requests-page dashboard-page">
      <header className="requests-heading"><h1>My dashboard</h1></header>
      <nav className="dashboard-links" aria-label="My dashboard sections">
        <Link to="#my-requests">My requests</Link>
        <Link to="#incoming-offers">Incoming offers</Link>
        <Link to="#submitted-offers">Submitted offers</Link>
        <Link to="#support-messages">Support</Link>
      </nav>
      <section className="dashboard-section" aria-labelledby="profile-title">
        <h2 id="profile-title">My profile</h2>
        <dl className="dashboard-profile">
          <div><dt>Name</dt><dd>{user.name}</dd></div>
          <div><dt>Email</dt><dd>{user.email}</dd></div>
          <div><dt>Role</dt><dd>{user.role}</dd></div>
        </dl>
      </section>
      <section id="my-requests" className="dashboard-section" aria-labelledby="dashboard-requests-title">
        <RequestPanel scope="mine" onUpdated={() => setVersion(current => current + 1)} />
      </section>
      <UserOffers version={version} />
      <ContactMessages />
    </main>
  );
}

export function AdminDashboard() {
  const [version, setVersion] = useState(0);
  const resource = useWorkflowResource('/dashboard/admin/stats', version);
  const stats = resource.data?.stats;
  const refresh = () => setVersion(current => current + 1);

  return (
    <main className="requests-page dashboard-page">
      <header className="requests-heading"><h1>Admin dashboard</h1></header>
      <nav className="dashboard-links" aria-label="Admin sections">
        <Link to="#admin-users">Accounts</Link>
        <Link to="#admin-requests">Blood requests</Link>
        <Link to="#admin-offers">Donation offers</Link>
        <Link to="#support-messages">Support</Link>
      </nav>
      <section className="dashboard-section" aria-labelledby="admin-stats-title">
        <h2 id="admin-stats-title">Overview</h2>
        <ResourceFeedback resource={resource} />
        {stats && !resource.error && (
          <dl className="dashboard-profile dashboard-stats">
            <div><dt>Registered accounts</dt><dd>{stats.users}</dd></div>
            <div><dt>Blood requests</dt><dd>{stats.requests}</dd></div>
            <div><dt>Open requests</dt><dd>{stats.openRequests}</dd></div>
            <div><dt>Pending offers</dt><dd>{stats.pendingOffers}</dd></div>
            <div><dt>Open support inquiries</dt><dd>{stats.openMessages}</dd></div>
          </dl>
        )}
      </section>
      <AccountManager version={version} onUpdated={refresh} />
      <section id="admin-requests" className="dashboard-section" aria-labelledby="dashboard-requests-title">
        <RequestPanel scope="admin" version={version} onUpdated={refresh} />
      </section>
      <AdminOffers version={version} onUpdated={refresh} />
      <ContactMessages admin version={version} onUpdated={refresh} />
    </main>
  );
}
