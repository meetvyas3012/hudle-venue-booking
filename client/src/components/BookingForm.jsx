import { useState } from 'react';
import { api } from '../api/client';
import { loadCustomer, saveCustomer } from '../lib/storage';
import { formatDate, formatPrice, formatTime } from '../lib/format';
import { Alert, Field } from './ui';

function validate({ name, email, phone }) {
  const errors = {};
  if (name.trim().length < 2) errors.name = 'Please enter your name';
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) errors.email = 'Enter a valid email';
  if (!/^\+?[0-9\s-]{7,20}$/.test(phone.trim())) errors.phone = 'Enter a valid phone number';
  return errors;
}

export default function BookingForm({ venue, slot, date, onBooked, onConflict }) {
  const saved = loadCustomer();
  const [form, setForm] = useState({ name: saved.name || '', email: saved.email || '', phone: saved.phone || '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors((er) => ({ ...er, [key]: undefined }));
  };

  async function submit(e) {
    e.preventDefault();
    const v = validate(form);
    setErrors(v);
    if (Object.keys(v).length) return;

    setSubmitting(true);
    setServerError('');
    try {
      const booking = await api.createBooking({ venueId: venue.id, slotId: slot.id, date, ...form });
      saveCustomer(form);
      onBooked(booking);
    } catch (err) {
      setErrors(err.details || {});
      setServerError(err.message);
      if (err.status === 409) onConflict?.();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="booking-form" onSubmit={submit} noValidate>
      <div className="summary">
        <div>
          <span className="muted">Date</span>
          <strong>{formatDate(date)}</strong>
        </div>
        <div>
          <span className="muted">Time</span>
          <strong>
            {formatTime(slot.startTime)} – {formatTime(slot.endTime)}
          </strong>
        </div>
        <div>
          <span className="muted">Amount</span>
          <strong>{formatPrice(venue.pricePerSlot)}</strong>
        </div>
      </div>

      <Alert>{serverError}</Alert>

      <Field id="bf-name" label="Full name" error={errors.name}>
        <input id="bf-name" value={form.name} onChange={update('name')} autoComplete="name" />
      </Field>
      <Field id="bf-email" label="Email" error={errors.email} hint="Used to find your bookings later">
        <input id="bf-email" type="email" value={form.email} onChange={update('email')} autoComplete="email" />
      </Field>
      <Field id="bf-phone" label="Phone" error={errors.phone}>
        <input id="bf-phone" type="tel" value={form.phone} onChange={update('phone')} autoComplete="tel" />
      </Field>

      <button className="btn btn--primary btn--block" disabled={submitting}>
        {submitting ? 'Booking…' : `Confirm booking · ${formatPrice(venue.pricePerSlot)}`}
      </button>
    </form>
  );
}
