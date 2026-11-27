// Community posts CRUD routes
const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const postQuota = require('../middleware/postQuota');
const Post = require('../Model/Post');
const authMiddleware = require('../middleware/auth');

// Get all posts (public)
router.get('/', async (req, res) => {
  try {
    const posts = await Post.find()
      .populate('author', 'email')
      .sort({ createdAt: -1 });
    res.json(posts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get a single post by id (public)
router.get('/:id', async (req, res) => {
  try {
    const post = await Post.findById(req.params.id).populate('author', 'email');
    if (!post) return res.status(404).json({ error: 'Post not found' });
    res.json(post);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create a new post (authenticated)
router.post(
  '/',
  authMiddleware, postQuota,
  [body('title').isString().notEmpty(), body('content').isString().notEmpty()],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { title, content } = req.body;
    try {
      const post = new Post({ title, content, author: req.user._id });
      await post.save();
      res.status(201).json(post);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

// Update a post (authenticated, ownership required)
router.put(
  '/:id',
  authMiddleware, postQuota,
  [body('title').optional().isString(), body('content').optional().isString()],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    try {
      const post = await Post.findById(req.params.id);
      if (!post) return res.status(404).json({ error: 'Post not found' });
      if (post.author.toString() !== req.user._id.toString())
        return res.status(403).json({ error: 'Not authorized' });
      const { title, content } = req.body;
      if (title !== undefined) post.title = title;
      if (content !== undefined) post.content = content;
      await post.save();
      res.json(post);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

// Delete a post (authenticated, ownership required)
router.delete('/:id', authMiddleware, postQuota, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found' });
    if (post.author.toString() !== req.user._id.toString())
      return res.status(403).json({ error: 'Not authorized' });
    await post.remove();
    res.json({ message: 'Post deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
