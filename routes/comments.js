const express = require('express');
const router = express.Router();
const db = require('../database/db');
const auth = require('../middleware/auth');

// POST /api/comments/:postId - Add comment to a post (authenticated)
router.post('/:postId', auth, async (req, res) => {
  try {
    const { content } = req.body;
    const postId = req.params.postId;

    if (!content || content.trim().length === 0) {
      return res.status(400).json({ error: 'Comment content cannot be empty.' });
    }

    // Verify post exists
    const post = await db.getPostById(postId);
    if (!post) {
      return res.status(404).json({ error: 'Post not found. Cannot add comment.' });
    }

    const comment = await db.createComment(postId, req.user.id, content.trim());
    res.status(201).json({
      message: 'Comment added successfully.',
      comment
    });
  } catch (err) {
    console.error('Error adding comment:', err);
    res.status(500).json({ error: 'Failed to add comment.' });
  }
});

// DELETE /api/comments/:id - Delete a comment (authenticated: comment author or post owner)
router.delete('/:id', auth, async (req, res) => {
  try {
    const commentId = req.params.id;

    // Fetch comment to verify authorization
    const comment = await db.getCommentById(commentId);
    if (!comment) {
      return res.status(404).json({ error: 'Comment not found.' });
    }

    // Fetch post to check if current user is post author
    const post = await db.getPostById(comment.post_id);
    if (!post) {
      return res.status(404).json({ error: 'Post associated with the comment was not found.' });
    }

    // Auth check: comment author OR post owner
    const isCommentAuthor = comment.author_id === req.user.id;
    const isPostOwner = post.author_id === req.user.id;

    if (!isCommentAuthor && !isPostOwner) {
      return res.status(403).json({ error: 'Permission denied. You are not authorized to delete this comment.' });
    }

    await db.deleteComment(commentId);
    res.json({ message: 'Comment deleted successfully.' });
  } catch (err) {
    console.error('Error deleting comment:', err);
    res.status(500).json({ error: 'Failed to delete comment.' });
  }
});

module.exports = router;
