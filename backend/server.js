const app = require('./src/app');
const env = require('./src/config/env');
const { connectDB } = require('./src/config/db');

async function startServer() {
  try {
    await connectDB();
    app.listen(env.port, () => {
      console.log(`YatraBuddy API running on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

startServer();