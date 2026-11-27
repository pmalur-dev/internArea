const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const Friend = require('../Model/Friend');
const User = require('../Model/User');
const authMiddleware = require('../middleware/auth');

// Send a friend request
router.post(
  '/request',
  authMiddleware,
  [body('recipientId').isMongoId()],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { recipientId } = req.body;
    const requesterId = req.user._id;
    if (requesterId.toString() === recipientId) return res.status(400).json({ error: 'Cannot friend yourself' });
    // Prevent duplicate requests
    const existing = await Friend.findOne({ requester: requesterId, recipient: recipientId });
    if (existing) return res.status(409).json({ error: 'Friend request already exists' });
    const fr = new Friend({ requester: requesterId, recipient: recipientId });
    await fr.save();
    res.status(201).json({ message: 'Friend request sent' });
  }
);

// Accept a friend request
router.post(
  '/accept',
  authMiddleware,
  [body('requestId').isMongoId()],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { requestId } = req.body;
    const friendReq = await Friend.findById(requestId);
    if (!friendReq) return res.status(404).json({ error: 'Request not found' });
    if (friendReq.recipient.toString() !== req.user._id.toString())
      return res.status(403).json({ error: 'Not authorized to accept this request' });
    friendReq.status = 'accepted';
    await friendReq.save();
    res.json({ message: 'Friend request accepted' });
  }
);

// List accepted friends for current user
router.get('/list', authMiddleware, async (req, res) => {
  try {
    const friends = await Friend.find({
      $or: [{ requester: req.user._id }, { recipient: req.user._id }],
      status: 'accepted'
    }).populate('requester recipient', 'email');
    res.json(friends);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
