import { useEffect, useState } from 'react';
import { useAsync } from '../../lib/useAsync';
import { formatDate, formatPrice, formatTime, todayISO } from '../../lib/format';
import { Alert, EmptyState, ErrorState, Spinner, StatusBadge } from '../../components/ui';

export default function BookingsAdmin({ api, onAuthError }) {
  const [filters, setFilters] = useState({ venueId: '', date: '', status: '' });
  const venues = useAsync(() => api.venues(), [api]);
  const bookings = useAsync(() => api.bookings(filters), [api, filters]);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    onAuthError(bookings.error);
  }, [bookings.error, onAuthError]);

  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));
  const today = todayISO();
  const isUpcoming = (b) => b.status === 'confirmed' && b.date >= today;

  async function cancel(b) {
    if (!window.confirm(`Cancel booking #${b.id} for ${b.customerName}?`)) return;
    try {
      await api.cancelBooking(b.id);
      setMsg('');
      bookings.reload();
    } catch (err) {
      setMsg(err.message);
    }
  }

  const list = bookings.data || [];
  const revenue = list.filter((b) => b.status === 'confirmed').reduce((sum, b) => sum + b.amount, 0);

  return (
    <section>
      <div className="filters card card--flat">
        <label>
          Venue
          <select value={filters.venueId} onChange={set('venueId')}>
            <option value="">All venues</option>
            {(venues.data || []).map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Date
          <input type="date" value={filters.date} onChange={set('date')} />
        </label>
        <label>
          Status
          <select value={filters.status} onChange={set('status')}>
            <option value="">Any</option>
            <option value="confirmed">Confirmed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </label>
        <button className="btn btn--ghost btn--sm" onClick={() => setFilters({ venueId: '', date: '', status: '' })}>
          Clear
        </button>
      </div>

      <Alert>{msg}</Alert>

      {bookings.loading && !bookings.data ? (
        <Spinner />
      ) : bookings.error ? (
        <ErrorState error={bookings.error} onRetry={bookings.reload} />
      ) : list.length === 0 ? (
        <EmptyState icon="📭" title="No bookings found" />
      ) : (
        <>
          <p className="muted">
            {list.length} booking(s) · {formatPrice(revenue)} confirmed
          </p>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Venue</th>
                  <th>Date & time</th>
                  <th>Customer</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {list.map((b) => (
                  <tr key={b.id}>
                    <td data-label="#">{b.id}</td>
                    <td data-label="Venue">{b.venueName}</td>
                    <td data-label="When">
                      {formatDate(b.date)}
                      <br />
                      <span className="muted">
                        {formatTime(b.startTime)} – {formatTime(b.endTime)}
                      </span>
                    </td>
                    <td data-label="Customer">
                      {b.customerName}
                      <br />
                      <span className="muted small">
                        {b.customerEmail} · {b.customerPhone}
                      </span>
                    </td>
                    <td data-label="Amount">{formatPrice(b.amount)}</td>
                    <td data-label="Status">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="actions">
                      {isUpcoming(b) && (
                        <button className="btn btn--danger-ghost btn--sm" onClick={() => cancel(b)}>
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
