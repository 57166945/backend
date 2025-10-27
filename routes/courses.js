// backend/routes/courses.js
const express = require('express');
const { supabase } = require('../config/supabaseClient');
const { authenticateJWT, roleChecker, logActivity } = require('../middleware/authMiddleware');

const router = express.Router();

/**
 * GET /api/courses
 * - Returns all courses (authenticated users)
 */
router.get('/', authenticateJWT, async (req, res) => {
  try {
    const { data: courses, error } = await supabase
      .from('courses')
      .select(`
        id,
        name,
        code,
        faculty_id,
        assigned_lecturer,
        assigned_lecturer_details:assigned_lecturer(full_name, email),
        created_at
      `)
      .order('id', { ascending: true });

    if (error) throw error;
    res.json(courses || []);
  } catch (err) {
    console.error('❌ Error fetching courses:', err.message || err);
    res.status(500).json({ error: 'Failed to fetch courses' });
  }
});

/**
 * GET /api/courses/:id
 * - Get single course by integer ID
 */
router.get('/:id', authenticateJWT, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid course id' });

  try {
    const { data: courses, error } = await supabase
      .from('courses')
      .select('*, assigned_lecturer_details:assigned_lecturer(full_name, email)')
      .eq('id', id)
      .limit(1);

    if (error) throw error;
    if (!courses || courses.length === 0) return res.status(404).json({ error: 'Course not found' });

    res.json(courses[0]);
  } catch (err) {
    console.error('❌ Error fetching course:', err.message || err);
    res.status(500).json({ error: 'Failed to fetch course' });
  }
});

/**
 * POST /api/courses
 * - Create new course
 * - Allowed roles: program_leader, admin
 * - Body: { name, code, faculty_id, assigned_lecturer (optional) }
 */
router.post('/', authenticateJWT, roleChecker(['program_leader', 'admin']), async (req, res) => {
  const { name, code, faculty_id, assigned_lecturer } = req.body;

  if (!name || !code) return res.status(400).json({ error: 'Missing required fields: name, code' });

  try {
    // Insert course
    const { data: courseRows, error } = await supabase
      .from('courses')
      .insert([{ name, code, faculty_id: faculty_id || null, assigned_lecturer: assigned_lecturer || null }])
      .select();

    if (error) {
      // Unique constraint on code will surface here
      throw error;
    }

    const course = courseRows[0];

    // log activity
    await logActivity(req.user.userId, 'create_course', { courseId: course.id, code });

    res.status(201).json({ message: 'Course created successfully', course });
  } catch (err) {
    console.error('❌ Error creating course:', err.message || err);
    res.status(500).json({ error: 'Failed to create course' });
  }
});

/**
 * PUT /api/courses/:id
 * - Update course (name/code/faculty/assign lecturer)
 * - Allowed roles: program_leader, admin
 * - Body can include: name, code, faculty_id, assigned_lecturer
 */
router.put('/:id', authenticateJWT, roleChecker(['program_leader', 'admin']), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid course id' });

  const updatePayload = {};
  const allowed = ['name', 'code', 'faculty_id', 'assigned_lecturer'];
  allowed.forEach((k) => {
    if (req.body[k] !== undefined) updatePayload[k] = req.body[k];
  });

  if (Object.keys(updatePayload).length === 0) return res.status(400).json({ error: 'No valid fields to update' });

  try {
    const { data: updated, error } = await supabase
      .from('courses')
      .update(updatePayload)
      .eq('id', id)
      .select();

    if (error) throw error;
    if (!updated || updated.length === 0) return res.status(404).json({ error: 'Course not found' });

    await logActivity(req.user.userId, 'update_course', { courseId: id, changes: updatePayload });

    res.json({ message: 'Course updated', course: updated[0] });
  } catch (err) {
    console.error('❌ Error updating course:', err.message || err);
    res.status(500).json({ error: 'Failed to update course' });
  }
});

/**
 * POST /api/courses/:id/assign
 * - Assign a lecturer to a course
 * - Allowed roles: program_leader, admin
 * - Body: { lecturerId }
 */
router.post('/:id/assign', authenticateJWT, roleChecker(['program_leader', 'admin']), async (req, res) => {
  const id = Number(req.params.id);
  const lecturerId = Number(req.body.lecturerId);

  if (!Number.isInteger(id) || !Number.isInteger(lecturerId)) {
    return res.status(400).json({ error: 'Invalid course id or lecturerId' });
  }

  try {
    const { data: updated, error } = await supabase
      .from('courses')
      .update({ assigned_lecturer: lecturerId })
      .eq('id', id)
      .select();

    if (error) throw error;
    if (!updated || updated.length === 0) return res.status(404).json({ error: 'Course not found' });

    await logActivity(req.user.userId, 'assign_lecturer', { courseId: id, lecturerId });

    res.json({ message: 'Lecturer assigned successfully', course: updated[0] });
  } catch (err) {
    console.error('❌ Error assigning lecturer:', err.message || err);
    res.status(500).json({ error: 'Failed to assign lecturer' });
  }
});

module.exports = router;
