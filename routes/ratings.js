// backend/routes/ratings.js
const express = require('express');
const { supabase } = require('../config/supabaseClient');
const { authenticateJWT, roleChecker, logActivity } = require('../middleware/authMiddleware');
const router = express.Router();

// Get all ratings - admin/PL/PRL/lecturer could view; but require auth
router.get('/', authenticateJWT, async (req, res) => {
  try {
    const { data: ratings, error } = await supabase
      .from('ratings')
      .select('*, student:student_id(full_name), lecturer:lecturer_id(full_name), course:course_id(name)')
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json(ratings);
  } catch (error) {
    console.error('Error fetching ratings:', error);
    res.status(500).json({ error: 'Failed to fetch ratings' });
  }
});

// Create rating - only students allowed
router.post('/', authenticateJWT, roleChecker('student'), async (req, res) => {
  try {
    const payload = { ...req.body, student_id: req.user.userId };
    const { data: rating, error } = await supabase
      .from('ratings')
      .insert([payload])
      .select();

    if (error) throw error;

    await logActivity(req.user.userId, 'create_rating', { ratingId: rating[0].id });

    res.json({ message: 'Rating submitted successfully', rating: rating[0] });
  } catch (error) {
    console.error('Error creating rating:', error);
    res.status(500).json({ error: 'Failed to submit rating' });
  }
});

module.exports = router;
