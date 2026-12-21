const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const tripRoutes = require('./routes/tripRoutes');
const { notFoundHandler, errorMiddleware } = require('./middleware/errorMiddleware');

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'yatrabuddy-api' });
});

// Routes will be mounted here in the next step:
app.use('/api/auth', authRoutes);
app.use('/api/trips', tripRoutes);

app.use(notFoundHandler);
app.use(errorMiddleware);

module.exports = app;