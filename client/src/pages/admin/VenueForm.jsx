import { useState } from 'react';
import { Alert, Field } from '../../components/ui';

const EMPTY = { name: '', sport: '', location: '', address: '', description: '', pricePerSlot: '', imageUrl: '', isActive: true };

export default function VenueForm({ api, venue, onSaved }) {
  const isNew = !venue.id;
  const [form, setForm] = useState(() => ({
    ...EMPTY,
    ...Object.fromEntries(Object.entries(venue).filter(([k, v]) => k in EMPTY && v !== null)),
  }));
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((er) => ({ ...er, [key]: undefined }));
  };

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = { ...form, pricePerSlot: form.pricePerSlot === '' ? undefined : Number(form.pricePerSlot) };
      const saved = isNew ? await api.createVenue(payload) : await api.updateVenue(venue.id, payload);
      onSaved(saved, isNew);
    } catch (err) {
      setErrors(err.details || {});
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="form-grid" onSubmit={submit} noValidate>
      <Alert>{error}</Alert>
      <Field id="vf-name" label="Venue name *" error={errors.name}>
        <input id="vf-name" value={form.name} onChange={set('name')} required />
      </Field>
      <div className="form-row">
        <Field id="vf-sport" label="Sport *" error={errors.sport}>
          <input id="vf-sport" value={form.sport} onChange={set('sport')} list="sport-options" required />
          <datalist id="sport-options">
            {['Badminton', 'Football', 'Tennis', 'Cricket', 'Basketball', 'Table Tennis', 'Squash', 'Pickleball'].map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </Field>
        <Field id="vf-price" label="Price per slot (₹) *" error={errors.pricePerSlot}>
          <input id="vf-price" type="number" min="0" step="50" value={form.pricePerSlot} onChange={set('pricePerSlot')} required />
        </Field>
      </div>
      <Field id="vf-location" label="Area / city *" error={errors.location} hint="e.g. Koramangala, Bengaluru">
        <input id="vf-location" value={form.location} onChange={set('location')} required />
      </Field>
      <Field id="vf-address" label="Street address" error={errors.address}>
        <input id="vf-address" value={form.address} onChange={set('address')} />
      </Field>
      <Field id="vf-image" label="Image URL" error={errors.imageUrl}>
        <input id="vf-image" type="url" value={form.imageUrl} onChange={set('imageUrl')} placeholder="https://…" />
      </Field>
      <Field id="vf-desc" label="Description" error={errors.description}>
        <textarea id="vf-desc" rows={3} value={form.description} onChange={set('description')} />
      </Field>
      <label className="checkbox">
        <input type="checkbox" checked={form.isActive} onChange={set('isActive')} />
        Visible to customers
      </label>
      <button className="btn btn--primary btn--block" disabled={saving}>
        {saving ? 'Saving…' : isNew ? 'Create venue' : 'Save changes'}
      </button>
    </form>
  );
}
