const Trip = require('../models/Trip');
const { AppError } = require('../middleware/errorMiddleware');
const { generateItinerary } = require('./aiService');
const { getTripDaysCount } = require('../schemas/tripSchemas');

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function findOwnedTrip(tripId, userId) {
  const trip = await Trip.findById(tripId);
  if (!trip) {
    throw new AppError(404, 'TRIP_NOT_FOUND', 'Trip not found');
  }
  if (trip.userId.toString() !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have permission to access this trip');
  }
  return trip;
}

async function listTrips(userId, { tag, search } = {}) {
  const filter = { userId };

  if (tag) {
    filter.tags = tag.toLowerCase();
  }

  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: pattern }, { destination: pattern }, { tags: pattern }];
  }

  return Trip.find(filter).sort({ updatedAt: -1 });
}

async function createTrip(userId, payload) {
  return Trip.create({
    userId,
    title: payload.title,
    destination: payload.destination,
    startDate: payload.startDate,
    endDate: payload.endDate,
    budgetINR: payload.budgetINR,
    tags: payload.tags || [],
    days: payload.days || [],
    generationSource: 'manual',
  });
}

async function generateTrip(userId, payload) {
  const daysCount = getTripDaysCount(payload.startDate, payload.endDate);
  const itinerary = await generateItinerary({
    destination: payload.destination,
    daysCount,
    budgetINR: payload.budgetINR,
    tags: payload.tags || [],
  });

  const title = payload.title || `${daysCount}-Day ${payload.destination} Trip`;

  return Trip.create({
    userId,
    title,
    destination: payload.destination,
    startDate: payload.startDate,
    endDate: payload.endDate,
    budgetINR: payload.budgetINR,
    tags: payload.tags || [],
    days: itinerary.days,
    generationSource: 'ai',
  });
}

async function getTripById(userId, tripId) {
  return findOwnedTrip(tripId, userId);
}

async function updateTrip(userId, tripId, payload) {
  const trip = await findOwnedTrip(tripId, userId);

  const allowedFields = ['title', 'destination', 'startDate', 'endDate', 'budgetINR', 'tags', 'days'];
  for (const field of allowedFields) {
    if (payload[field] !== undefined) {
      trip[field] = payload[field];
    }
  }

  // Triggers Trip.js pre('validate') date-range check and pre('save') cost recomputation
  await trip.save();
  return trip;
}

async function deleteTrip(userId, tripId) {
  const trip = await findOwnedTrip(tripId, userId);
  await trip.deleteOne();
  return { deleted: true, id: tripId };
}

module.exports = {
  listTrips,
  createTrip,
  generateTrip,
  getTripById,
  updateTrip,
  deleteTrip,
};