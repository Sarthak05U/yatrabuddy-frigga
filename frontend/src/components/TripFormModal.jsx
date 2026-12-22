import { useState } from 'react';
import { apiRequest } from '../api/client';
import { getTripDaysCount, parseTagsInput } from '../utils/format';

const MAX_TRIP_DAYS = 14;

export function TripFormModal({ initialMode = 'ai', onClose, onCreated }) {
  const [mode, setMode] = useState(initialMode);
  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState('2027-01-15');
  const [endDate, setEndDate] = useState('2027-01-17');
  const [budgetINR, setBudgetINR] = useState('12000');
  const [tagsText, setTagsText] = useState('nature, local-food');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const daysCount = getTripDaysCount(startDate, endDate);
  const canFallbackToManual =
    mode === 'ai' &&
    error &&
    ['AI_NOT_CONFIGURED', 'AI_UNAVAILABLE', 'AI_TIMEOUT', 'AI_INVALID_RESPONSE', 'AI_RATE_LIMITED', 'AI_SERVICE_ERROR'].includes(error.code);

  function switchMode(nextMode) {
    setMode(nextMode);
    setError(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    if (destination.trim().length < 2) {
      setError({ message: 'Destination must be at least 2 characters.' });
      return;
    }
    if (!startDate || !endDate || endDate < startDate) {
      setError({ message: 'End date must be on or after start date.' });
      return;
    }
    if (mode === 'ai' && daysCount > MAX_TRIP_DAYS) {
      setError({ message: `AI itinerary generation supports up to ${MAX_TRIP_DAYS} days per trip.` });
      return;
    }
    if (mode === 'manual' && title.trim().length < 2) {
      setError({ message: 'Title must be at least 2 characters for a manual trip.' });
      return;
    }

    const parsedBudget = Number(budgetINR);
    if (!Number.isFinite(parsedBudget) || parsedBudget < 0) {
      setError({ message: 'Budget must be a non-negative number in INR.' });
      return;
    }

    const tags = parseTagsInput(tagsText);
    const payload = {
      destination: destination.trim(),
      startDate,
      endDate,
      budgetINR: parsedBudget,
      tags,
    };

    // Keep title omitted in AI mode when blank so backend generates a default title
    if (title.trim()) {
      payload.title = title.trim();
    }
    if (mode === 'manual') {
      payload.days = [];
    }

    setSubmitting(true);
    try {
      const endpoint = mode === 'ai' ? '/api/trips/generate' : '/api/trips';
      const data = await apiRequest(endpoint, { method: 'POST', body: payload });
      onCreated(data.trip);
    } catch (err) {
      setError({
        code: err.code,
        message: err.message || 'Unable to save trip.',
        details: err.details || [],
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="trip-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2 id="trip-modal-title">
              {mode === 'ai' ? 'Generate AI Itinerary' : 'Create Manual Trip'}
            </h2>
            <p className="muted">
              {mode === 'ai'
                ? 'Gemini builds a structured day-by-day plan validated against your budget.'
                : 'Start with core trip details and add days and activities on the next screen.'}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            ×
          </button>
        </div>

        <div className="segmented-control">
          <button
            type="button"
            className={mode === 'ai' ? 'active' : ''}
            onClick={() => switchMode('ai')}
            disabled={submitting}
          >
            AI Itinerary
          </button>
          <button
            type="button"
            className={mode === 'manual' ? 'active' : ''}
            onClick={() => switchMode('manual')}
            disabled={submitting}
          >
            Manual Trip
          </button>
        </div>

        {error && (
          <div className="alert alert-error">
            <p>{error.message}</p>
            {error.details?.length > 0 && (
              <ul className="alert-details">
                {error.details.map((d, i) => (
                  <li key={i}>
                    <strong>{d.field}:</strong> {d.message}
                  </li>
                ))}
              </ul>
            )}
            {canFallbackToManual && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ marginTop: '0.6rem' }}
                onClick={() => switchMode('manual')}
              >
                Switch to Manual Trip with these details
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="stack-form">
          <label className="field">
            <span>{mode === 'ai' ? 'Trip Title (optional)' : 'Trip Title'}</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={mode === 'ai' ? 'Auto-generated if left blank' : 'e.g., Weekend in Hampi'}
              required={mode === 'manual'}
              maxLength={120}
            />
          </label>

          <label className="field">
            <span>Destination</span>
            <input
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="e.g., Munnar, Kerala"
              required
              maxLength={120}
            />
          </label>

          <div className="form-grid-2">
            <label className="field">
              <span>Start Date</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>End Date</span>
              <input
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </label>
          </div>

          <div className="form-grid-2">
            <label className="field">
              <span>Target Budget (INR)</span>
              <input
                type="number"
                min="0"
                step="100"
                value={budgetINR}
                onChange={(e) => setBudgetINR(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Trip Length</span>
              <div className="field-readonly">
                {daysCount > 0 ? `${daysCount} day${daysCount === 1 ? '' : 's'}` : 'Invalid range'}
              </div>
            </label>
          </div>

          <label className="field">
            <span>Tags (comma-separated)</span>
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="heritage, food, budget"
            />
          </label>

          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting
                ? mode === 'ai'
                  ? 'Generating with Gemini...'
                  : 'Creating...'
                : mode === 'ai'
                  ? 'Generate Itinerary'
                  : 'Create Trip'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}