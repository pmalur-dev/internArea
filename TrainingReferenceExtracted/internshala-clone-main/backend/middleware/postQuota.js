const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const PostQuotaMiddleware = async (req, res, next) => {
  try {
    const user = req.user;
    // Count accepted friends
    const Friend = require('../Model/Friend');
    const accepted = await Friend.countDocuments({
      $or: [{ requester: user._id }, { recipient: user._id }],
      status: 'accepted'
    });
    // Determine daily limit
    let dailyLimit;
    if (accepted === 0) dailyLimit = 0;
    else if (accepted === 1) dailyLimit = 1;
    else if (accepted >= 2 && accepted <= 5) dailyLimit = 2;
    else if (accepted >= 6 && accepted <= 10) dailyLimit = 5;
    else dailyLimit = Infinity;

    if (dailyLimit === 0) {
      return res.status(403).json({ error: 'You need at least one accepted friend to create posts' });
    }

    // Count posts made today by user
    const Post = require('../Model/Post');
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const todayCount = await Post.countDocuments({
      author: user._id,
      createdAt: { $gte: startOfDay }
    });
    if (todayCount >= dailyLimit) {
      return res.status(429).json({ error: `Daily post limit of ${dailyLimit} reached` });
    }

    // Duplicate detection (same title and content by same user)
    const { title, content } = req.body;
    if (title && content) {
      const existing = await Post.findOne({ author: user._id, title, content });
      if (existing) {
        return res.status(409).json({ error: 'Duplicate post detected' });
      }
    }
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error in post quota middleware' });
  }
};

module.exports = PostQuotaMiddleware;