const authService = require('../services/authService');

async function register(req, res) {
  const result = await authService.register(req.body);
  res.status(201).json(result);
}

async function login(req, res) {
  const result = await authService.login(req.body);
  res.status(200).json(result);
}

async function me(req, res) {
  const result = await authService.getProfile(req.user.id);
  res.status(200).json(result);
}

module.exports = { register, login, me };