const { calculateTotalCost } = require('../src/utils/budgetCalculator');

describe('budgetCalculator.calculateTotalCost', () => {
  test('returns 0 for empty or non-array input', () => {
    expect(calculateTotalCost()).toBe(0);
    expect(calculateTotalCost([])).toBe(0);
    expect(calculateTotalCost(null)).toBe(0);
    expect(calculateTotalCost('invalid')).toBe(0);
  });

  test('sums valid costs across multiple days', () => {
    const days = [
      {
        dayNumber: 1,
        activities: [
          { title: 'Virupaksha Temple', estimatedCostINR: 300 },
          { title: 'Auto ride', estimatedCostINR: 1500 },
        ],
      },
      {
        dayNumber: 2,
        activities: [
          { title: 'Coracle ride', estimatedCostINR: 700 },
          { title: 'Sunset hike', estimatedCostINR: 0 },
        ],
      },
    ];

    expect(calculateTotalCost(days)).toBe(2500);
  });

  test('ignores negative, NaN, Infinity, and missing activity arrays', () => {
    const days = [
      {
        dayNumber: 1,
        activities: [
          { title: 'Valid', estimatedCostINR: 500 },
          { title: 'Negative', estimatedCostINR: -200 },
          { title: 'NaN value', estimatedCostINR: 'abc' },
          { title: 'Infinite', estimatedCostINR: Infinity },
        ],
      },
      { dayNumber: 2 },
    ];

    expect(calculateTotalCost(days)).toBe(500);
  });
});