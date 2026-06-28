const db = require('./database/db');
const bcrypt = require('bcryptjs');

async function runTests() {
  console.log('--- Starting Database Layer Integration Tests ---');
  
  try {
    // 1. Init Database
    await db.init();
    console.log('✓ Database initialized.');

    const timestamp = Date.now();
    const testUsername = `testuser_${timestamp}`;
    const testPassword = 'password123';
    
    // Hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(testPassword, salt);

    // 2. Create User
    console.log(`Creating user: ${testUsername}...`);
    const user = await db.createUser(testUsername, passwordHash);
    if (!user || !user.id || user.username !== testUsername) {
      throw new Error('User creation failed or returned incorrect object.');
    }
    console.log('✓ User created successfully. ID:', user.id);

    // 3. Find User by Username
    const foundUser = await db.getUserByUsername(testUsername);
    if (!foundUser || foundUser.id !== user.id) {
      throw new Error('Find user by username failed.');
    }
    console.log('✓ Find user by username verified.');

    // 4. Verify password hashing works
    const isPasswordCorrect = await bcrypt.compare(testPassword, foundUser.password_hash);
    if (!isPasswordCorrect) {
      throw new Error('Password hash verification failed.');
    }
    console.log('✓ Password verification verified.');

    // 5. Create Post
    console.log('Creating post...');
    const postTitle = 'Hello Integration Testing!';
    const postContent = 'This is a test post content for verification.';
    const post = await db.createPost(postTitle, postContent, user.id);
    if (!post || !post.id || post.title !== postTitle || post.author_username !== testUsername) {
      throw new Error('Post creation failed.');
    }
    console.log('✓ Post created successfully. ID:', post.id);

    // 6. Get All Posts
    const posts = await db.getPosts();
    const foundPost = posts.find(p => p.id === post.id);
    if (!foundPost || foundPost.title !== postTitle) {
      throw new Error('Get all posts did not return the test post.');
    }
    console.log('✓ Get posts list verified.');

    // 7. Get Post by ID
    const singlePost = await db.getPostById(post.id);
    if (!singlePost || singlePost.id !== post.id || singlePost.content !== postContent) {
      throw new Error('Get post by ID failed.');
    }
    console.log('✓ Get post by ID verified.');

    // 8. Create Comment
    console.log('Adding comment to post...');
    const commentContent = 'This is an automated comment!';
    const comment = await db.createComment(post.id, user.id, commentContent);
    if (!comment || !comment.id || comment.content !== commentContent || comment.author_username !== testUsername) {
      throw new Error('Comment creation failed.');
    }
    console.log('✓ Comment added successfully. ID:', comment.id);

    // 9. Get Comments by Post ID
    const comments = await db.getCommentsByPostId(post.id);
    const foundComment = comments.find(c => c.id === comment.id);
    if (!foundComment || foundComment.content !== commentContent) {
      throw new Error('Get comments by post ID failed.');
    }
    console.log('✓ Get comments by post ID verified.');

    // 10. Get Comment by ID
    const commentDetail = await db.getCommentById(comment.id);
    if (!commentDetail || commentDetail.id !== comment.id) {
      throw new Error('Get comment by ID failed.');
    }
    console.log('✓ Get comment by ID verified.');

    // 11. Update Post
    console.log('Updating post...');
    const updatedTitle = 'Hello Testing (Updated)';
    const updatedContent = 'Updated content here.';
    const updatedPost = await db.updatePost(post.id, updatedTitle, updatedContent);
    if (!updatedPost || updatedPost.title !== updatedTitle || updatedPost.content !== updatedContent) {
      throw new Error('Update post failed.');
    }
    console.log('✓ Update post verified.');

    // 12. Delete Comment
    console.log('Deleting comment...');
    const isCommentDeleted = await db.deleteComment(comment.id);
    if (!isCommentDeleted) {
      throw new Error('Comment deletion failed.');
    }
    const commentAfterDelete = await db.getCommentById(comment.id);
    if (commentAfterDelete) {
      throw new Error('Comment still exists after deletion.');
    }
    console.log('✓ Delete comment verified.');

    // 13. Delete Post
    console.log('Deleting post...');
    const isPostDeleted = await db.deletePost(post.id);
    if (!isPostDeleted) {
      throw new Error('Post deletion failed.');
    }
    const postAfterDelete = await db.getPostById(post.id);
    if (postAfterDelete) {
      throw new Error('Post still exists after deletion.');
    }
    console.log('✓ Delete post verified.');

    console.log('\n=======================================');
    console.log('🎉 ALL INTEGRATION TESTS PASSED SUCCESSFULLY! 🎉');
    console.log('=======================================');
    process.exit(0);

  } catch (error) {
    console.error('\n❌ TEST FAILED:');
    console.error(error);
    process.exit(1);
  }
}

runTests();
