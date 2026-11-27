const express = require('express');
const router = express.Router();
const User = require('../Model/User');
const { body, validationResult } = require('express-validator');

// Simple manual validation (replaces express-validator)
function validatePreference(req) {
  const errors = [];
  if (!req.body.email || typeof req.body.email !== 'string' || !req.body.email.includes('@')) {
    errors.push({ msg: 'Invalid email' });
  }
  const allowed = ['en', 'es', 'fr', 'de', 'hi'];
  if (!req.body.language || !allowed.includes(req.body.language)) {
    errors.push({ msg: 'Invalid language' });
  }
  return errors;
}

// Get current language preference
router.get('/preference/:email', async (req, res) => {
  try {
    const user = await User.findOne({ email: req.params.email });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ language: user.language });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update language preference
router.post(
  '/preference',
  body('email').isEmail(),
  body('language').isIn(['en', 'es', 'fr', 'de', 'hi']),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { email, language } = req.body;
    try {
      const user = await User.findOneAndUpdate({ email }, { language }, { new: true, upsert: true });
      res.json({ message: 'Preference saved', language: user.language });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

module.exports = router;
