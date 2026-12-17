import { useState } from 'react';
import { useAsync } from '../../lib/useAsync';
import { formatTime } from '../../lib/format';
import { Alert, EmptyState, ErrorState, Spinner } from '../../components/ui';

export default function SlotsManager({ api, venue }) {
  const slots = useAsync(() => api.slots(venue.id), [api, venue.id]);
  const [mode, setMode] = useState('bulk');
  const [single, setSingle] = useState({ startTime: '06:00', endTime: '07:00' });
  const [bulk, setBulk] = useState({ from: '06:00', to: '22:00', durationMinutes: 60 });
  const [msg, setMsg] = useState({ kind: 'error', text: '' });
  const [busy, setBusy] = useState(false);

  const run = async (fn, success) => {
    setBusy(true);
    setMsg({ kind: 'error', text: '' });
    try {
      const result = await fn();
      setMsg({ kind: 'success', text: typeof success === 'function' ? success(result) : success });
      await slots.reload();
    } catch (err) {
      setMsg({ kind: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const add = (e) => {
    e.preventDefault();
    if (mode === 'single') {
      run(() => api.createSlot(venue.id, single), 'Slot added.');
    } else {
      run(
        () => api.createSlot(venue.id, { ...bulk, durationMinutes: Number(bulk.durationMinutes) }),
        (r) => `Added ${r.created.length} slot(s).${r.skipped.length ? ` Skipped ${r.skipped.length} that overlapped existing slots.` : ''}`,
      );
    }
  };

  const toggle = (s) => run(() => api.updateSlot(s.id, { isActive: !s.isActive }), s.isActive ? 'Slot disabled.' : 'Slot enabled.');
  const remove = (s) => {
    if (window.confirm(`Delete ${formatTime(s.startTime)} – ${formatTime(s.endTime)}?`)) run(() => api.deleteSlot(s.id), 'Slot deleted.');
  };

  return (
    <div className="slots-manager">
      <p className="muted">
        Slots repeat every day. Customers can book each slot once per date. Disable a slot to stop new bookings without
        losing history.
      </p>

      <form className="slot-add card card--flat" onSubmit={add}>
        <div className="segmented" role="tablist">
          <button type="button" className={mode === 'bulk' ? 'is-active' : ''} onClick={() => setMode('bulk')}>
            Generate range
          </button>
          <button type="button" className={mode === 'single' ? 'is-active' : ''} onClick={() => setMode('single')}>
            Single slot
          </button>
        </div>
        {mode === 'bulk' ? (
          <div className="form-row form-row--3">
            <label>
              From
              <input type="time" value={bulk.from} onChange={(e) => setBulk({ ...bulk, from: e.target.value })} required />
            </label>
            <label>
              To
              <input type="time" value={bulk.to} onChange={(e) => setBulk({ ...bulk, to: e.target.value })} required />
            </label>
            <label>
              Each slot
              <select value={bulk.durationMinutes} onChange={(e) => setBulk({ ...bulk, durationMinutes: e.target.value })}>
                {[30, 45, 60, 90, 120].map((m) => (
                  <option key={m} value={m}>
                    {m} min
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : (
          <div className="form-row">
            <label>
              Start
              <input type="time" value={single.startTime} onChange={(e) => setSingle({ ...single, startTime: e.target.value })} required />
            </label>
            <label>
              End
              <input type="time" value={single.endTime} onChange={(e) => setSingle({ ...single, endTime: e.target.value })} required />
            </label>
          </div>
        )}
        <button className="btn btn--primary" disabled={busy}>
          {mode === 'bulk' ? 'Generate slots' : 'Add slot'}
        </button>
      </form>

      <Alert kind={msg.kind}>{msg.text}</Alert>

      {slots.loading && !slots.data ? (
        <Spinner />
      ) : slots.error ? (
        <ErrorState error={slots.error} onRetry={slots.reload} />
      ) : slots.data.length === 0 ? (
        <EmptyState icon="🕒" title="No slots yet" />
      ) : (
        <ul className="slot-list">
          {slots.data.map((s) => (
            <li key={s.id} className={s.isActive ? '' : 'is-disabled'}>
              <span>
                <strong>{formatTime(s.startTime)}</strong> – {formatTime(s.endTime)}
                {!s.isActive && <span className="badge badge--cancelled">disabled</span>}
              </span>
              <span className="actions">
                <button className="btn btn--ghost btn--sm" onClick={() => toggle(s)} disabled={busy}>
                  {s.isActive ? 'Disable' : 'Enable'}
                </button>
                <button className="btn btn--danger-ghost btn--sm" onClick={() => remove(s)} disabled={busy}>
                  Delete
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
