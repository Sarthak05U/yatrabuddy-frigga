import { calculateLocalDaysTotal, formatINR } from '../utils/format';

const TRAVEL_MODES = ['walk', 'road', 'rail', 'transit', 'other'];

export function ItineraryDayEditor({ day, dayIndex, onChangeDay, onRemoveDay, canRemoveDay }) {
  const dayTotal = calculateLocalDaysTotal([day]);

  function updateActivity(actIndex, field, value) {
    const nextActivities = day.activities.map((act, idx) =>
      idx === actIndex ? { ...act, [field]: value } : act
    );
    onChangeDay({ ...day, activities: nextActivities });
  }

  function addActivity() {
    const nextActivities = [
      ...day.activities,
      {
        clientKey: `act-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timeSlot: '',
        title: '',
        location: '',
        mode: 'other',
        estimatedCostINR: 0,
        notes: '',
      },
    ];
    onChangeDay({ ...day, activities: nextActivities });
  }

  function removeActivity(actIndex) {
    onChangeDay({
      ...day,
      activities: day.activities.filter((_, idx) => idx !== actIndex),
    });
  }

  return (
    <section className="day-card">
      <div className="day-card-header">
        <div className="day-header-left">
          <span className="day-badge">Day {day.dayNumber || dayIndex + 1}</span>
          <input
            type="text"
            className="day-summary-input"
            value={day.summary || ''}
            onChange={(e) => onChangeDay({ ...day, summary: e.target.value })}
            placeholder="Day theme (e.g., Forts & Local Markets)"
            maxLength={300}
          />
        </div>
        <div className="day-header-right">
          <span className="day-subtotal">{formatINR(dayTotal)}</span>
          {canRemoveDay && (
            <button
              type="button"
              className="btn btn-danger-ghost btn-sm"
              onClick={onRemoveDay}
            >
              Remove day
            </button>
          )}
        </div>
      </div>

      {day.activities.length === 0 ? (
        <p className="empty-inline">No activities added yet for this day.</p>
      ) : (
        <div className="activity-list">
          {day.activities.map((act, actIndex) => (
            <div key={act._id || act.clientKey || actIndex} className="activity-row">
              <div className="activity-grid">
                <label className="field">
                  <span>Time</span>
                  <input
                    type="text"
                    value={act.timeSlot || ''}
                    onChange={(e) => updateActivity(actIndex, 'timeSlot', e.target.value)}
                    placeholder="09:00 AM"
                    maxLength={40}
                  />
                </label>

                <label className="field">
                  <span>Activity Title *</span>
                  <input
                    type="text"
                    value={act.title || ''}
                    onChange={(e) => updateActivity(actIndex, 'title', e.target.value)}
                    placeholder="e.g., Virupaksha Temple"
                    maxLength={160}
                  />
                </label>

                <label className="field">
                  <span>Location</span>
                  <input
                    type="text"
                    value={act.location || ''}
                    onChange={(e) => updateActivity(actIndex, 'location', e.target.value)}
                    placeholder="Area or landmark"
                    maxLength={160}
                  />
                </label>

                <label className="field">
                  <span>Mode</span>
                  <select
                    value={act.mode || 'other'}
                    onChange={(e) => updateActivity(actIndex, 'mode', e.target.value)}
                  >
                    {TRAVEL_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m.charAt(0).toUpperCase() + m.slice(1)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>Est. Cost (INR)</span>
                  <input
                    type="number"
                    min="0"
                    step="50"
                    value={act.estimatedCostINR === '' ? '' : act.estimatedCostINR}
                    onChange={(e) =>
                      updateActivity(
                        actIndex,
                        'estimatedCostINR',
                        e.target.value === '' ? '' : e.target.value
                      )
                    }
                  />
                </label>
              </div>

              <div className="activity-bottom">
                <input
                  type="text"
                  className="notes-input"
                  value={act.notes || ''}
                  onChange={(e) => updateActivity(actIndex, 'notes', e.target.value)}
                  placeholder="Optional note (tickets, best timing, packing tip...)"
                  maxLength={500}
                />
                <button
                  type="button"
                  className="btn btn-danger-ghost btn-sm"
                  onClick={() => removeActivity(actIndex)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="day-card-footer">
        <button type="button" className="btn btn-secondary btn-sm" onClick={addActivity}>
          + Add Activity
        </button>
      </div>
    </section>
  );
}