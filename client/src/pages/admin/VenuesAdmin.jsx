import { useEffect, useState } from 'react';
import { useAsync } from '../../lib/useAsync';
import { formatPrice, sportEmoji } from '../../lib/format';
import { EmptyState, ErrorState, Modal, Spinner } from '../../components/ui';
import VenueForm from './VenueForm';
import SlotsManager from './SlotsManager';

export default function VenuesAdmin({ api, onAuthError }) {
  const venues = useAsync(() => api.venues(), [api]);
  const [editing, setEditing] = useState(null); // venue object, or {} for new
  const [slotsFor, setSlotsFor] = useState(null);

  useEffect(() => {
    onAuthError(venues.error);
  }, [venues.error, onAuthError]);

  const closeSlots = () => {
    setSlotsFor(null);
    venues.reload(); // refresh slot counts
  };

  return (
    <section>
      <div className="toolbar">
        <p className="muted">{venues.data ? `${venues.data.length} venues` : ''}</p>
        <button className="btn btn--primary" onClick={() => setEditing({})}>
          + Add venue
        </button>
      </div>

      {venues.loading && !venues.data ? (
        <Spinner />
      ) : venues.error ? (
        <ErrorState error={venues.error} onRetry={venues.reload} />
      ) : venues.data.length === 0 ? (
        <EmptyState icon="🏟️" title="No venues yet">
          <p className="muted">Add your first venue to start taking bookings.</p>
        </EmptyState>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Venue</th>
                <th>Sport</th>
                <th>Location</th>
                <th>Price</th>
                <th>Slots</th>
                <th>Status</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {venues.data.map((v) => (
                <tr key={v.id}>
                  <td data-label="Venue">
                    <strong>{v.name}</strong>
                  </td>
                  <td data-label="Sport">
                    {sportEmoji(v.sport)} {v.sport}
                  </td>
                  <td data-label="Location">{v.location}</td>
                  <td data-label="Price">{formatPrice(v.pricePerSlot)}</td>
                  <td data-label="Slots">{v.slotCount} / day</td>
                  <td data-label="Status">
                    <span className={`badge badge--${v.isActive ? 'confirmed' : 'cancelled'}`}>
                      {v.isActive ? 'Live' : 'Hidden'}
                    </span>
                  </td>
                  <td className="actions">
                    <button className="btn btn--ghost btn--sm" onClick={() => setEditing(v)}>
                      Edit
                    </button>
                    <button className="btn btn--ghost btn--sm" onClick={() => setSlotsFor(v)}>
                      Slots
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <Modal title={editing.id ? `Edit ${editing.name}` : 'Add venue'} onClose={() => setEditing(null)}>
          <VenueForm
            api={api}
            venue={editing}
            onSaved={(saved, isNew) => {
              setEditing(null);
              venues.reload();
              if (isNew) setSlotsFor(saved); // natural next step: add slots
            }}
          />
        </Modal>
      )}

      {slotsFor && (
        <Modal title={`Slots · ${slotsFor.name}`} onClose={closeSlots} wide>
          <SlotsManager api={api} venue={slotsFor} />
        </Modal>
      )}
    </section>
  );
}
