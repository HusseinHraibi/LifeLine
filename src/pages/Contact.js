import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../auth/AuthContext';
import { categories } from '../data/workflows';
import '../styles/Contact.css';
import '../styles/Forms.css';

const emptyMessage = { category: '', message: '' };

function Contact() {
  const { token, user } = useAuth();
  const [values, setValues] = useState(emptyMessage);
  const [feedback, setFeedback] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  function handleChange(e) {
    setValues({ ...values, [e.target.name]: e.target.value });
    setFeedback(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!values.category || !values.message.trim()) {
      setFeedback({ error: 'Choose a category and enter a message.' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const { data } = await api.post('/contact', values, { headers: { Authorization: `Bearer ${token}` } });
      setFeedback({ message: data.message });
      setValues(emptyMessage);
    } catch (error) {
      setFeedback({ error: error.response?.data?.error || 'Unable to submit your message. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="contact-page">
      <header>
        <h1>Contact us</h1>
        <p>Have a question? Submit a message through Lifeline.</p>
      </header>
      <form className="lifeline-form" onSubmit={handleSubmit}>
        <label htmlFor="contact-name">Name</label>
        <input id="contact-name" value={user.name} readOnly />

        <label htmlFor="contact-email">Email</label>
        <input id="contact-email" value={user.email} readOnly />

        <label htmlFor="contact-category">Category</label>
        <select id="contact-category" name="category" value={values.category} onChange={handleChange} disabled={submitting} required>
          <option value="">Choose a category</option>
          {Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>

        <label htmlFor="contact-message">Message</label>
        <textarea id="contact-message" name="message" value={values.message} onChange={handleChange} maxLength={2000} disabled={submitting} required />

        <button type="submit" disabled={submitting}>{submitting ? 'Submitting…' : 'Submit'}</button>
        <p className="form-message" role={feedback?.error ? 'alert' : 'status'}>{feedback?.error || feedback?.message}</p>
      </form>
      <Link to="/dashboard#support-messages">View my support messages</Link>
    </main>
  );
}

export default Contact;
