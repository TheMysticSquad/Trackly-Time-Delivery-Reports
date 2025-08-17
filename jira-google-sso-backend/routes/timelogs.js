const express = require('express');
const { v4: uuidv4 } = require('uuid');
const pool = require('../db');
const router = express.Router();

// Add a time log
router.post('/', async (req, res) => {
  const { user_id, issue_id, project_id, date, hours, description } = req.body;

  try {
    const id = uuidv4();
    await pool.query(
      `INSERT INTO timelogs (id, user_id, issue_id, project_id, date, hours, description, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,NOW())`,
      [id, user_id, issue_id, project_id, date, hours, description]
    );
    res.json({ success: true, timelog_id: id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// List all logs for a user
router.get('/:user_id', async (req, res) => {
  const { user_id } = req.params;
  try {
    const result = await pool.query(
      `SELECT * FROM timelogs WHERE user_id=$1 ORDER BY date DESC`,
      [user_id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Export CSV
router.get('/export/:user_id', async (req, res) => {
  const { user_id } = req.params;
  try {
    const result = await pool.query(
      `SELECT issue_id, project_id, date, hours, description FROM timelogs WHERE user_id=$1 ORDER BY date DESC`,
      [user_id]
    );

    const csv = [
      ['Issue ID', 'Project ID', 'Date', 'Hours', 'Description'],
      ...result.rows.map(r => [r.issue_id, r.project_id, r.date, r.hours, r.description || ''])
    ]
      .map(e => e.join(','))
      .join('\n');

    res.header('Content-Type', 'text/csv');
    res.attachment('timelogs.csv');
    res.send(csv);
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
