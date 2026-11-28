const crypto = require('crypto');
const User = require('../Model/User');
const Friend = require('../Model/Friend');
const Post = require('../Model/Post');

const BLOCKED_WORDS = ['spamword', 'scamlink', 'phishing', 'inappropriate_slur', 'malware', 'buyfollowers'];

function computePostQuota(friendCount) {
  if (friendCount <= 0) return 0;
  if (friendCount === 1) return 1;
  if (friendCount >= 2 && friendCount <= 5) return 2;
  if (friendCount >= 6 && friendCount <= 10) return 5;
  return Infinity;
}

async function resolveUser(req) {
  if (req.user) return req.user;
  const email = (req.body.email || req.headers['x-user-email'] || 'student@internarea.com').trim().toLowerCase();
  let user = await User.findOne({ email });
  if (!user) {
    const baseName = req.body.name || email.split('@')[0];
    const username = baseName.toLowerCase().replace(/[^a-z0-9_]/g, '') || `user_${Date.now()}`;
    user = await User.create({
      email,
      name: baseName,
      username,
      photo: req.body.photo || '',
      passwordHash: 'oauth-or-demo'
    });
  }
  return user;
}

async function getAcceptedFriendCount(user) {
  const email = (user.email || '').toLowerCase();
  const friendships = await Friend.find({
    $or: [
      { requester: user._id },
      { recipient: user._id },
      { requesterEmail: email },
      { recipientEmail: email }
    ],
    status: 'accepted'
  });
  return friendships.length;
}

const PostQuotaMiddleware = async (req, res, next) => {
  try {
    const user = await resolveUser(req);
    req.resolvedUser = user;

    const friendCount = await getAcceptedFriendCount(user);
    const dailyLimit = computePostQuota(friendCount);
    req.friendCount = friendCount;
    req.dailyLimit = dailyLimit;

    // 1. Friend-count posting privilege check
    if (dailyLimit === 0) {
      return res.status(403).json({
        error: 'Users with 0 accepted friends cannot create posts. Connect with at least 1 friend to start posting.',
        friendCount,
        dailyLimit: 0
      });
    }

    // 2. Daily quota check
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const todayCount = await Post.countDocuments({
      $or: [{ author: user._id }, { 'authorProfile.email': user.email }],
      createdAt: { $gte: startOfDay }
    });

    if (dailyLimit !== Infinity && todayCount >= dailyLimit) {
      return res.status(429).json({
        error: `Daily post limit of ${dailyLimit} reached (${todayCount}/${dailyLimit} used today with ${friendCount} friends).`,
        friendCount,
        dailyLimit,
        todayCount
      });
    }

    // 3. Anti-spam cooldown check (15 seconds between posts)
    const recentPost = await Post.findOne({
      $or: [{ author: user._id }, { 'authorProfile.email': user.email }]
    }).sort({ createdAt: -1 });

    if (recentPost && Date.now() - new Date(recentPost.createdAt).getTime() < 15000) {
      return res.status(429).json({
        error: 'You are posting too fast. Please wait at least 15 seconds before creating another post.'
      });
    }

    // 4. Content validation (spam / inappropriate content)
    const content = (req.body.content || '').trim();
    const title = (req.body.title || '').trim();
    if (!content) {
      return res.status(400).json({ error: 'Post content cannot be empty.' });
    }
    if (content.length > 3000) {
      return res.status(400).json({ error: 'Post content exceeds 3000 character limit.' });
    }

    const combinedLower = `${title} ${content}`.toLowerCase();
    for (const word of BLOCKED_WORDS) {
      if (combinedLower.includes(word)) {
        return res.status(400).json({ error: 'Post rejected: contains inappropriate or prohibited content.' });
      }
    }
    if (/(.)\1{15,}/.test(content)) {
      return res.status(400).json({ error: 'Post rejected: repetitive spam pattern detected.' });
    }

    // 5. Duplicate post detection
    const duplicate = await Post.findOne({
      $or: [{ author: user._id }, { 'authorProfile.email': user.email }],
      content
    });
    if (duplicate) {
      return res.status(409).json({ error: 'Duplicate post detected. Please create original content.' });
    }

    // 6. Repeated media upload prevention
    const mediaType = req.body.mediaType || 'text';
    const mediaUrl = (req.body.mediaUrl || '').trim();
    if (mediaType !== 'text' && mediaUrl) {
      const mediaHash = crypto.createHash('sha256').update(mediaUrl).digest('hex');
      req.mediaHash = mediaHash;
      const repeatedMedia = await Post.findOne({
        $or: [{ author: user._id }, { 'authorProfile.email': user.email }],
        mediaHash
      });
      if (repeatedMedia) {
        return res.status(409).json({ error: 'Repeated media upload detected. You have already uploaded this exact photo/video.' });
      }
    }

    next();
  } catch (err) {
    console.error('postQuota error:', err);
    res.status(500).json({ error: 'Server error in post validation' });
  }
};

module.exports = PostQuotaMiddleware;
module.exports.computePostQuota = computePostQuota;
module.exports.resolveUser = resolveUser;
module.exports.getAcceptedFriendCount = getAcceptedFriendCount;
module.exports.BLOCKED_WORDS = BLOCKED_WORDS;
