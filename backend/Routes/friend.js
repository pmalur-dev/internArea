const express = require('express');
const router = express.Router();
const Friend = require('../Model/Friend');
const User = require('../Model/User');
const Notification = require('../Model/Notification');

const SAMPLE_PEERS = [
  { email: 'ananya.sharma@internarea.com', name: 'Ananya Sharma', username: 'ananya', photo: '' },
  { email: 'rohan.verma@internarea.com', name: 'Rohan Verma', username: 'rohan_dev', photo: '' },
  { email: 'sneha.patel@internarea.com', name: 'Sneha Patel', username: 'sneha_ui', photo: '' }
];

async function ensureSampleCommunity(currentEmail) {
  for (const peer of SAMPLE_PEERS) {
    await User.findOneAndUpdate(
      { email: peer.email },
      {
        $setOnInsert: {
          email: peer.email,
          name: peer.name,
          username: peer.username,
          photo: peer.photo,
          passwordHash: 'community-sample'
        }
      },
      { upsert: true }
    );
  }

  // Ensure current user exists
  const cleanEmail = (currentEmail || 'student@internarea.com').trim().toLowerCase();
  const currentUser = await User.findOneAndUpdate(
    { email: cleanEmail },
    {
      $setOnInsert: {
        email: cleanEmail,
        name: cleanEmail.split('@')[0],
        username: cleanEmail.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, ''),
        passwordHash: 'oauth-or-demo'
      }
    },
    { new: true, upsert: true }
  );

  // Give current user one incoming pending request from Ananya if they have no relationships yet,
  // so they can accept immediately to test 0 -> 1 friend privilege!
  const anyRel = await Friend.countDocuments({
    $or: [{ requesterEmail: cleanEmail }, { recipientEmail: cleanEmail }]
  });
  if (anyRel === 0 && cleanEmail !== 'ananya.sharma@internarea.com') {
    const ananya = await User.findOne({ email: 'ananya.sharma@internarea.com' });
    if (ananya) {
      await Friend.create({
        requester: ananya._id,
        recipient: currentUser._id,
        requesterEmail: ananya.email,
        recipientEmail: cleanEmail,
        status: 'pending'
      });
    }
  }

  return currentUser;
}

// Discover community members
router.get('/users', async (req, res) => {
  try {
    const email = (req.query.email || req.user?.email || 'student@internarea.com').trim().toLowerCase();
    const currentUser = await ensureSampleCommunity(email);

    const allUsers = await User.find({ email: { $ne: email } }).select('email name username photo followers following');
    const relations = await Friend.find({
      $or: [{ requesterEmail: email }, { recipientEmail: email }, { requester: currentUser._id }, { recipient: currentUser._id }]
    });

    const followingSet = new Set(currentUser.following || []);

    const enriched = allUsers.map(u => {
      const rel = relations.find(
        r =>
          r.requesterEmail === u.email ||
          r.recipientEmail === u.email ||
          (r.requester && r.requester.toString() === u._id.toString()) ||
          (r.recipient && r.recipient.toString() === u._id.toString())
      );

      let friendStatus = 'none';
      let requestId = null;
      if (rel) {
        requestId = rel._id;
        if (rel.status === 'accepted') friendStatus = 'accepted';
        else if (rel.status === 'pending') {
          friendStatus = rel.requesterEmail === email ? 'pending_sent' : 'pending_received';
        }
      }

      return {
        _id: u._id,
        email: u.email,
        name: u.name || u.email.split('@')[0],
        username: u.username || u.email.split('@')[0],
        photo: u.photo || '',
        friendStatus,
        requestId,
        isFollowing: followingSet.has(u.email)
      };
    });

    res.json(enriched);
  } catch (err) {
    console.error('friend /users error:', err);
    res.status(500).json({ error: 'Failed to load community users' });
  }
});

