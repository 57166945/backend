// backend/routes/classes.js
const express = require('express');
const { supabase } = require('../config/supabaseClient');
const { authenticateJWT, roleChecker, logActivity } = require('../middleware/authMiddleware');

const router = express.Router();

/**
 * GET /api/classes
 * - Return all classes (authenticated users)
 */
router.get('/', authenticateJWT, async (req, res) => {
  try {
    const { data: classes, error } = await supabase
      .from('classes')
      .select(`
        id,
        name,
        course_id,
        course_details:course_id(name, code),
        lecturer_id,
        lecturer_details:lecturer_id(full_name, email),
        venue,
        scheduled_time,
        created_at
      `)
      .order('id', { ascending: true });

    if (error) throw error;
    res.json(classes || []);
  } catch (err) {
    console.error('❌ Error fetching classes:', err.message || err);
    res.status(500).json({ error: 'Failed to fetch classes' });
  }
});

/**
 * GET /api/classes/lecturer/:lecturerId
 * - Return classes assigned to a lecturer (authenticated)
 */
router.get('/lecturer/:lecturerId', authenticateJWT, async (req, res) => {
  const lecturerId = Number(req.params.lecturerId);
  if (!Number.isInteger(lecturerId)) return res.status(400).json({ error: 'Invalid lecturer id' });

  try {
    const { data: classes, error } = await supabase
      .from('classes')
      .select(`
        id,
        name,
        course_id,
        course_details:course_id(name, code),
        lecturer_id,
        venue,
        scheduled_time,
        created_at
      `)
      .eq('lecturer_id', lecturerId)
      .order('id', { ascending: true });

    if (error) throw error;
    res.json(classes || []);
  } catch (err) {
    console.error('❌ Error fetching lecturer classes:', err.message || err);
    res.status(500).json({ error: 'Failed to fetch lecturer classes' });
  }
});

/**
 * GET /api/classes/:id
 * - Return single class by id
 */
router.get('/:id', authenticateJWT, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid class id' });

  try {
    const { data: classes, error } = await supabase
      .from('classes')
      .select('*, course_details:course_id(name, code), lecturer_details:lecturer_id(full_name, email)')
      .eq('id', id)
      .limit(1);

    if (error) throw error;
    if (!classes || classes.length === 0) return res.status(404).json({ error: 'Class not found' });

    res.json(classes[0]);
  } catch (err) {
    console.error('❌ Error fetching class:', err.message || err);
    res.status(500).json({ error: 'Failed to fetch class' });
  }
});

/**
 * POST /api/classes
 * - Create a class
 * - Allowed roles: lecturer, program_leader, admin
 * - Body: { name, course_id, lecturer_id (optional), venue, scheduled_time }
 * - If lecturer_id not provided, uses req.user.userId if user's role is lecturer
 */
router.post('/', authenticateJWT, roleChecker(['lecturer', 'program_leader', 'admin']), async (req, res) => {
  let { name, course_id, lecturer_id, venue, scheduled_time } = req.body;

  if (!name || !course_id) return res.status(400).json({ error: 'Missing required fields: name, course_id' });

  // if lecturer role and lecturer_id not provided, set to requester
  if (!lecturer_id && req.user.role === 'lecturer') lecturer_id = req.user.userId;

  try {
    const { data: newClassRows, error } = await supabase
      .from('classes')
      .insert([{ name, course_id: Number(course_id), lecturer_id: lecturer_id ? Number(lecturer_id) : null, venue: venue || null, scheduled_time: scheduled_time || null }])
      .select();

    if (error) throw error;

    const newClass = newClassRows[0];

    await logActivity(req.user.userId, 'create_class', { classId: newClass.id, course_id: course_id });

    res.status(201).json({ message: 'Class created successfully', class: newClass });
  } catch (err) {
    console.error('❌ Error creating class:', err.message || err);
    res.status(500).json({ error: 'Failed to create class' });
  }
});

/**
 * PUT /api/classes/:id
 * - Update class
 * - Allowed roles: lecturer (only if they own the class), program_leader, admin
 * - Body can include: name, course_id, lecturer_id, venue, scheduled_time
 */
router.put('/:id', authenticateJWT, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid class id' });

  // fetch existing class
  try {
    const { data: existingRows, error: fetchErr } = await supabase
      .from('classes')
      .select('*')
      .eq('id', id)
      .limit(1);

    if (fetchErr) throw fetchErr;
    if (!existingRows || existingRows.length === 0) return res.status(404).json({ error: 'Class not found' });

    const existing = existingRows[0];

    // Role rules:
    // - program_leader/admin can update any class
    // - lecturer can update only their own classes
    if (req.user.role === 'lecturer' && existing.lecturer_id !== req.user.userId) {
      return res.status(403).json({ error: 'Forbidden: lecturers can only update their own classes' });
    }

    if (!['program_leader', 'admin', 'lecturer'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: insufficient role' });
    }

    const allowed = ['name', 'course_id', 'lecturer_id', 'venue', 'scheduled_time'];
    const updatePayload = {};
    allowed.forEach((k) => {
      if (req.body[k] !== undefined) updatePayload[k] = req.body[k];
    });

    if (Object.keys(updatePayload).length === 0) return res.status(400).json({ error: 'No valid fields to update' });

    const { data: updatedRows, error: updateErr } = await supabase
      .from('classes')
      .update(updatePayload)
      .eq('id', id)
      .select();

    if (updateErr) throw updateErr;

    await logActivity(req.user.userId, 'update_class', { classId: id, changes: updatePayload });

    res.json({ message: 'Class updated', class: updatedRows[0] });
  } catch (err) {
    console.error('❌ Error updating class:', err.message || err);
    res.status(500).json({ error: 'Failed to update class' });
  }
});

module.exports = router;
