import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { sportEmoji } from '../lib/format';
import VenueCard from '../components/VenueCard';
import { EmptyState, ErrorState, Spinner } from '../components/ui';

export default function VenuesPage() {
  const [params, setParams] = useSearchParams();
  const sport = params.get('sport') || '';
  const q = params.get('q') || '';
  const [search, setSearch] = useState(q);

  // Keep the search box in sync when the URL changes from outside (back/forward buttons).
  const [lastQ, setLastQ] = useState(q);
  if (q !== lastQ) {
    setLastQ(q);
    setSearch(q);
  }

  // Debounce typing into the URL so the list is shareable and back-button friendly.
  useEffect(() => {
    const t = setTimeout(() => {
      if (search === q) return;
      const next = new URLSearchParams(params);
      if (search) next.set('q', search);
      else next.delete('q');
      setParams(next, { replace: true });
    }, 300);
    return () => clearTimeout(t);
  }, [search, q, params, setParams]);

  const setSport = (s) => {
    const next = new URLSearchParams(params);
    if (s) next.set('sport', s);
    else next.delete('sport');
    setParams(next);
  };

  const sports = useAsync(() => api.sports(), []);
  const venues = useAsync(() => api.venues({ sport, q }), [sport, q]);

  return (
    <>
      <section className="hero">
        <h1>Book your next game</h1>
        <p>Find courts and turfs near you, check live availability and book in seconds.</p>
        <div className="search">
          <span aria-hidden="true">🔎</span>
          <input
            type="search"
            placeholder="Search by venue, sport or area"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search venues"
          />
        </div>
      </section>

      <div className="chips" role="toolbar" aria-label="Filter by sport">
        <button className={`chip ${!sport ? 'is-active' : ''}`} onClick={() => setSport('')}>
          All sports
        </button>
        {(sports.data || []).map((s) => (
          <button
            key={s}
            className={`chip ${sport.toLowerCase() === s.toLowerCase() ? 'is-active' : ''}`}
            onClick={() => setSport(s)}
          >
            {sportEmoji(s)} {s}
          </button>
        ))}
      </div>

      {venues.loading && !venues.data ? (
        <Spinner label="Finding venues…" />
      ) : venues.error ? (
        <ErrorState error={venues.error} onRetry={venues.reload} />
      ) : venues.data.length === 0 ? (
        <EmptyState title="No venues match your search">
          <p className="muted">Try another sport or clear the search.</p>
        </EmptyState>
      ) : (
        <>
          <p className="muted result-count">
            {venues.data.length} venue{venues.data.length === 1 ? '' : 's'}
          </p>
          <div className={`venue-grid ${venues.loading ? 'is-loading' : ''}`}>
            {venues.data.map((v) => (
              <VenueCard key={v.id} venue={v} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
