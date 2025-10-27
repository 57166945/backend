// backend/middleware/authMiddleware.js
const jwt = require('jsonwebtoken');
const { supabase } = require('../config/supabaseClient');

function authenticateJWT(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'Missing Authorization header' });

  const token = authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Invalid Authorization header' });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload; // { userId, email, role }
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

/**
 * roleChecker('lecturer') or roleChecker(['lecturer','principal_lecturer'])
 */
function roleChecker(required) {
  return (req, res, next) => {
    const userRole = req.user?.role;
    const allowed = Array.isArray(required) ? required.includes(userRole) : userRole === required;
    if (!allowed) return res.status(403).json({ error: 'Forbidden: insufficient role' });
    next();
  };
}

// Log activity helper
async function logActivity(userId, action, meta = {}) {
  try {
    await supabase
      .from('activity_logs')
      .insert([{ user_id: userId, action, meta }]);
  } catch (err) {
    console.warn('Activity log failed:', err.message || err);
  }
}

module.exports = { authenticateJWT, roleChecker, logActivity };
