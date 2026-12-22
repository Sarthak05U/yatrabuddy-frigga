import { formatINR } from '../utils/format';

export function BudgetBar({ budgetINR = 0, estimatedCostINR = 0, compact = false, note = '' }) {
  const budget = Math.max(0, Number(budgetINR) || 0);
  const spent = Math.max(0, Number(estimatedCostINR) || 0);
  const diff = budget - spent;
  const isOver = spent > budget;
  const ratio = budget > 0 ? Math.min(100, (spent / budget) * 100) : spent > 0 ? 100 : 0;
  const statusClass = isOver ? 'over' : ratio >= 85 ? 'near' : 'under';

  return (
    <div className={`budget-bar ${compact ? 'budget-bar-compact' : ''}`}>
      <div className="budget-meta">
        <span>
          <strong>{formatINR(spent)}</strong> of {formatINR(budget)}
          {note ? <span className="muted"> · {note}</span> : null}
        </span>
        <span className={`budget-pill budget-pill-${statusClass}`}>
          {isOver ? `Over by ${formatINR(Math.abs(diff))}` : `${formatINR(diff)} left`}
        </span>
      </div>
      <div className="budget-track" role="progressbar" aria-valuenow={Math.round(ratio)} aria-valuemin={0} aria-valuemax={100}>
        <div className={`budget-fill budget-fill-${statusClass}`} style={{ width: `${ratio}%` }} />
      </div>
    </div>
  );
}