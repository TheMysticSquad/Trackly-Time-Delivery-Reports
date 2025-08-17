const express = require('express');
const axios = require('axios');
const router = express.Router();

// Fetch Jira projects for logged-in user
router.get('/', async (req, res) => {
  const accessToken = req.headers.authorization?.split(' ')[1];
  if (!accessToken) return res.status(401).json({ error: 'No token provided' });

  try {
    const response = await axios.get('https://api.atlassian.com/ex/jira/{cloudid}/rest/api/3/project/search', {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    res.json(response.data.values);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Fetch issues for a project
router.get('/:projectId/issues', async (req, res) => {
  const accessToken = req.headers.authorization?.split(' ')[1];
  const { projectId } = req.params;
  if (!accessToken) return res.status(401).json({ error: 'No token provided' });

  try {
    const response = await axios.get(`https://api.atlassian.com/ex/jira/{cloudid}/rest/api/3/search?jql=project=${projectId}`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    res.json(response.data.issues);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
