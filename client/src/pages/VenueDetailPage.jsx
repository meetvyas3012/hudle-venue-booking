import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { formatDate, formatPrice, formatTime, sportEmoji, todayISO } from '../lib/format';
import { VenueImage } from '../components/VenueCard';
import DateStrip from '../components/DateStrip';
import SlotGrid from '../components/SlotGrid';
import BookingForm from '../components/BookingForm';
import { EmptyState, ErrorState, Spinner } from '../components/ui';

export default function VenueDetailPage() {
  const { id } = useParams();
  const [date, setDate] = useState(todayISO());
  const [selected, setSelected] = useState(null);
  const [booking, setBooking] = useState(null);

  const venue = useAsync(() => api.venue(id), [id]);
  const slots = useAsync(() => api.slots(id, date), [id, date]);

  const changeDate = (d) => {
    setDate(d);
    setSelected(null);
  };

  if (venue.loading) return <Spinner />;
  if (venue.error) {
    return venue.error.status === 404 ? (
      <EmptyState icon="🏟️" title="Venue not found">
        <Link to="/" className="btn btn--ghost">
          Back to venues
        </Link>
      </EmptyState>
    ) : (
      <ErrorState error={venue.error} onRetry={venue.reload} />
    );
  }

  const v = venue.data;
  const available = slots.data?.slots.filter((s) => s.status === 'available').length ?? 0;

  if (booking) {
    return (
      <div className="confirmation card">
        <div className="confirmation__icon" aria-hidden="true">
          ✓
        </div>
        <h1>Booking confirmed!</h1>
        <p className="muted">Booking #{booking.id} · a confirmation has been saved to My bookings.</p>
        <dl className="details">
          <dt>Venue</dt>
          <dd>{booking.venueName}</dd>
          <dt>Date</dt>
          <dd>{formatDate(booking.date)}</dd>
          <dt>Time</dt>
          <dd>
            {formatTime(booking.startTime)} – {formatTime(booking.endTime)}
          </dd>
          <dt>Amount</dt>
          <dd>{formatPrice(booking.amount)} (pay at venue)</dd>
        </dl>
        <div className="row-gap">
          <Link className="btn btn--primary" to="/bookings">
            View my bookings
          </Link>
          <button
            className="btn btn--ghost"
            onClick={() => {
              setBooking(null);
              setSelected(null);
              slots.reload();
            }}
          >
            Book another slot
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="detail">
      <Link to="/" className="back-link">
        ← All venues
      </Link>

      <section className="detail__hero">
        <VenueImage venue={v} className="detail__img" />
        <div className="detail__info">
          <span className="chip">
            {sportEmoji(v.sport)} {v.sport}
          </span>
          <h1>{v.name}</h1>
          <p className="muted">📍 {v.address ? `${v.address}, ` : ''}{v.location}</p>
          {v.description && <p>{v.description}</p>}
          <p className="price-tag">
            {formatPrice(v.pricePerSlot)} <span className="muted">per slot</span>
          </p>
        </div>
      </section>

      <div className="detail__grid">
        <section className="card">
          <h2>Pick a date & slot</h2>
          <DateStrip value={date} onChange={changeDate} maxDays={v.bookingWindowDays} />

          {slots.loading && !slots.data ? (
            <Spinner label="Checking availability…" />
          ) : slots.error ? (
            <ErrorState error={slots.error} onRetry={slots.reload} />
          ) : slots.data.slots.length === 0 ? (
            <EmptyState icon="🗓️" title="No slots offered at this venue yet" />
          ) : (
            <>
              <p className="muted slot-meta">
                {formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })} · {available} of{' '}
                {slots.data.slots.length} slots available
              </p>
              <SlotGrid slots={slots.data.slots} selectedId={selected?.id} onSelect={setSelected} />
              <div className="legend" aria-hidden="true">
                <span><i className="dot dot--available" /> Available</span>
                <span><i className="dot dot--selected" /> Selected</span>
                <span><i className="dot dot--booked" /> Booked / unavailable</span>
              </div>
            </>
          )}
        </section>

        <aside className={`card booking-panel ${selected ? 'is-open' : ''}`} aria-live="polite">
          <h2>Your details</h2>
          {selected ? (
            <BookingForm
              key={`${selected.id}-${date}`}
              venue={v}
              slot={selected}
              date={date}
              onBooked={setBooking}
              onConflict={slots.reload}
            />
          ) : (
            <p className="muted">Select an available slot to continue.</p>
          )}
        </aside>
      </div>
    </div>
  );
}
