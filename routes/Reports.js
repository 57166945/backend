// backend/routes/reports.js
const express = require('express');
const { supabase } = require('../config/supabaseClient');
const { authenticateJWT, roleChecker, logActivity } = require('../middleware/authMiddleware');
const router = express.Router();

// Get all reports (any authenticated user)
router.get('/', authenticateJWT, async (req, res) => {
  try {
    const { data: reports, error } = await supabase
      .from('reports')
      .select('*, users:lecturer_id(full_name, email)')
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json(reports);
  } catch (error) {
    console.error('Error fetching reports:', error);
    res.status(500).json({ error: 'Failed to fetch reports' });
  }
});

// Create new report - only lecturer or program leaders can create
router.post('/', authenticateJWT, roleChecker(['lecturer', 'program_leader', 'principal_lecturer']), async (req, res) => {
  const reportData = { ...req.body, lecturer_id: req.user.userId, created_by: req.user.userId };
  try {
    const { data: newReport, error } = await supabase
      .from('reports')
      .insert([reportData])
      .select();

    if (error) throw error;

    await logActivity(req.user.userId, 'create_report', { reportId: newReport[0].id });

    res.json({ message: 'Report created successfully', reportId: newReport[0].id });
  } catch (error) {
    console.error('Error creating report:', error);
    res.status(500).json({ error: 'Failed to create report' });
  }
});

// Get reports for specific user
router.get('/user/:userId', authenticateJWT, async (req, res) => {
  try {
    const { data: reports, error } = await supabase
      .from('reports')
      .select('*')
      .eq('created_by', Number(req.params.userId))
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json(reports);
  } catch (error) {
    console.error('Error fetching user reports:', error);
    res.status(500).json({ error: 'Failed to fetch user reports' });
  }
});

// Update report with PRL feedback - only PRL can update feedback
router.put('/:id', authenticateJWT, roleChecker('principal_lecturer'), async (req, res) => {
  const { id } = req.params;
  const updateData = { ...req.body, updated_at: new Date().toISOString() };
  try {
    const { data: updatedReport, error } = await supabase
      .from('reports')
      .update(updateData)
      .eq('id', id)
      .select();

    if (error) throw error;

    await logActivity(req.user.userId, 'update_report', { reportId: id });

    res.json({ message: 'Report updated successfully', report: updatedReport[0] });
  } catch (error) {
    console.error('Error updating report:', error);
    res.status(500).json({ error: 'Failed to update report' });
  }
});

module.exports = router;