// Send a friend request
router.post('/request', async (req, res) => {
  try {
    const { recipientEmail, recipientId, email, senderName } = req.body;
    const requesterEmail = (email || req.user?.email || 'student@internarea.com').trim().toLowerCase();
    const requester = await ensureSampleCommunity(requesterEmail);

    let recipient = null;
    if (recipientEmail) {
      recipient = await User.findOne({ email: recipientEmail.trim().toLowerCase() });
    } else if (recipientId) {
      recipient = await User.findById(recipientId);
    }

    if (!recipient) return res.status(404).json({ error: 'User not found' });
    if (recipient.email === requesterEmail) return res.status(400).json({ error: 'Cannot send friend request to yourself' });

    const existing = await Friend.findOne({
      $or: [
        { requesterEmail, recipientEmail: recipient.email },
        { requesterEmail: recipient.email, recipientEmail: requesterEmail }
      ],
      status: { $in: ['pending', 'accepted'] }
    });
    if (existing) {
      return res.status(409).json({ error: existing.status === 'accepted' ? 'Already friends' : 'Friend request already pending' });
    }

    const fr = await Friend.create({
      requester: requester._id,
      recipient: recipient._id,
      requesterEmail,
      recipientEmail: recipient.email,
      status: 'pending'
    });

    await Notification.create({
      recipientEmail: recipient.email,
      senderEmail: requesterEmail,
      senderName: senderName || requester.name || requesterEmail,
      type: 'friend_request',
      message: `${senderName || requester.name || requesterEmail} sent you a friend request.`
    });

    res.status(201).json({ message: 'Friend request sent', request: fr });
  } catch (err) {
    console.error('friend /request error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Accept a friend request
router.post('/accept', async (req, res) => {
  try {
    const { requestId, email } = req.body;
    const currentEmail = (email || req.user?.email || 'student@internarea.com').trim().toLowerCase();
    const friendReq = await Friend.findById(requestId);
    if (!friendReq) return res.status(404).json({ error: 'Friend request not found' });

    friendReq.status = 'accepted';
    await friendReq.save();

    await Notification.create({
      recipientEmail: friendReq.requesterEmail,
      senderEmail: currentEmail,
      senderName: currentEmail.split('@')[0],
      type: 'friend_accept',
      message: `${currentEmail.split('@')[0]} accepted your friend request.`
    });

    res.json({ message: 'Friend request accepted', request: friendReq });
  } catch (err) {
    console.error('friend /accept error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Reject a friend request
router.post('/reject', async (req, res) => {
  try {
    const { requestId } = req.body;
    const friendReq = await Friend.findById(requestId);
    if (!friendReq) return res.status(404).json({ error: 'Friend request not found' });

    friendReq.status = 'rejected';
    await friendReq.save();
    res.json({ message: 'Friend request rejected' });
  } catch (err) {
    console.error('friend /reject error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Follow / Unfollow a user
router.post('/follow', async (req, res) => {
  try {
    const { targetEmail, email } = req.body;
    const currentEmail = (email || req.user?.email || 'student@internarea.com').trim().toLowerCase();
    const cleanTarget = (targetEmail || '').trim().toLowerCase();

    if (!cleanTarget || cleanTarget === currentEmail) {
      return res.status(400).json({ error: 'Invalid target user to follow' });
    }

    const currentUser = await ensureSampleCommunity(currentEmail);
    const targetUser = await User.findOne({ email: cleanTarget });
    if (!targetUser) return res.status(404).json({ error: 'Target user not found' });

    const isAlreadyFollowing = (currentUser.following || []).includes(cleanTarget);
    if (isAlreadyFollowing) {
      currentUser.following = currentUser.following.filter(e => e !== cleanTarget);
      targetUser.followers = (targetUser.followers || []).filter(e => e !== currentEmail);
    } else {
      currentUser.following = [...(currentUser.following || []), cleanTarget];
      targetUser.followers = [...(targetUser.followers || []), currentEmail];

      await Notification.create({
        recipientEmail: cleanTarget,
        senderEmail: currentEmail,
        senderName: currentUser.name || currentEmail,
        type: 'follow',
        message: `${currentUser.name || currentEmail} started following you.`
      });
    }

    await currentUser.save();
    await targetUser.save();

    res.json({ following: !isAlreadyFollowing, followingList: currentUser.following });
  } catch (err) {
    console.error('friend /follow error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// List friends & pending requests
router.get('/list', async (req, res) => {
  try {
    const email = (req.query.email || req.user?.email || 'student@internarea.com').trim().toLowerCase();
    const currentUser = await ensureSampleCommunity(email);

    const accepted = await Friend.find({
      $or: [{ requesterEmail: email }, { recipientEmail: email }, { requester: currentUser._id }, { recipient: currentUser._id }],
      status: 'accepted'
    }).populate('requester recipient', 'email name username photo');

    const pendingIncoming = await Friend.find({
      $or: [{ recipientEmail: email }, { recipient: currentUser._id }],
      status: 'pending'
    }).populate('requester', 'email name username photo');

    const pendingOutgoing = await Friend.find({
      $or: [{ requesterEmail: email }, { requester: currentUser._id }],
      status: 'pending'
    }).populate('recipient', 'email name username photo');

    res.json({
      friends: accepted,
      pendingIncoming,
      pendingOutgoing,
      following: currentUser.following || []
    });
  } catch (err) {
    console.error('friend /list error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
