import { useState } from 'react';
import bloodTypes from '../data/bloodTypes';
import '../styles/Forms.css';

const emptyRequest = { bloodType: '', hospital: '', area: '', units: '' };
const maxUnits = 4294967295;

function RequestForm({ request, onSave, onCancel, saving, disabled }) {
  const [values, setValues] = useState(request || emptyRequest);
  const [message, setMessage] = useState('');

  function handleChange(e) {
    setValues({ ...values, [e.target.name]: e.target.value });
    setMessage('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!values.bloodType || !values.hospital.trim() || !values.area.trim() || !values.units) {
      setMessage('Please fill in all four fields.');
      return;
    }

    const units = Number(values.units);
    if (!Number.isInteger(units) || units < 1 || units > maxUnits) {
      setMessage(`Units must be a whole number between 1 and ${maxUnits}.`);
      return;
    }

    setMessage('');
    const saved = await onSave({
      bloodType: values.bloodType,
      hospital: values.hospital.trim(),
      area: values.area.trim(),
      units: units
    });
    if (saved) setValues(emptyRequest);
  }

  return (
    <section className="request-form-section">
      <h2>{request ? 'Edit blood request' : 'Add a blood request'}</h2>
      <form className="lifeline-form" onSubmit={handleSubmit} noValidate>
        <label htmlFor="request-type">Blood type</label>
        <select id="request-type" name="bloodType" value={values.bloodType} onChange={handleChange} disabled={disabled} required>
          <option value="">Select blood type</option>
          {bloodTypes.map((type) => <option key={type} value={type}>{type}</option>)}
        </select>

        <label htmlFor="request-hospital">Hospital</label>
        <input id="request-hospital" name="hospital" value={values.hospital} onChange={handleChange} maxLength={150} disabled={disabled} required />

        <label htmlFor="request-area">City or area</label>
        <input id="request-area" name="area" value={values.area} onChange={handleChange} maxLength={100} disabled={disabled} required />

        <label htmlFor="request-units">Units needed</label>
        <input id="request-units" name="units" type="number" min="1" max={maxUnits} step="1" value={values.units} onChange={handleChange} disabled={disabled} required />

        <div className="request-form-actions">
          <button type="submit" disabled={disabled}>{saving ? 'Saving…' : request ? 'Save changes' : 'Add request'}</button>
          {request && <button className="request-form-cancel" type="button" onClick={onCancel} disabled={disabled}>Cancel</button>}
        </div>
        <p className="form-message" role="status">{message}</p>
      </form>
    </section>
  );
}

export default RequestForm;
