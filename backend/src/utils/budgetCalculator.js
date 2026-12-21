function calculateTotalCost(days = []) {
  if (!Array.isArray(days)) return 0;

  return days.reduce((tripTotal, day) => {
    const activities = Array.isArray(day.activities) ? day.activities : [];
    const dayTotal = activities.reduce((sum, activity) => {
      const cost = Number(activity?.estimatedCostINR);
      return sum + (Number.isFinite(cost) && cost >= 0 ? cost : 0);
    }, 0);
    return tripTotal + dayTotal;
  }, 0);
}

module.exports = { calculateTotalCost };