import { useState } from 'react';
import { calculateLocalDaysTotal, formatINR } from '../utils/format';

const MODE_META = {
  walk: { label: 'Walk', className: 'mode-walk' },
  road: { label: 'Road', className: 'mode-road' },
  rail: { label: 'Rail', className: 'mode-rail' },
  transit: { label: 'Transit', className: 'mode-transit' },
  other: { label: 'Stop', className: 'mode-other' },
};

function ModeIcon({ mode }) {
  switch (mode) {
    case 'walk':
      return (
        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="13" cy="4" r="1.8" />
          <path d="M10 21l2-7 3 2 1 5" />
          <path d="M9 11l3-3 3 2 3 1" />
          <path d="M8 14l2-3" />
        </svg>
      );
    case 'road':
      return (
        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 17h14l-1.5-6h-11L5 17z" />
          <path d="M7.5 11L9 7h6l1.5 4" />
          <circle cx="7.5" cy="17.5" r="1.5" />
          <circle cx="16.5" cy="17.5" r="1.5" />
        </svg>
      );
    case 'rail':
      return (
        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="6" y="4" width="12" height="13" rx="2.5" />
          <path d="M6 11h12" />
          <path d="M9 17l-2 4" />
          <path d="M15 17l2 4" />
          <circle cx="9.5" cy="14" r="0.8" fill="currentColor" />
          <circle cx="14.5" cy="14" r="0.8" fill="currentColor" />
        </svg>
      );
    case 'transit':
      return (
        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="4" y="5" width="16" height="12" rx="2" />
          <path d="M4 11h16" />
          <circle cx="8" cy="19" r="1.5" />
          <circle cx="16" cy="19" r="1.5" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 21s-6-5.6-6-10a6 6 0 1112 0c0 4.4-6 10-6 10z" />
          <circle cx="12" cy="11" r="2" />
        </svg>
      );
  }
}

