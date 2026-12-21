const mongoose = require('mongoose');
const { calculateTotalCost } = require('../utils/budgetCalculator');

const activitySchema = new mongoose.Schema(
  {
    timeSlot: { type: String, trim: true, default: '' },
    title: { type: String, required: true, trim: true },
    location: { type: String, trim: true, default: '' },
    mode: {
      type: String,
      enum: ['rail', 'road', 'walk', 'transit', 'other'],
      default: 'other',
    },
    estimatedCostINR: { type: Number, min: 0, default: 0 },
    notes: { type: String, trim: true, default: '' },
  },
  { _id: true }
);

const daySchema = new mongoose.Schema(
  {
    dayNumber: { type: Number, required: true, min: 1 },
    summary: { type: String, trim: true, default: '' },
    activities: { type: [activitySchema], default: [] },
  },
  { _id: true }
);

const tripSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    destination: { type: String, required: true, trim: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    budgetINR: { type: Number, required: true, min: 0 },
    tags: { type: [String], default: [] },
    generationSource: {
      type: String,
      enum: ['ai', 'manual'],
      default: 'manual',
    },
    days: { type: [daySchema], default: [] },
    totalEstimatedCostINR: { type: Number, min: 0, default: 0 },
  },
  { timestamps: true }
);

tripSchema.pre('validate', function validateDateOrder() {
  if (this.startDate && this.endDate && this.endDate < this.startDate) {
    this.invalidate('endDate', 'End date must be on or after start date');
  }
});

tripSchema.pre('save', function recomputeTotal(next) {
  this.tags = this.tags.map((tag) => tag.trim()).filter(Boolean);
  this.totalEstimatedCostINR = calculateTotalCost(this.days);
  next();
});

module.exports = mongoose.model('Trip', tripSchema);
