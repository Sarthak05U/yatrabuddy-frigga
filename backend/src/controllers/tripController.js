const tripService = require('../services/tripService');

async function list(req, res) {
  const query = req.validated?.query || {};
  const trips = await tripService.listTrips(req.user.id, query);
  res.status(200).json({ trips });
}

async function create(req, res) {
  const trip = await tripService.createTrip(req.user.id, req.body);
  res.status(201).json({ trip });
}

async function generate(req, res) {
  const trip = await tripService.generateTrip(req.user.id, req.body);
  res.status(201).json({ trip });
}

async function getById(req, res) {
  const trip = await tripService.getTripById(req.user.id, req.params.id);
  res.status(200).json({ trip });
}

async function update(req, res) {
  const trip = await tripService.updateTrip(req.user.id, req.params.id, req.body);
  res.status(200).json({ trip });
}

async function remove(req, res) {
  const result = await tripService.deleteTrip(req.user.id, req.params.id);
  res.status(200).json(result);
}

module.exports = { list, create, generate, getById, update, remove };