import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { BudgetBar } from '../components/BudgetBar';
import { TripFormModal } from '../components/TripFormModal';
import { formatDateRange, formatINR, getTripDaysCount } from '../utils/format';

export function DashboardPage() {
  const navigate = useNavigate();
  const [trips, setTrips] = useState([]);
  const [availableTags, setAvailableTags] = useState([]);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTag, setActiveTag] = useState('');
  const queryKey = JSON.stringify([activeTag, searchQuery]);
  const [loadedKey, setLoadedKey] = useState('');
  const loading = loadedKey !== queryKey;
  const [error, setError] = useState('');
  const [modalMode, setModalMode] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  // Debounce search text
  useEffect(() => {
    const timer = setTimeout(() => setSearchQuery(searchInput.trim()), 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

useEffect(() => {
  const controller = new AbortController();
  let active = true;

  const params = new URLSearchParams();
  if (activeTag) params.set('tag', activeTag);
  if (searchQuery) params.set('search', searchQuery);
  const query = params.toString();

  apiRequest(`/api/trips${query ? `?${query}` : ''}`, { signal: controller.signal })
    .then((data) => {
      if (!active) return;
      const list = data.trips || [];
      setTrips(list);
      setError('');

      if (!activeTag && !searchQuery) {
        setAvailableTags([...new Set(list.flatMap((t) => t.tags || []))].sort());
      } else {
        setAvailableTags((prev) =>
          [...new Set([...prev, ...list.flatMap((t) => t.tags || [])])].sort()
        );
      }
      setLoadedKey(queryKey);
    })
    .catch((err) => {
      if (!active || err.name === 'AbortError') return;
      setError(err.message || 'Failed to load trips.');
      setLoadedKey(queryKey);
    });

  return () => {
    active = false;
    controller.abort();
  };
}, [activeTag, searchQuery, queryKey]);

  async function handleDelete(tripId) {
    setDeletingId(tripId);
    setError('');
    try {
      await apiRequest(`/api/trips/${tripId}`, { method: 'DELETE' });
      setTrips((prev) => prev.filter((t) => t._id !== tripId));
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err.message || 'Failed to delete trip.');
    } finally {
      setDeletingId(null);
    }
  }

  function handleCreated(newTrip) {
    setModalMode(null);
    navigate(`/trips/${newTrip._id}`);
  }

  const totalBudget = trips.reduce((s, t) => s + (Number(t.budgetINR) || 0), 0);
  const totalEstimated = trips.reduce((s, t) => s + (Number(t.totalEstimatedCostINR) || 0), 0);
  const overBudgetCount = trips.filter((t) => (Number(t.totalEstimatedCostINR) || 0) > (Number(t.budgetINR) || 0)).length;
  const hasFilters = Boolean(activeTag || searchQuery);

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <h1>Your Trips</h1>
          <p className="muted">Plan itineraries, compare estimated spend against budget, and edit anytime.</p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn-secondary" onClick={() => setModalMode('manual')}>
            + Manual Trip
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setModalMode('ai')}>
            Generate with AI
          </button>
        </div>
      </div>

      <section className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Trips Shown</span>
          <strong className="kpi-value">{trips.length}</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Planned Budget</span>
          <strong className="kpi-value">{formatINR(totalBudget)}</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Estimated Spend</span>
          <strong className="kpi-value">{formatINR(totalEstimated)}</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Over Budget</span>
          <strong className={`kpi-value ${overBudgetCount > 0 ? 'text-danger' : 'text-success'}`}>
            {overBudgetCount}
          </strong>
        </div>
      </section>

      <section className="toolbar">
        <input
          type="search"
          className="search-input"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search by title, destination, or tag..."
          aria-label="Search trips"
        />

        {availableTags.length > 0 && (
          <div className="tag-filter-row">
            <button
              type="button"
              className={`chip ${activeTag === '' ? 'chip-active' : ''}`}
              onClick={() => setActiveTag('')}
            >
              All
            </button>
            {availableTags.map((tag) => (
              <button
                key={tag}
                type="button"
                className={`chip ${activeTag === tag ? 'chip-active' : ''}`}
                onClick={() => setActiveTag(activeTag === tag ? '' : tag)}
              >
                #{tag}
              </button>
            ))}
          </div>
        )}
      </section>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="page-state">
          <div className="spinner" aria-hidden="true" />
          <p>Loading trips...</p>
        </div>
      ) : trips.length === 0 ? (
        <div className="empty-card">
          <h2>{hasFilters ? 'No matching trips found' : 'No trips planned yet'}</h2>
          <p className="muted">
            {hasFilters
              ? 'Try clearing your search or selecting a different tag.'
              : 'Generate a day-by-day India itinerary with Gemini or build one manually.'}
          </p>
          <div className="empty-actions">
            {hasFilters ? (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setSearchInput('');
                  setSearchQuery('');
                  setActiveTag('');
                }}
              >
                Clear filters
              </button>
            ) : (
              <>
                <button type="button" className="btn btn-primary" onClick={() => setModalMode('ai')}>
                  Generate with AI
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setModalMode('manual')}>
                  Create Manual Trip
                </button>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="trip-grid">
          {trips.map((trip) => {
            const daysCount = trip.days?.length || getTripDaysCount(trip.startDate, trip.endDate);
            const isConfirming = confirmDeleteId === trip._id;

            return (
              <article key={trip._id} className="trip-card">
                <div className="trip-card-top">
                  <span className={`source-badge source-${trip.generationSource}`}>
                    {trip.generationSource === 'ai' ? 'AI Generated' : 'Manual'}
                  </span>
                  <span className="muted small">
                    {daysCount} day{daysCount === 1 ? '' : 's'}
                  </span>
                </div>

                <Link to={`/trips/${trip._id}`} className="trip-card-title">
                  {trip.title}
                </Link>
                <p className="trip-card-dest">{trip.destination}</p>
                <p className="muted small">{formatDateRange(trip.startDate, trip.endDate)}</p>

                {trip.tags?.length > 0 && (
                  <div className="tag-list">
                    {trip.tags.slice(0, 5).map((tag) => (
                      <span key={tag} className="tag-pill">#{tag}</span>
                    ))}
                  </div>
                )}

                <BudgetBar
                  compact
                  budgetINR={trip.budgetINR}
                  estimatedCostINR={trip.totalEstimatedCostINR}
                />

                <div className="trip-card-actions">
                  <Link to={`/trips/${trip._id}`} className="btn btn-secondary btn-sm">
                    Open Itinerary
                  </Link>
                  {isConfirming ? (
                    <div className="inline-confirm">
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={deletingId === trip._id}
                        onClick={() => handleDelete(trip._id)}
                      >
                        {deletingId === trip._id ? 'Deleting...' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-sm"
                      onClick={() => setConfirmDeleteId(trip._id)}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modalMode && (
        <TripFormModal
          initialMode={modalMode}
          onClose={() => setModalMode(null)}
          onCreated={handleCreated}
        />
      )}
    </div>
  );
}