import '../styles/RequestCard.css';
import { useState } from 'react';
import DonationForm from './DonationForm';
import { requestStatuses } from '../data/workflows';

function RequestCard({ request, onEdit, onDelete, onClose, showChecker, actionsDisabled, deleting }) {
  const { bloodType, hospital, area, units, isDemo, isOwnRequest, status } = request;
  const [showForm, setShowForm] = useState(false);

  function toggleForm() {
    setShowForm(!showForm);
  }

  return (
    <article className="request-card">
      <div className="request-blood-type">
        <span>{bloodType}</span>
        <small>BLOOD TYPE</small>
      </div>
      <div className="request-details">
        <p className="request-location">{area}, Lebanon</p>
        <h2>{hospital}</h2>
        <p className={`workflow-status status-${status}`}>{requestStatuses[status]}</p>
        {isDemo && <p className="demo-request">Demo request</p>}
      </div>
      <p className="request-units">
        <strong>{units}</strong>
        <span>{units === 1 ? 'unit' : 'units'} {status === 'open' ? 'needed' : 'originally requested'}</span>
      </p>
      {isOwnRequest && !isDemo && <span className="own-request">Your request</span>}
      {showChecker && (!isOwnRequest || isDemo) && <button className="donate-button" type="button" onClick={toggleForm} aria-expanded={showForm}>
        {showForm ? 'Close checker' : 'Check compatibility'}
      </button>}
      {onEdit && onDelete && (
        <div className="request-card-actions">
          <button type="button" onClick={onEdit} disabled={actionsDisabled}>Edit</button>
          {status === 'open' && (
            <>
              <button type="button" onClick={() => onClose('fulfilled')} disabled={actionsDisabled}>Mark fulfilled</button>
              <button type="button" onClick={() => onClose('cancelled')} disabled={actionsDisabled}>Cancel request</button>
            </>
          )}
          <button type="button" onClick={onDelete} disabled={actionsDisabled}>{deleting ? 'Deleting…' : 'Delete'}</button>
        </div>
      )}
      {showChecker && showForm && <DonationForm key={bloodType} request={request} />}
    </article>
  );
}

export default RequestCard;
