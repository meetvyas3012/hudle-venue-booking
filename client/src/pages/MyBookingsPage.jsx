import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { loadCustomer, saveCustomer } from '../lib/storage';
import { formatDate, formatPrice, formatTime, sportEmoji } from '../lib/format';
import { Alert, EmptyState, ErrorState, Spinner, StatusBadge } from '../components/ui';

export default function MyBookingsPage() {
  const [email, setEmail] = useState(loadCustomer().email || '');
  const [activeEmail, setActiveEmail] = useState(loadCustomer().email || '');
  const [state, setState] = useState({ data: null, loading: false, error: null });
  const [tab, setTab] = useState('upcoming');
  const [cancellingId, setCancellingId] = useState(null);
  const [notice, setNotice] = useState('');

  const load = useCallback(async (addr) => {
    if (!addr) return;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      setState({ data: await api.myBookings(addr), loading: false, error: null });
    } catch (error) {
      setState({ data: null, loading: false, error });
    }
  }, []);

  useEffect(() => {
    load(activeEmail);
  }, [activeEmail, load]);

  const submit = (e) => {
    e.preventDefault();
    const addr = email.trim().toLowerCase();
    saveCustomer({ ...loadCustomer(), email: addr });
    setActiveEmail(addr);
    setNotice('');
  };

  async function cancel(b) {
    if (!window.confirm(`Cancel your booking at ${b.venueName} on ${formatDate(b.date)}, ${formatTime(b.startTime)}?`)) return;
    setCancellingId(b.id);
    setNotice('');
    try {
      await api.cancelBooking(b.id, activeEmail);
      setNotice('Booking cancelled. The slot is now open for others.');
      await load(activeEmail);
    } catch (err) {
      setNotice(err.message);
    } finally {
      setCancellingId(null);
    }
  }

  const all = state.data || [];
  const upcoming = all.filter((b) => b.isUpcoming).reverse(); // soonest first
  const past = all.filter((b) => !b.isUpcoming);
  const list = tab === 'upcoming' ? upcoming : past;

  return (
    <div className="narrow">
      <h1>My bookings</h1>
      <form className="lookup card" onSubmit={submit}>
        <label htmlFor="lookup-email">Email used while booking</label>
        <div className="lookup__row">
          <input
            id="lookup-email"
            type="email"
            required
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <button className="btn btn--primary">Find bookings</button>
        </div>
      </form>

      {!activeEmail ? (
        <EmptyState icon="📅" title="Enter your email to see your bookings" />
      ) : state.loading && !state.data ? (
        <Spinner />
      ) : state.error ? (
        <ErrorState error={state.error} onRetry={() => load(activeEmail)} />
      ) : (
        <>
          <Alert kind={notice.startsWith('Booking cancelled') ? 'success' : 'error'}>{notice}</Alert>
          <div className="tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'upcoming'} className={tab === 'upcoming' ? 'is-active' : ''} onClick={() => setTab('upcoming')}>
              Upcoming ({upcoming.length})
            </button>
            <button role="tab" aria-selected={tab === 'past'} className={tab === 'past' ? 'is-active' : ''} onClick={() => setTab('past')}>
              Past & cancelled ({past.length})
            </button>
          </div>

          {list.length === 0 ? (
            <EmptyState icon="🏟️" title={tab === 'upcoming' ? 'No upcoming bookings' : 'Nothing here yet'}>
              <Link to="/" className="btn btn--ghost">
                Browse venues
              </Link>
            </EmptyState>
          ) : (
            <ul className="booking-list">
              {list.map((b) => (
                <li key={b.id} className="booking-item card">
                  <div className="booking-item__icon" aria-hidden="true">
                    {sportEmoji(b.sport)}
                  </div>
                  <div className="booking-item__main">
                    <Link to={`/venues/${b.venueId}`}>
                      <strong>{b.venueName}</strong>
                    </Link>
                    <span className="muted">{b.venueLocation}</span>
                    <span>
                      {formatDate(b.date)} · {formatTime(b.startTime)} – {formatTime(b.endTime)}
                    </span>
                  </div>
                  <div className="booking-item__side">
                    <StatusBadge status={b.isUpcoming ? 'upcoming' : b.status === 'cancelled' ? 'cancelled' : 'completed'} />
                    <span>{formatPrice(b.amount)}</span>
                    {b.isUpcoming && (
                      <button className="btn btn--danger btn--sm" onClick={() => cancel(b)} disabled={cancellingId === b.id}>
                        {cancellingId === b.id ? 'Cancelling…' : 'Cancel'}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
