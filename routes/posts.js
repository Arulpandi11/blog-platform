const express = require('express');
const router = express.Router();
const db = require('../database/db');
const auth = require('../middleware/auth');

// GET /api/posts - Get all posts (public)
router.get('/', async (req, res) => {
  try {
    const posts = await db.getPosts();
    res.json(posts);
  } catch (err) {
    console.error('Error fetching posts:', err);
    res.status(500).json({ error: 'Failed to fetch posts.' });
  }
});

// GET /api/posts/:id - Get a single post and its comments (public)
router.get('/:id', async (req, res) => {
  try {
    const post = await db.getPostById(req.params.id);
    if (!post) {
      return res.status(404).json({ error: 'Post not found.' });
    }

    const comments = await db.getCommentsByPostId(req.params.id);
    res.json({
      ...post,
      comments
    });
  } catch (err) {
    console.error('Error fetching post details:', err);
    res.status(500).json({ error: 'Failed to fetch post details.' });
  }
});

// POST /api/posts - Create a new post (authenticated)
router.post('/', auth, async (req, res) => {
  try {
    const { title, content } = req.body;
    
    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required.' });
    }

    if (title.trim().length === 0 || content.trim().length === 0) {
      return res.status(400).json({ error: 'Title and content cannot be empty.' });
    }

    const newPost = await db.createPost(title.trim(), content.trim(), req.user.id);
    res.status(201).json({
      message: 'Post created successfully.',
      post: newPost
    });
  } catch (err) {
    console.error('Error creating post:', err);
    res.status(500).json({ error: 'Failed to create post.' });
  }
});

// PUT /api/posts/:id - Update a post (authenticated, author only)
router.put('/:id', auth, async (req, res) => {
  try {
    const { title, content } = req.body;
    
    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required.' });
    }

    if (title.trim().length === 0 || content.trim().length === 0) {
      return res.status(400).json({ error: 'Title and content cannot be empty.' });
    }

    // Check if post exists and verify author
    const post = await db.getPostById(req.params.id);
    if (!post) {
      return res.status(404).json({ error: 'Post not found.' });
    }

    if (post.author_id !== req.user.id) {
      return res.status(403).json({ error: 'Permission denied. You do not own this post.' });
    }

    const updatedPost = await db.updatePost(req.params.id, title.trim(), content.trim());
    res.json({
      message: 'Post updated successfully.',
      post: updatedPost
    });
  } catch (err) {
    console.error('Error updating post:', err);
    res.status(500).json({ error: 'Failed to update post.' });
  }
});

// DELETE /api/posts/:id - Delete a post (authenticated, author only)
router.delete('/:id', auth, async (req, res) => {
  try {
    // Check if post exists and verify author
    const post = await db.getPostById(req.params.id);
    if (!post) {
      return res.status(404).json({ error: 'Post not found.' });
    }

    if (post.author_id !== req.user.id) {
      return res.status(403).json({ error: 'Permission denied. You do not own this post.' });
    }

    await db.deletePost(req.params.id);
    res.json({ message: 'Post deleted successfully.' });
  } catch (err) {
    console.error('Error deleting post:', err);
    res.status(500).json({ error: 'Failed to delete post.' });
  }
});

module.exports = router;
