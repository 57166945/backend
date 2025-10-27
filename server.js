// backend/server.js
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Basic middleware
app.use(cors({
  origin: process.env.CLIENT_URL || 'https://backend-nuq2.onrender.com',
  credentials: true
}));
app.use(express.json());

// Basic public test route
app.get('/api', (req, res) => {
  res.json({
    message: '✅ Lecturer Reporting System API is running!',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// Health check: test supabase connection
app.get('/api/health', async (req, res) => {
  try {
    const { supabase } = require('./config/supabaseClient');
    const { error } = await supabase.from('users').select('id').limit(1);
    res.json({
      status: error ? 'Error' : 'OK',
      database: error ? 'Disconnected' : 'Connected',
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.status(500).json({
      status: 'Error',
      database: 'Connection failed',
      message: err.message
    });
  }
});

// safe require helper to avoid crash if a route file is missing
function safeRequire(path) {
  try {
    return require(path);
  } catch (err) {
    console.warn(`⚠️ Warning: Could not load ${path}: ${err.message}`);
    return null;
  }
}

// load middleware (must exist)
const { authenticateJWT, roleChecker } = safeRequire('./middleware/authMiddleware') || {};

// Import route modules (they handle their own role checks)
const authRoutes = safeRequire('./routes/auth');
const reportRoutes = safeRequire('./routes/reports');
const dashboardRoutes = safeRequire('./routes/dashboard');
const courseRoutes = safeRequire('./routes/courses');
const ratingRoutes = safeRequire('./routes/ratings');
const classRoutes = safeRequire('./routes/classes');

// Mount routes (only if present)
if (authRoutes) app.use('/api/auth', authRoutes);
if (reportRoutes) app.use('/api/reports', reportRoutes);
if (dashboardRoutes) app.use('/api/dashboard', dashboardRoutes);
if (courseRoutes) app.use('/api/courses', courseRoutes);
if (ratingRoutes) app.use('/api/ratings', ratingRoutes);
if (classRoutes) app.use('/api/classes', classRoutes);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// central error handler
app.use((err, req, res, next) => {
  console.error('🚨 Unhandled error:', err.stack || err);
  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on PORT ${PORT}`);
  console.log(`📌 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔗 API root: http://localhost:${PORT}/api`);
  console.log('\n📋 Routes loaded:');
  if (authRoutes) console.log('  - /api/auth (authRoutes)');
  if (reportRoutes) console.log('  - /api/reports (reportRoutes)');
  if (dashboardRoutes) console.log('  - /api/dashboard (dashboardRoutes)');
  if (courseRoutes) console.log('  - /api/courses (courseRoutes)');
  if (ratingRoutes) console.log('  - /api/ratings (ratingRoutes)');
  if (classRoutes) console.log('  - /api/classes (classRoutes)');
});

