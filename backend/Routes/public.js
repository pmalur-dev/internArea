const express = require('express');
const router = express.Router();
const Post = require('../Model/Post');
const Friend = require('../Model/Friend');
const User = require('../Model/User');
const Notification = require('../Model/Notification');
const postQuota = require('../middleware/postQuota');
const { computePostQuota, resolveUser, getAcceptedFriendCount, BLOCKED_WORDS } = postQuota;

// Configurable edit & delete time limits (in minutes)
const EDIT_TIME_LIMIT_MINUTES = parseInt(process.env.POST_EDIT_LIMIT_MINUTES || '60', 10);
const DELETE_TIME_LIMIT_MINUTES = parseInt(process.env.POST_DELETE_LIMIT_MINUTES || '1440', 10);

function extractTags(content) {
  const hashtags = Array.from(new Set((content.match(/#([a-zA-Z0-9_]+)/g) || []).map(h => h.slice(1).toLowerCase())));
  const mentions = Array.from(new Set((content.match(/@([a-zA-Z0-9_]+)/g) || []).map(m => m.slice(1).toLowerCase())));
  return { hashtags, mentions };
}

async function getFriendEmails(email, userId) {
  const accepted = await Friend.find({
    $or: [{ requesterEmail: email }, { recipientEmail: email }, { requester: userId }, { recipient: userId }],
    status: 'accepted'
  });
  const set = new Set();
  for (const f of accepted) {
    if (f.requesterEmail && f.requesterEmail !== email) set.add(f.requesterEmail);
    if (f.recipientEmail && f.recipientEmail !== email) set.add(f.recipientEmail);
  }
  return set;
}

// 1ï¸âƒ£ Get user's posting quota & friend count
router.get('/quota', async (req, res) => {
  try {
    const email = (req.query.email || req.user?.email || 'student@internarea.com').trim().toLowerCase();
    req.body = req.body || {};
    req.body.email = email;
    const user = await resolveUser(req);
    const friendCount = await getAcceptedFriendCount(user);
    const dailyLimit = computePostQuota(friendCount);

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const postsToday = await Post.countDocuments({
      $or: [{ author: user._id }, { 'authorProfile.email': email }],
      createdAt: { $gte: startOfDay }
    });

    res.json({
      friendCount,
      dailyLimit: dailyLimit === Infinity ? 'Unlimited' : dailyLimit,
      postsToday,
      remainingToday: dailyLimit === Infinity ? 'Unlimited' : Math.max(0, dailyLimit - postsToday),
      editLimitMinutes: EDIT_TIME_LIMIT_MINUTES,
      deleteLimitMinutes: DELETE_TIME_LIMIT_MINUTES
    });
  } catch (err) {
    console.error('public /quota error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// 2ï¸âƒ£ Get Notifications for a user
router.get('/notifications/list', async (req, res) => {
  try {
    const email = (req.query.email || req.user?.email || 'student@internarea.com').trim().toLowerCase();
    const list = await Notification.find({ recipientEmail: email }).sort({ createdAt: -1 }).limit(30);
    const unreadCount = list.filter(n => !n.read).length;
    res.json({ notifications: list, unreadCount });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load notifications' });
  }
});

// Mark notifications as read
router.put('/notifications/read', async (req, res) => {
  try {
    const email = (req.body.email || req.user?.email || 'student@internarea.com').trim().toLowerCase();
    await Notification.updateMany({ recipientEmail: email, read: false }, { read: true });
    res.json({ message: 'Notifications marked as read' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update notifications' });
  }
});

// 3ï¸âƒ£ Personalized Feed (Friends first -> Trending & Recent public posts)
router.get('/', async (req, res) => {
  try {
    const email = (req.query.email || req.user?.email || 'student@internarea.com').trim().toLowerCase();
    const filter = req.query.filter || 'all'; // all | friends | trending | saved
    const hashtag = (req.query.hashtag || '').trim().toLowerCase().replace(/^#/, '');

    const user = await User.findOne({ email });
    const friendEmails = await getFriendEmails(email, user?._id);

    const posts = await Post.find().sort({ createdAt: -1 }).lean();

    // Privacy filtering
    let visible = posts.filter(p => {
      const authorEmail = (p.authorProfile?.email || '').toLowerCase();
      if (authorEmail === email) return true;
      if (p.privacy === 'private') return false;
      if (p.privacy === 'friends') return friendEmails.has(authorEmail);
      return true;
    });

    if (hashtag) {
      visible = visible.filter(p => (p.hashtags || []).includes(hashtag));
    }

    if (filter === 'friends') {
      visible = visible.filter(p => {
        const authorEmail = (p.authorProfile?.email || '').toLowerCase();
        return friendEmails.has(authorEmail) || authorEmail === email;
      });
    } else if (filter === 'saved') {
      visible = visible.filter(p => (p.saves || []).includes(email));
    } else if (filter === 'trending') {
      visible.sort((a, b) => {
        const scoreA = (a.likesCount || 0) * 2 + (a.commentsCount || 0) * 3 + (a.shares || 0) * 2 + (a.viewCount || 0) * 0.2;
        const scoreB = (b.likesCount || 0) * 2 + (b.commentsCount || 0) * 3 + (b.shares || 0) * 2 + (b.viewCount || 0) * 0.2;
        return scoreB - scoreA;
      });
    } else {
      // Personalized feed: Friends' posts first, followed by trending + recent public posts
      visible.sort((a, b) => {
        const aIsFriend = friendEmails.has((a.authorProfile?.email || '').toLowerCase()) ? 1 : 0;
        const bIsFriend = friendEmails.has((b.authorProfile?.email || '').toLowerCase()) ? 1 : 0;
        if (aIsFriend !== bIsFriend) return bIsFriend - aIsFriend;

        const scoreA = (a.likesCount || 0) * 2 + (a.commentsCount || 0) * 3 + (a.shares || 0) * 2;
        const scoreB = (b.likesCount || 0) * 2 + (b.commentsCount || 0) * 3 + (b.shares || 0) * 2;
        const timeA = new Date(a.createdAt).getTime();
        const timeB = new Date(b.createdAt).getTime();
        if (Math.abs(scoreB - scoreA) >= 4) return scoreB - scoreA;
        return timeB - timeA;
      });
    }

    res.json(visible);
  } catch (err) {
    console.error('public GET / error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get single post & increment viewCount
router.get('/:id', async (req, res) => {
  try {
    const post = await Post.findByIdAndUpdate(
      req.params.id,
      { $inc: { viewCount: 1 } },
      { new: true }
    );
    if (!post) return res.status(404).json({ error: 'Post not found' });
    res.json(post);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Increment view count explicitly
router.post('/:id/view', async (req, res) => {
  try {
    const post = await Post.findByIdAndUpdate(req.params.id, { $inc: { viewCount: 1 } }, { new: true });
    if (!post) return res.status(404).json({ error: 'Post not found' });
    res.json({ viewCount: post.viewCount });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// 4ï¸âƒ£ Create a new post (protected by postQuota middleware)
router.post('/', postQuota, async (req, res) => {
  try {
    const user = req.resolvedUser;
    const { title, content, mediaType, mediaUrl, privacy, name, photo } = req.body;
    const { hashtags, mentions } = extractTags(content);

    const post = await Post.create({
      title: title || '',
      content: content.trim(),
      author: user._id,
      authorProfile: {
        name: name || user.name || user.email.split('@')[0],
        username: user.username || user.email.split('@')[0],
        email: user.email,
        photo: photo || user.photo || ''
      },
      friendCountAtPosting: req.friendCount || 0,
      mediaType: mediaType || 'text',
      mediaUrl: mediaUrl || '',
      mediaHash: req.mediaHash || '',
      privacy: privacy || 'public',
      hashtags,
      mentions
    });

    // Notify @mentioned users
    if (mentions.length > 0) {
      const mentionedUsers = await User.find({ username: { $in: mentions } });
      for (const mu of mentionedUsers) {
        if (mu.email !== user.email) {
          await Notification.create({
            recipientEmail: mu.email,
            senderEmail: user.email,
            senderName: post.authorProfile.name,
            type: 'mention',
            postId: post._id,
            message: `${post.authorProfile.name} mentioned you (@${mu.username}) in a post.`
          });
        }
      }
    }

    res.status(201).json(post);
  } catch (err) {
    console.error('public POST / error:', err);
    res.status(500).json({ error: 'Server error while creating post' });
  }
});

// 5ï¸âƒ£ Edit own post within configurable time limit
router.put('/:id', async (req, res) => {
  try {
    const email = (req.body.email || req.user?.email || 'student@internarea.com').trim().toLowerCase();
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found' });

    const isOwner = (post.authorProfile?.email || '').toLowerCase() === email ||
      (req.user && post.author.toString() === req.user._id.toString());
    if (!isOwner) return res.status(403).json({ error: 'Not authorized to edit this post' });

    const elapsedMinutes = (Date.now() - new Date(post.createdAt).getTime()) / 60000;
    if (elapsedMinutes > EDIT_TIME_LIMIT_MINUTES) {
      return res.status(403).json({
        error: `Edit window expired. Posts can only be edited within ${EDIT_TIME_LIMIT_MINUTES} minutes of publishing.`
      });
    }

    const { title, content, privacy } = req.body;
    if (content !== undefined) {
      const cleanContent = content.trim();
      if (!cleanContent) return res.status(400).json({ error: 'Post content cannot be empty' });
      for (const word of BLOCKED_WORDS) {
        if (cleanContent.toLowerCase().includes(word)) {
          return res.status(400).json({ error: 'Edit rejected: inappropriate content detected.' });
        }
      }
      post.content = cleanContent;
      const { hashtags, mentions } = extractTags(cleanContent);
      post.hashtags = hashtags;
      post.mentions = mentions;
    }
    if (title !== undefined) post.title = title;
    if (privacy !== undefined) post.privacy = privacy;
    post.editedAt = new Date();

    await post.save();
    res.json(post);
  } catch (err) {
    console.error('public PUT /:id error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// 6ï¸âƒ£ Delete own post within configurable time limit
router.delete('/:id', async (req, res) => {
  try {
    const email = (req.query.email || req.body?.email || req.user?.email || 'student@internarea.com').trim().toLowerCase();
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found' });

    const isOwner = (post.authorProfile?.email || '').toLowerCase() === email ||
      (req.user && post.author.toString() === req.user._id.toString());
    if (!isOwner) return res.status(403).json({ error: 'Not authorized to delete this post' });

    const elapsedMinutes = (Date.now() - new Date(post.createdAt).getTime()) / 60000;
    if (elapsedMinutes > DELETE_TIME_LIMIT_MINUTES) {
      return res.status(403).json({
        error: `Delete window expired. Posts can only be deleted within ${DELETE_TIME_LIMIT_MINUTES} minutes of publishing.`
      });
    }

    await Post.findByIdAndDelete(req.params.id);
    res.json({ message: 'Post deleted successfully' });
  } catch (err) {
    console.error('public DELETE /:id error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// 7ï¸âƒ£ Like / Unlike a post
router.post('/:id/like', async (req, res) => {
  try {
    const email = (req.body.email || req.user?.email || 'student@internarea.com').trim().toLowerCase();
    const senderName = req.body.name || email.split('@')[0];
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found' });

    const alreadyLiked = (post.likes || []).includes(email);
    if (alreadyLiked) {
      post.likes = post.likes.filter(e => e !== email);
    } else {
      post.likes = [...(post.likes || []), email];
      if (post.authorProfile?.email && post.authorProfile.email !== email) {
        await Notification.create({
          recipientEmail: post.authorProfile.email,
          senderEmail: email,
          senderName,
          type: 'like',
          postId: post._id,
          message: `${senderName} liked your post.`
        });
      }
    }
    post.likesCount = post.likes.length;
    await post.save();
    res.json({ liked: !alreadyLiked, likesCount: post.likesCount, likes: post.likes });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update like' });
  }
});

// 8ï¸âƒ£ Comment on a post
router.post('/:id/comment', async (req, res) => {
  try {
    const { text, email, name } = req.body;
    if (!text || !text.trim()) return res.status(400).json({ error: 'Comment text is required' });

    const cleanText = text.trim();
    for (const word of BLOCKED_WORDS) {
      if (cleanText.toLowerCase().includes(word)) {
        return res.status(400).json({ error: 'Comment rejected: inappropriate content.' });
      }
    }

    const senderEmail = (email || req.user?.email || 'student@internarea.com').trim().toLowerCase();
    const senderName = name || senderEmail.split('@')[0];

    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found' });

    post.comments.push({ authorEmail: senderEmail, authorName: senderName, text: cleanText });
    post.commentsCount = post.comments.length;
    await post.save();

    if (post.authorProfile?.email && post.authorProfile.email !== senderEmail) {
      await Notification.create({
        recipientEmail: post.authorProfile.email,
        senderEmail,
        senderName,
        type: 'comment',
        postId: post._id,
        message: `${senderName} commented: "${cleanText.slice(0, 60)}"`
      });
    }

    // Mention notifications inside comments
    const { mentions } = extractTags(cleanText);
    if (mentions.length > 0) {
      const mentionedUsers = await User.find({ username: { $in: mentions } });
      for (const mu of mentionedUsers) {
        if (mu.email !== senderEmail) {
          await Notification.create({
            recipientEmail: mu.email,
            senderEmail,
            senderName,
            type: 'mention',
            postId: post._id,
            message: `${senderName} mentioned you in a comment.`
          });
        }
      }
    }

    res.status(201).json({ comments: post.comments, commentsCount: post.commentsCount });
  } catch (err) {
    res.status(500).json({ error: 'Failed to add comment' });
  }
});

// 9ï¸âƒ£ Share a post
router.post('/:id/share', async (req, res) => {
  try {
    const senderEmail = (req.body.email || req.user?.email || 'student@internarea.com').trim().toLowerCase();
    const senderName = req.body.name || senderEmail.split('@')[0];
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found' });

    post.shares = (post.shares || 0) + 1;
    if (!post.sharedBy.includes(senderEmail)) {
      post.sharedBy.push(senderEmail);
    }
    await post.save();

    if (post.authorProfile?.email && post.authorProfile.email !== senderEmail) {
      await Notification.create({
        recipientEmail: post.authorProfile.email,
        senderEmail,
        senderName,
        type: 'share',
        postId: post._id,
        message: `${senderName} shared your post.`
      });
    }

    res.json({ shares: post.shares });
  } catch (err) {
    res.status(500).json({ error: 'Failed to share post' });
  }
});

// 🔟 Save / Unsave a post
router.post('/:id/save', async (req, res) => {
  try {
    const email = (req.body.email || req.user?.email || 'student@internarea.com').trim().toLowerCase();
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found' });

    const alreadySaved = (post.saves || []).includes(email);
    if (alreadySaved) {
      post.saves = post.saves.filter(e => e !== email);
    } else {
      post.saves = [...(post.saves || []), email];
    }
    await post.save();
    res.json({ saved: !alreadySaved, saves: post.saves });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save post' });
  }
});

// 1ï¸âƒ£1ï¸âƒ£ Report inappropriate content
router.post('/:id/report', async (req, res) => {
  try {
    const email = (req.body.email || req.user?.email || 'student@internarea.com').trim().toLowerCase();
    const reason = (req.body.reason || 'Inappropriate or spam content').trim();
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found' });

    const alreadyReported = (post.reports || []).some(r => r.reporterEmail === email);
    if (alreadyReported) {
      return res.status(409).json({ error: 'You have already reported this post.' });
    }

    post.reports.push({ reporterEmail: email, reason });
    await post.save();
    res.json({ message: 'Post reported for moderation review.', reportCount: post.reports.length });
  } catch (err) {
    res.status(500).json({ error: 'Failed to report post' });
  }
});

module.exports = router;
