import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatPrice, sportEmoji } from '../lib/format';

/** Venue photo, falling back to a sport icon when there is no image or it fails to load. */
export function VenueImage({ venue, className = '' }) {
  const [failed, setFailed] = useState(false);
  if (!venue.imageUrl || failed) {
    return (
      <div className={`${className} img-fallback`} aria-hidden="true">
        {sportEmoji(venue.sport)}
      </div>
    );
  }
  return <img className={className} src={venue.imageUrl} alt="" loading="lazy" onError={() => setFailed(true)} />;
}

export default function VenueCard({ venue }) {
  return (
    <Link to={`/venues/${venue.id}`} className="venue-card">
      <div className="venue-card__media">
        <VenueImage venue={venue} className="venue-card__img" />
        <span className="chip chip--overlay">
          {sportEmoji(venue.sport)} {venue.sport}
        </span>
      </div>
      <div className="venue-card__body">
        <h3>{venue.name}</h3>
        <p className="muted">📍 {venue.location}</p>
        <div className="venue-card__footer">
          <span>
            <strong>{formatPrice(venue.pricePerSlot)}</strong>
            <span className="muted"> / slot</span>
          </span>
          <span className="link-arrow">View slots →</span>
        </div>
      </div>
    </Link>
  );
}