function buildMapsUrl(activity, destination) {
  const query = [activity.title, activity.location, destination].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function ItineraryRouteMap({ days = [], destination = '', budgetINR = 0, onEditDay, onAddDay }) {
  const [selectedDay, setSelectedDay] = useState(0);
  const [expandedKey, setExpandedKey] = useState(null);

  if (days.length === 0) {
    return (
      <div className="empty-card">
        <h3>Your route map is empty</h3>
        <p className="muted">Add your first day to plot stops along the journey.</p>
        <button type="button" className="btn btn-primary" onClick={onAddDay}>
          + Add Day 1
        </button>
      </div>
    );
  }

  const safeDayIndex = selectedDay === 'all' ? 'all' : Math.min(selectedDay, days.length - 1);
  const visibleDays =
    safeDayIndex === 'all'
      ? days.map((day, idx) => ({ day, idx }))
      : [{ day: days[safeDayIndex], idx: safeDayIndex }];

  const perDayTarget = days.length > 0 ? Math.round((Number(budgetINR) || 0) / days.length) : 0;

  return (
    <div className="route-map-shell">
      {/* Metro-style Day Switcher Rail */}
      <div className="day-rail-wrap">
        <div className="day-rail" role="tablist" aria-label="Trip days">
          {days.map((day, idx) => {
            const isActive = safeDayIndex === idx;
            const daySpend = calculateLocalDaysTotal([day]);
            return (
              <button
                key={day._id || day.clientKey || idx}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`day-rail-node ${isActive ? 'active' : ''}`}
                onClick={() => {
                  setSelectedDay(idx);
                  setExpandedKey(null);
                }}
              >
                <span className="day-rail-dot">{day.dayNumber || idx + 1}</span>
                <span className="day-rail-text">
                  <strong>Day {day.dayNumber || idx + 1}</strong>
                  <small>{formatINR(daySpend)}</small>
                </span>
              </button>
            );
          })}
          {days.length > 1 && (
            <button
              type="button"
              role="tab"
              aria-selected={safeDayIndex === 'all'}
              className={`day-rail-all ${safeDayIndex === 'all' ? 'active' : ''}`}
              onClick={() => {
                setSelectedDay('all');
                setExpandedKey(null);
              }}
            >
              All {days.length} Days
            </button>
          )}
        </div>
      </div>

      {/* Route Map Canvas */}
      <div className="route-canvas">
        {visibleDays.map(({ day, idx: dayIdx }) => {
          const activities = Array.isArray(day.activities) ? day.activities : [];
          const dayTotal = calculateLocalDaysTotal([day]);
          const dayNum = day.dayNumber || dayIdx + 1;
          const isOverDayTarget = perDayTarget > 0 && dayTotal > perDayTarget;

          return (
            <section key={day._id || day.clientKey || dayIdx} className="route-day-section">
              {/* Start Station Banner */}
              <div className="route-endpoint route-endpoint-start">
                <div className="endpoint-pin endpoint-pin-start" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="9" />
                    <polygon points="10,14 11.5,9.5 16,8 14.5,12.5" fill="currentColor" stroke="none" />
                  </svg>
                </div>
                <div className="endpoint-card">
                  <div className="endpoint-meta">
                    <span className="day-badge">Day {dayNum}</span>
                    <span className="muted small">
                      {activities.length} stop{activities.length === 1 ? '' : 's'}
                    </span>
                    <span className={`endpoint-cost ${isOverDayTarget ? 'over' : ''}`}>
                      {formatINR(dayTotal)}
                      {perDayTarget > 0 ? <small> / ~{formatINR(perDayTarget)} avg</small> : null}
                    </span>
                  </div>
                  <h3>{day.summary || `Day ${dayNum} Route`}</h3>
                </div>
              </div>

              {activities.length === 0 ? (
                <div className="route-empty-day">
                  <p className="muted">No stops plotted for Day {dayNum} yet.</p>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onEditDay(dayIdx)}
                  >
                    + Add stops for Day {dayNum}
                  </button>
                </div>
              ) : (
                <div className="route-spine">
                  {activities.map((act, actIdx) => {
                    const stopKey = `${dayIdx}-${actIdx}`;
                    const isExpanded = expandedKey === stopKey;
                    const side = actIdx % 2 === 0 ? 'left' : 'right';
                    const modeKey = MODE_META[act.mode] ? act.mode : 'other';
                    const modeInfo = MODE_META[modeKey];
                    const cost = Number(act.estimatedCostINR) || 0;
                    const hasNext = actIdx < activities.length - 1;

                    return (
                      <div
                        key={act._id || act.clientKey || stopKey}
                        className={`route-row route-row-${side} ${isExpanded ? 'is-expanded' : ''}`}
                      >
                        {/* Center spine column with numbered map pin */}
                        <div className="route-node-col">
                          <span className={`route-pin ${modeInfo.className}`}>
                            {actIdx + 1}
                          </span>
                          {hasNext && (
                            <span className={`route-mode-pill ${modeInfo.className}`} title={`Travel mode: ${modeInfo.label}`}>
                              <ModeIcon mode={modeKey} />
                            </span>
                          )}
                        </div>

                        {/* Compact alternating stop card */}
                        <div className="route-card-slot">
                          <div className={`stop-card stop-card-${side}`}>
                            <button
                              type="button"
                              className="stop-card-trigger"
                              aria-expanded={isExpanded}
                              onClick={() => setExpandedKey(isExpanded ? null : stopKey)}
                            >
                              <div className="stop-top-row">
                                <span className="stop-time">
                                  {act.timeSlot || `Stop ${actIdx + 1}`}
                                </span>
                                <span className={`stop-cost ${cost === 0 ? 'stop-cost-free' : ''}`}>
                                  {cost === 0 ? 'Free' : formatINR(cost)}
                                </span>
                              </div>

                              <div className="stop-title">{act.title || 'Untitled Stop'}</div>

                              <div className="stop-bottom-row">
                                <span className="stop-location">
                                  {act.location || destination || 'Location TBD'}
                                </span>
                                <span className="stop-chevron" aria-hidden="true">
                                  {isExpanded ? '−' : '+'}
                                </span>
                              </div>
                            </button>

                            {isExpanded && (
                              <div className="stop-drawer">
                                <div className="stop-drawer-tags">
                                  <span className={`mode-chip ${modeInfo.className}`}>
                                    <ModeIcon mode={modeKey} />
                                    <span>{modeInfo.label}</span>
                                  </span>
                                </div>

                                {act.notes ? (
                                  <p className="stop-notes">{act.notes}</p>
                                ) : (
                                  <p className="stop-notes muted">No extra tip saved for this stop yet.</p>
                                )}

                                <div className="stop-actions">
                                  <a
                                    href={buildMapsUrl(act, destination)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="btn btn-secondary btn-sm"
                                  >
                                    Open in Maps ↗
                                  </a>
                                  <button
                                    type="button"
                                    className="btn btn-ghost btn-sm"
                                    onClick={() => onEditDay(dayIdx)}
                                  >
                                    Edit stop
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* End of Day Marker */}
              <div className="route-endpoint route-endpoint-end">
                <div className="endpoint-pin endpoint-pin-end" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 4v16" />
                    <path d="M5 5h11l-2.5 4L16 13H5" fill="currentColor" stroke="none" />
                  </svg>
                </div>
                <div className="endpoint-end-row">
                  <span className="endpoint-end-label">
                    End of Day {dayNum} · <strong>{formatINR(dayTotal)}</strong>
                  </span>
                  {safeDayIndex !== 'all' && dayIdx < days.length - 1 && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setSelectedDay(dayIdx + 1);
                        setExpandedKey(null);
                      }}
                    >
                      Next: Day {days[dayIdx + 1].dayNumber || dayIdx + 2} →
                    </button>
                  )}
                </div>
              </div>
            </section>
          );
        })}
      </div>

      {/* Subtle hint & quick legend */}
      <div className="route-legend">
        <span className="muted small">Tap any stop to view tips &amp; Google Maps pin.</span>
        <div className="route-legend-items">
          {Object.entries(MODE_META).map(([key, info]) => (
            <span key={key} className={`legend-dot ${info.className}`}>
              <ModeIcon mode={key} />
              <span>{info.label}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}