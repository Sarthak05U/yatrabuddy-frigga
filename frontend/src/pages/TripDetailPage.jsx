import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { BudgetBar } from '../components/BudgetBar';
import { ItineraryDayEditor } from '../components/ItineraryDayEditor';
import { ItineraryRouteMap } from '../components/ItineraryRouteMap';
import {
  calculateLocalDaysTotal,
  formatDateRange,
  parseTagsInput,
  toDateInputValue,
} from '../utils/format';

function toEditableDraft(trip) {
  return {
    title: trip.title || '',
    destination: trip.destination || '',
    startDate: toDateInputValue(trip.startDate),
    endDate: toDateInputValue(trip.endDate),
    budgetINR: String(trip.budgetINR ?? 0),
    tagsText: (trip.tags || []).join(', '),
    days: (trip.days || []).map((day, idx) => ({
      ...day,
      dayNumber: day.dayNumber || idx + 1,
      activities: (day.activities || []).map((act) => ({ ...act })),
    })),
  };
}

export function TripDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [trip, setTrip] = useState(null);
  const [draft, setDraft] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [loadedId, setLoadedId] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState('');
  const [viewMode, setViewMode] = useState('map');
  const [showMetaForm, setShowMetaForm] = useState(false);

  const loading = loadedId !== id;

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    apiRequest(`/api/trips/${id}`, { signal: controller.signal })
      .then((data) => {
        if (!active) return;
        setTrip(data.trip);
        setDraft(toEditableDraft(data.trip));
        setDirty(false);
        setError(null);
        setNotice('');
        setConfirmDelete(false);
        setShowMetaForm(false);
        setViewMode(data.trip.days?.length ? 'map' : 'edit');
        setLoadedId(id);
      })
      .catch((err) => {
        if (!active || err.name === 'AbortError') return;
        setTrip(null);
        setDraft(null);
        setError({ message: err.message || 'Unable to load trip.' });
        setLoadedId(id);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [id]);

  function updateField(field, value) {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setDirty(true);
    setNotice('');
  }

  function updateDay(index, updatedDay) {
    setDraft((prev) => ({
      ...prev,
      days: prev.days.map((d, i) => (i === index ? updatedDay : d)),
    }));
    setDirty(true);
    setNotice('');
  }

  function addDay() {
    setDraft((prev) => {
      if (prev.days.length >= 14) return prev;
      return {
        ...prev,
        days: [
          ...prev.days,
          {
            clientKey: `day-${Date.now()}`,
            dayNumber: prev.days.length + 1,
            summary: '',
            activities: [],
          },
        ],
      };
    });
    setDirty(true);
    setNotice('');
    setViewMode('edit');
  }

  function removeDay(index) {
    setDraft((prev) => ({
      ...prev,
      days: prev.days
        .filter((_, i) => i !== index)
        .map((d, i) => ({ ...d, dayNumber: i + 1 })),
    }));
    setDirty(true);
    setNotice('');
  }

  function handleEditDay(dayIndex) {
    setViewMode('edit');
    setTimeout(() => {
      const target = document.getElementById(`day-editor-${dayIndex + 1}`);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }

  async function handleSave(e) {
    e.preventDefault();
    setError(null);
    setNotice('');

    if (draft.title.trim().length < 2) {
      setError({ message: 'Trip title must be at least 2 characters.' });
      setShowMetaForm(true);
      return;
    }
    if (draft.destination.trim().length < 2) {
      setError({ message: 'Destination must be at least 2 characters.' });
      setShowMetaForm(true);
      return;
    }
    if (!draft.startDate || !draft.endDate || draft.endDate < draft.startDate) {
      setError({ message: 'End date must be on or after start date.' });
      setShowMetaForm(true);
      return;
    }

    const parsedBudget = Number(draft.budgetINR);
    if (!Number.isFinite(parsedBudget) || parsedBudget < 0) {
      setError({ message: 'Budget must be a non-negative number in INR.' });
      setShowMetaForm(true);
      return;
    }

    const cleanDays = [];
    for (let i = 0; i < draft.days.length; i += 1) {
      const day = draft.days[i];
      const cleanActivities = [];
      for (let j = 0; j < day.activities.length; j += 1) {
        const act = day.activities[j];
        if (!String(act.title || '').trim()) {
          setError({ message: `Day ${i + 1}, Activity ${j + 1} needs a title before saving.` });
          setViewMode('edit');
          return;
        }
        const cost = act.estimatedCostINR === '' ? 0 : Number(act.estimatedCostINR);
        if (!Number.isFinite(cost) || cost < 0) {
          setError({ message: `Day ${i + 1}, "${act.title}" has an invalid cost.` });
          setViewMode('edit');
          return;
        }
        cleanActivities.push({
          timeSlot: String(act.timeSlot || '').trim(),
          title: String(act.title).trim(),
          location: String(act.location || '').trim(),
          mode: act.mode || 'other',
          estimatedCostINR: cost,
          notes: String(act.notes || '').trim(),
        });
      }

      cleanDays.push({
        dayNumber: i + 1,
        summary: String(day.summary || '').trim(),
        activities: cleanActivities,
      });
    }

    setSaving(true);
    try {
      const payload = {
        title: draft.title.trim(),
        destination: draft.destination.trim(),
        startDate: draft.startDate,
        endDate: draft.endDate,
        budgetINR: parsedBudget,
        tags: parseTagsInput(draft.tagsText),
        days: cleanDays,
      };
      const data = await apiRequest(`/api/trips/${id}`, { method: 'PATCH', body: payload });
      setTrip(data.trip);
      setDraft(toEditableDraft(data.trip));
      setDirty(false);
      setShowMetaForm(false);
      setNotice('Saved. Total estimated cost was recomputed by the server.');
    } catch (err) {
      setError({
        message: err.message || 'Unable to save changes.',
        details: err.details || [],
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await apiRequest(`/api/trips/${id}`, { method: 'DELETE' });
      navigate('/', { replace: true });
    } catch (err) {
      setError({ message: err.message || 'Unable to delete trip.' });
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="page-state">
        <div className="spinner" aria-hidden="true" />
        <p>Loading trip itinerary...</p>
      </div>
    );
  }

  if (!trip || !draft) {
    return (
      <div className="container">
        <div className="empty-card">
          <h2>Trip unavailable</h2>
          <p className="muted">{error?.message || 'This trip could not be loaded.'}</p>
          <Link to="/" className="btn btn-primary">Back to Dashboard</Link>
        </div>
      </div>
    );
  }

  const previewTotal = calculateLocalDaysTotal(draft.days);
  const displayedTotal = dirty ? previewTotal : trip.totalEstimatedCostINR;
  const totalStops = draft.days.reduce((sum, day) => sum + (day.activities?.length || 0), 0);
  const parsedTags = parseTagsInput(draft.tagsText);
  const showMetaInputs = viewMode === 'edit' || showMetaForm;

  return (
    <div className="container">
      <div className="detail-topbar">
        <Link to="/" className="back-link">← Back to trips</Link>
        <div className="detail-topbar-right">
          <span className={`source-badge source-${trip.generationSource}`}>
            {trip.generationSource === 'ai' ? 'AI Generated' : 'Manual'}
          </span>
          {confirmDelete ? (
            <div className="inline-confirm">
              <button type="button" className="btn btn-danger btn-sm" onClick={handleDelete} disabled={deleting}>
                {deleting ? 'Deleting...' : 'Confirm delete'}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmDelete(false)}>
                Cancel
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-danger-ghost btn-sm" onClick={() => setConfirmDelete(true)}>
              Delete trip
            </button>
          )}
        </div>
      </div>

      <form onSubmit={handleSave}>
        <section className="detail-hero-card">
          {!showMetaInputs ? (
            <div className="hero-summary">
              <div className="hero-summary-top">
                <div>
                  <h1 className="hero-title">{draft.title}</h1>
                  <p className="hero-subtitle">
                    <span className="hero-dest">{draft.destination}</span>
                    <span> · {formatDateRange(draft.startDate, draft.endDate)}</span>
                    <span> · {draft.days.length} day{draft.days.length === 1 ? '' : 's'}</span>
                    <span> · {totalStops} stop{totalStops === 1 ? '' : 's'}</span>
                  </p>
                  {parsedTags.length > 0 && (
                    <div className="tag-list" style={{ marginTop: '0.55rem' }}>
                      {parsedTags.map((tag) => (
                        <span key={tag} className="tag-pill">#{tag}</span>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowMetaForm(true)}
                >
                  Edit details
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="hero-edit-header">
                <span className="muted small"><strong>Trip Details</strong></span>
                {viewMode === 'map' && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setShowMetaForm(false)}
                  >
                    Hide details
                  </button>
                )}
              </div>
              <div className="detail-meta-grid">
                <label className="field field-span-2">
                  <span>Trip Title</span>
                  <input
                    type="text"
                    className="title-input"
                    value={draft.title}
                    onChange={(e) => updateField('title', e.target.value)}
                    required
                    maxLength={120}
                  />
                </label>

                <label className="field">
                  <span>Destination</span>
                  <input
                    type="text"
                    value={draft.destination}
                    onChange={(e) => updateField('destination', e.target.value)}
                    required
                    maxLength={120}
                  />
                </label>

                <label className="field">
                  <span>Target Budget (INR)</span>
                  <input
                    type="number"
                    min="0"
                    step="100"
                    value={draft.budgetINR}
                    onChange={(e) => updateField('budgetINR', e.target.value)}
                    required
                  />
                </label>

                <label className="field">
                  <span>Start Date</span>
                  <input
                    type="date"
                    value={draft.startDate}
                    onChange={(e) => updateField('startDate', e.target.value)}
                    required
                  />
                </label>

                <label className="field">
                  <span>End Date</span>
                  <input
                    type="date"
                    value={draft.endDate}
                    min={draft.startDate}
                    onChange={(e) => updateField('endDate', e.target.value)}
                    required
                  />
                </label>

                <label className="field field-span-2">
                  <span>Tags (comma-separated)</span>
                  <input
                    type="text"
                    value={draft.tagsText}
                    onChange={(e) => updateField('tagsText', e.target.value)}
                    placeholder="heritage, food, budget"
                  />
                </label>
              </div>
            </>
          )}

          <div className="hero-budget-wrap">
            <BudgetBar
              budgetINR={Number(draft.budgetINR) || 0}
              estimatedCostINR={displayedTotal}
              note={dirty ? 'Unsaved preview' : 'Server verified'}
            />
          </div>
        </section>

        {error && (
          <div className="alert alert-error" style={{ marginTop: '1rem' }}>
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
          </div>
        )}
        {notice && <div className="alert alert-success" style={{ marginTop: '1rem' }}>{notice}</div>}

        <div className="view-switch-bar">
          <div className="view-tabs" role="tablist" aria-label="Itinerary view mode">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'map'}
              className={viewMode === 'map' ? 'active' : ''}
              onClick={() => setViewMode('map')}
            >
              Route Map
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'edit'}
              className={viewMode === 'edit' ? 'active' : ''}
              onClick={() => setViewMode('edit')}
            >
              Edit Plan
            </button>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={addDay}
            disabled={draft.days.length >= 14}
          >
            + Add Day
          </button>
        </div>

        {viewMode === 'map' ? (
          <ItineraryRouteMap
            days={draft.days}
            destination={draft.destination}
            budgetINR={Number(draft.budgetINR) || 0}
            onEditDay={handleEditDay}
            onAddDay={addDay}
          />
        ) : draft.days.length === 0 ? (
          <div className="empty-card">
            <h3>No days added yet</h3>
            <p className="muted">Add your first day to start scheduling stops and cost estimates.</p>
            <button type="button" className="btn btn-primary" onClick={addDay}>
              + Add Day 1
            </button>
          </div>
        ) : (
          <div className="days-stack">
            {draft.days.map((day, idx) => (
              <div key={day._id || day.clientKey || idx} id={`day-editor-${idx + 1}`}>
                <ItineraryDayEditor
                  day={day}
                  dayIndex={idx}
                  canRemoveDay={draft.days.length > 0}
                  onChangeDay={(next) => updateDay(idx, next)}
                  onRemoveDay={() => removeDay(idx)}
                />
              </div>
            ))}
          </div>
        )}

        {(viewMode === 'edit' || dirty) && (
          <div className="save-bar">
            <span className={dirty ? 'save-state-dirty' : 'muted small'}>
              {dirty ? 'You have unsaved changes.' : 'All changes saved.'}
            </span>
            <div className="save-bar-actions">
              {dirty && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={saving}
                  onClick={() => {
                    setDraft(toEditableDraft(trip));
                    setDirty(false);
                    setError(null);
                  }}
                >
                  Reset
                </button>
              )}
              <button type="submit" className="btn btn-primary" disabled={saving || !dirty}>
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}