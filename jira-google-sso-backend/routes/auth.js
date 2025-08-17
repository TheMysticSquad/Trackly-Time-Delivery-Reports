const express = require('express');
const { OAuth2Client } = require('google-auth-library');
const axios = require('axios');
const pool = require('../db');
const router = express.Router();
const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const { v4: uuidv4 } = require('uuid');

// -------------------- Google SSO -------------------- //
router.post('/google', async (req, res) => {
  const { token } = req.body;

  try {
    const ticket = await client.verifyIdToken({
      idToken: token,
      audience: process.env.GOOGLE_CLIENT_ID
    });

    const payload = ticket.getPayload();
    const email = payload.email;
    const name = payload.name;

    // Check if user exists
    let user = await pool.query('SELECT * FROM users WHERE email=$1', [email]);

    if (user.rows.length === 0) {
      // Create user if doesn't exist
      const result = await pool.query(
        'INSERT INTO users (id, name, email, created_at) VALUES ($1, $2, $3, NOW()) RETURNING *',
        [uuidv4(), name, email]
      );
      user = result;
    }

    res.json({ success: true, user: user.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(401).json({ success: false, error: 'Invalid Google token' });
  }
});

// -------------------- Jira OAuth (Optional) -------------------- //
router.get('/jira', (req, res) => {
  const url = `https://auth.atlassian.com/authorize?audience=api.atlassian.com&client_id=${process.env.JIRA_CLIENT_ID}&scope=read:jira-user read:jira-work write:jira-work&redirect_uri=${process.env.JIRA_REDIRECT_URI}&response_type=code&prompt=consent`;
  res.redirect(url);
});

router.get('/jira/callback', async (req, res) => {
  const { code } = req.query;
  try {
    const tokenRes = await axios.post(
      'https://auth.atlassian.com/oauth/token',
      {
        grant_type: 'authorization_code',
        client_id: process.env.JIRA_CLIENT_ID,
        client_secret: process.env.JIRA_CLIENT_SECRET,
        code,
        redirect_uri: process.env.JIRA_REDIRECT_URI,
      },
      { headers: { 'Content-Type': 'application/json' } }
    );

    const accessToken = tokenRes.data.access_token;

    // Fetch Jira account info
    const userRes = await axios.get('https://api.atlassian.com/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    const { account_id, email } = userRes.data;

    // Update user with Jira account_id
    await pool.query(
      `UPDATE users SET jira_id=$1 WHERE email=$2`,
      [account_id, email]
    );

    res.json({ success: true, jira_account_id: account_id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
