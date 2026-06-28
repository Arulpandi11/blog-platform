/* ==========================================
   AETHER BLOG PLATFORM - CLIENT ENGINE (JS)
   ========================================== */

const API_BASE = '/api';

// Application State
const state = {
  token: localStorage.getItem('token') || null,
  user: null,
  posts: [],
  currentPost: null
};

// DOM Elements
const elements = {
  // Navigation & User Info
  btnLogo: document.getElementById('btn-logo'),
  btnFeed: document.getElementById('btn-feed'),
  btnCreatePostNav: document.getElementById('btn-create-post-nav'),
  guestNav: document.getElementById('guest-nav'),
  userNav: document.getElementById('user-nav'),
  navUsername: document.getElementById('nav-username'),
  btnLoginTrigger: document.getElementById('btn-login-trigger'),
  btnRegisterTrigger: document.getElementById('btn-register-trigger'),
  btnLogout: document.getElementById('btn-logout'),
  
  // Views
  viewFeed: document.getElementById('view-feed'),
  viewPostDetail: document.getElementById('view-post-detail'),
  
  // Feed View Elements
  btnCreatePostFeed: document.getElementById('btn-create-post-feed'),
  postsGrid: document.getElementById('posts-grid'),
  
  // Post Detail Elements
  btnBackToFeed: document.getElementById('btn-back-to-feed'),
  postOwnerControls: document.getElementById('post-owner-controls'),
  btnEditPost: document.getElementById('btn-edit-post'),
  btnDeletePost: document.getElementById('btn-delete-post'),
  postDetailTitle: document.getElementById('post-detail-title'),
  postDetailAuthor: document.getElementById('post-detail-author'),
  postDetailDate: document.getElementById('post-detail-date'),
  postDetailContent: document.getElementById('post-detail-content'),
  commentsCount: document.getElementById('comments-count'),
  commentsList: document.getElementById('comments-list'),
  commentFormContainer: document.getElementById('comment-form-container'),
  commentForm: document.getElementById('comment-form'),
  commentInput: document.getElementById('comment-input'),
  commentLoginPrompt: document.getElementById('comment-login-prompt'),
  linkLoginPrompt: document.getElementById('link-login-prompt'),
  linkRegisterPrompt: document.getElementById('link-register-prompt'),
  
  // Modals
  authModal: document.getElementById('auth-modal'),
  btnCloseAuthModal: document.getElementById('btn-close-auth-modal'),
  tabLogin: document.getElementById('tab-login'),
  tabRegister: document.getElementById('tab-register'),
  formLogin: document.getElementById('form-login'),
  formRegister: document.getElementById('form-register'),
  
  postModal: document.getElementById('post-modal'),
  btnClosePostModal: document.getElementById('btn-close-post-modal'),
  formPost: document.getElementById('form-post'),
  postModalTitle: document.getElementById('post-modal-title'),
  editPostId: document.getElementById('edit-post-id'),
  postTitleInput: document.getElementById('post-title'),
  postContentInput: document.getElementById('post-content'),
  btnCancelPost: document.getElementById('btn-cancel-post'),
  btnSubmitPost: document.getElementById('btn-submit-post'),
  
  // Notifications
  alertContainer: document.getElementById('alert-container')
};

// ==========================================
// 1. INITIALIZATION & STATE MANAGEMENT
// ==========================================

async function init() {
  setupEventListeners();
  
  if (state.token) {
    try {
      await fetchCurrentUser();
    } catch (err) {
      console.warn('Stored token is invalid, clearing session.');
      logout();
    }
  } else {
    updateAuthUI();
  }
  
  await fetchPosts();
  showView('feed');
}

// Fetch details for currently logged in user
async function fetchCurrentUser() {
  try {
    const res = await apiRequest('/auth/me', 'GET', null, true);
    state.user = res.user;
    updateAuthUI();
  } catch (err) {
    throw err;
  }
}

// Log out user
function logout() {
  state.token = null;
  state.user = null;
  localStorage.removeItem('token');
  updateAuthUI();
  showAlert('Logged out successfully.', 'info');
  // If viewing a restricted page or post details, refresh details to hide compose comment
  if (!elements.viewFeed.classList.contains('hidden')) {
    fetchPosts();
  } else if (state.currentPost) {
    fetchPostDetails(state.currentPost.id);
  }
}

// Update authentication UI elements
function updateAuthUI() {
  const isLoggedIn = !!state.user;
  
  if (isLoggedIn) {
    elements.guestNav.classList.add('hidden');
    elements.userNav.classList.remove('hidden');
    elements.navUsername.textContent = state.user.username;
    
    // Show auth-only actions
    document.querySelectorAll('.auth-only').forEach(el => el.classList.remove('hidden'));
    elements.commentFormContainer.classList.remove('hidden');
    elements.commentLoginPrompt.classList.add('hidden');
  } else {
    elements.guestNav.classList.remove('hidden');
    elements.userNav.classList.add('hidden');
    elements.navUsername.textContent = 'Guest';
    
    // Hide auth-only actions
    document.querySelectorAll('.auth-only').forEach(el => el.classList.add('hidden'));
    elements.commentFormContainer.classList.add('hidden');
    elements.commentLoginPrompt.classList.remove('hidden');
  }
}

// ==========================================
// 2. VIEW NAVIGATION & RENDER ENGINE
// ==========================================

function showView(viewName) {
  // Hide all views
  elements.viewFeed.classList.add('hidden');
  elements.viewPostDetail.classList.add('hidden');
  
  // Reset active navigation buttons
  elements.btnFeed.classList.remove('active');
  
  if (viewName === 'feed') {
    elements.viewFeed.classList.remove('hidden');
    elements.btnFeed.classList.add('active');
  } else if (viewName === 'post-detail') {
    elements.viewPostDetail.classList.remove('hidden');
  }
}

// Render the grid list of blog posts
function renderPosts(posts) {
  elements.postsGrid.innerHTML = '';
  
  if (posts.length === 0) {
    elements.postsGrid.innerHTML = `
      <div class="empty-state">
        <h3>No posts published yet.</h3>
        <p>Be the first one to share a story!</p>
      </div>
    `;
    return;
  }
  
  posts.forEach(post => {
    const card = document.createElement('div');
    card.className = 'post-card glass-card';
    card.addEventListener('click', () => fetchPostDetails(post.id));
    
    const formattedDate = formatDate(post.created_at);
    // Excerpt: first 150 chars
    const excerpt = post.content.length > 150 
      ? post.content.substring(0, 150) + '...' 
      : post.content;
      
    card.innerHTML = `
      <div class="post-card-body">
        <div class="post-card-meta">
          <span class="post-card-author">${escapeHTML(post.author_username)}</span>
          <span>•</span>
          <span>${formattedDate}</span>
        </div>
        <h3 class="post-card-title">${escapeHTML(post.title)}</h3>
        <p class="post-card-excerpt">${escapeHTML(excerpt)}</p>
        <div class="post-card-footer">
          <span class="post-comments-indicator">
            💬 View Details
          </span>
          <span class="read-more-link">Read More →</span>
        </div>
      </div>
    `;
    
    elements.postsGrid.appendChild(card);
  });
}

// Render the details of a single post (and comments)
function renderPostDetail(post) {
  state.currentPost = post;
  
  elements.postDetailTitle.textContent = post.title;
  elements.postDetailAuthor.textContent = post.author_username;
  elements.postDetailDate.textContent = formatDate(post.created_at);
  elements.postDetailContent.textContent = post.content; // textContent preserves line breaks
  
  // Show Edit/Delete only if current user is the post author
  const isAuthor = state.user && state.user.id === post.author_id;
  if (isAuthor) {
    elements.postOwnerControls.classList.remove('hidden');
  } else {
    elements.postOwnerControls.classList.add('hidden');
  }
  
  // Render Comments
  elements.commentsCount.textContent = post.comments ? post.comments.length : 0;
  renderComments(post.comments || []);
  
  showView('post-detail');
}

// Render comment list
function renderComments(comments) {
  elements.commentsList.innerHTML = '';
  
  if (comments.length === 0) {
    elements.commentsList.innerHTML = `
      <p class="empty-state" style="padding: 1.5rem 0;">No comments yet. Start the conversation!</p>
    `;
    return;
  }
  
  comments.forEach(comment => {
    const card = document.createElement('div');
    card.className = 'comment-card glass-card';
    
    // Check if current user is comment author OR post owner
    const isCommentAuthor = state.user && state.user.id === comment.author_id;
    const isPostOwner = state.user && state.user.id === state.currentPost.author_id;
    const showDelete = isCommentAuthor || isPostOwner;
    
    card.innerHTML = `
      <div class="comment-card-header">
        <div class="comment-author-info">
          <span class="comment-author">${escapeHTML(comment.author_username)}</span>
          <span class="comment-date">${formatDate(comment.created_at)}</span>
        </div>
        ${showDelete ? `<button class="btn btn-danger btn-sm btn-delete-comment" data-id="${comment.id}">Delete</button>` : ''}
      </div>
      <div class="comment-body">${escapeHTML(comment.content)}</div>
    `;
    
    // Add event listener to delete button if it exists
    const deleteBtn = card.querySelector('.btn-delete-comment');
    if (deleteBtn) {
      deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        handleDeleteComment(comment.id);
      });
    }
    
    elements.commentsList.appendChild(card);
  });
}

// ==========================================
// 3. API SERVICE ACTIONS
// ==========================================

async function fetchPosts() {
  try {
    const posts = await apiRequest('/posts', 'GET');
    state.posts = posts;
    renderPosts(posts);
  } catch (err) {
    showAlert('Failed to load blog posts. Please check your connection.', 'danger');
  }
}

async function fetchPostDetails(postId) {
  try {
    const post = await apiRequest(`/posts/${postId}`, 'GET');
    renderPostDetail(post);
  } catch (err) {
    showAlert('Failed to load post details.', 'danger');
    showView('feed');
  }
}

async function handleRegister(username, password) {
  try {
    const res = await apiRequest('/auth/register', 'POST', { username, password });
    state.token = res.token;
    state.user = res.user;
    localStorage.setItem('token', res.token);
    
    closeModal(elements.authModal);
    updateAuthUI();
    showAlert(`Welcome to Aether, @${res.user.username}!`, 'success');
    
    // If viewing post, reload so comments form updates
    if (state.currentPost && !elements.viewPostDetail.classList.contains('hidden')) {
      fetchPostDetails(state.currentPost.id);
    } else {
      fetchPosts();
    }
  } catch (err) {
    showAlert(err.error || 'Registration failed.', 'danger');
  }
}

async function handleLogin(username, password) {
  try {
    const res = await apiRequest('/auth/login', 'POST', { username, password });
    state.token = res.token;
    state.user = res.user;
    localStorage.setItem('token', res.token);
    
    closeModal(elements.authModal);
    updateAuthUI();
    showAlert(`Welcome back, @${res.user.username}!`, 'success');
    
    // If viewing post, reload so comments form updates
    if (state.currentPost && !elements.viewPostDetail.classList.contains('hidden')) {
      fetchPostDetails(state.currentPost.id);
    } else {
      fetchPosts();
    }
  } catch (err) {
    showAlert(err.error || 'Invalid credentials.', 'danger');
  }
}

async function handleSavePost(postId, title, content) {
  const isEdit = !!postId;
  const endpoint = isEdit ? `/posts/${postId}` : '/posts';
  const method = isEdit ? 'PUT' : 'POST';
  
  try {
    const res = await apiRequest(endpoint, method, { title, content }, true);
    closeModal(elements.postModal);
    showAlert(isEdit ? 'Post updated successfully.' : 'Post published successfully!', 'success');
    
    if (isEdit) {
      fetchPostDetails(postId);
    } else {
      fetchPosts();
      showView('feed');
    }
  } catch (err) {
    showAlert(err.error || 'Failed to save post.', 'danger');
  }
}

async function handleDeletePost() {
  if (!state.currentPost) return;
  if (!confirm('Are you absolutely sure you want to delete this blog post? All comments will be permanently removed.')) return;
  
  try {
    await apiRequest(`/posts/${state.currentPost.id}`, 'DELETE', null, true);
    showAlert('Post deleted successfully.', 'success');
    state.currentPost = null;
    fetchPosts();
    showView('feed');
  } catch (err) {
    showAlert(err.error || 'Failed to delete post.', 'danger');
  }
}

async function handleAddComment(content) {
  if (!state.currentPost) return;
  
  try {
    await apiRequest(`/comments/${state.currentPost.id}`, 'POST', { content }, true);
    elements.commentInput.value = '';
    showAlert('Comment posted.', 'success');
    fetchPostDetails(state.currentPost.id); // Reload comment list
  } catch (err) {
    showAlert(err.error || 'Failed to post comment.', 'danger');
  }
}

async function handleDeleteComment(commentId) {
  if (!confirm('Delete this comment?')) return;
  
  try {
    await apiRequest(`/comments/${commentId}`, 'DELETE', null, true);
    showAlert('Comment deleted.', 'success');
    fetchPostDetails(state.currentPost.id); // Reload comment list
  } catch (err) {
    showAlert(err.error || 'Failed to delete comment.', 'danger');
  }
}

// ==========================================
// 4. INTERACTION LISTENERS & TRIGGERS
// ==========================================

function setupEventListeners() {
  // Navigation Links
  elements.btnFeed.addEventListener('click', (e) => {
    e.preventDefault();
    fetchPosts();
    showView('feed');
  });
  
  elements.btnLogo.addEventListener('click', (e) => {
    e.preventDefault();
    fetchPosts();
    showView('feed');
  });
  
  elements.btnBackToFeed.addEventListener('click', () => {
    fetchPosts();
    showView('feed');
  });

  // Write Post triggers
  elements.btnCreatePostNav.addEventListener('click', () => openPostModal());
  elements.btnCreatePostFeed.addEventListener('click', () => openPostModal());
  
  elements.btnEditPost.addEventListener('click', () => {
    if (state.currentPost) {
      openPostModal(state.currentPost);
    }
  });
  elements.btnDeletePost.addEventListener('click', handleDeletePost);

  // Auth Modals triggers
  elements.btnLoginTrigger.addEventListener('click', () => openAuthModal('login'));
  elements.btnRegisterTrigger.addEventListener('click', () => openAuthModal('register'));
  elements.linkLoginPrompt.addEventListener('click', (e) => {
    e.preventDefault();
    openAuthModal('login');
  });
  elements.linkRegisterPrompt.addEventListener('click', (e) => {
    e.preventDefault();
    openAuthModal('register');
  });
  
  elements.btnLogout.addEventListener('click', logout);

  // Close modals
  elements.btnCloseAuthModal.addEventListener('click', () => closeModal(elements.authModal));
  elements.btnClosePostModal.addEventListener('click', () => closeModal(elements.postModal));
  elements.btnCancelPost.addEventListener('click', () => closeModal(elements.postModal));
  
  // Close modals on clicking overlay background
  elements.authModal.addEventListener('click', (e) => {
    if (e.target === elements.authModal) closeModal(elements.authModal);
  });
  elements.postModal.addEventListener('click', (e) => {
    if (e.target === elements.postModal) closeModal(elements.postModal);
  });

  // Modal Auth Tab switching
  elements.tabLogin.addEventListener('click', () => switchAuthTab('login'));
  elements.tabRegister.addEventListener('click', () => switchAuthTab('register'));

  // Submit forms
  elements.formLogin.addEventListener('submit', (e) => {
    e.preventDefault();
    const u = document.getElementById('login-username').value;
    const p = document.getElementById('login-password').value;
    handleLogin(u, p);
  });

  elements.formRegister.addEventListener('submit', (e) => {
    e.preventDefault();
    const u = document.getElementById('register-username').value;
    const p = document.getElementById('register-password').value;
    handleRegister(u, p);
  });

  elements.formPost.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = elements.editPostId.value;
    const t = elements.postTitleInput.value;
    const c = elements.postContentInput.value;
    handleSavePost(id, t, c);
  });

  elements.commentForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = elements.commentInput.value;
    handleAddComment(val);
  });
}

// Modal open/close helpers
function openAuthModal(mode) {
  elements.formLogin.reset();
  elements.formRegister.reset();
  elements.authModal.classList.remove('hidden');
  switchAuthTab(mode);
}

function switchAuthTab(mode) {
  if (mode === 'login') {
    elements.tabLogin.classList.add('active');
    elements.tabRegister.classList.remove('active');
    elements.formLogin.classList.remove('hidden');
    elements.formRegister.classList.add('hidden');
  } else {
    elements.tabLogin.classList.remove('active');
    elements.tabRegister.classList.add('active');
    elements.formLogin.classList.add('hidden');
    elements.formRegister.classList.remove('hidden');
  }
}

function openPostModal(post = null) {
  elements.formPost.reset();
  elements.postModal.classList.remove('hidden');
  
  if (post) {
    elements.postModalTitle.textContent = 'Edit Blog Post';
    elements.editPostId.value = post.id;
    elements.postTitleInput.value = post.title;
    elements.postContentInput.value = post.content;
    elements.btnSubmitPost.textContent = 'Save Changes';
  } else {
    elements.postModalTitle.textContent = 'Write a New Story';
    elements.editPostId.value = '';
    elements.btnSubmitPost.textContent = 'Publish';
  }
}

function closeModal(modalElement) {
  modalElement.classList.add('hidden');
}

// ==========================================
// 5. AUXILIARY UTILITIES
// ==========================================

// HTTP Request API Wrapper
async function apiRequest(endpoint, method = 'GET', body = null, authenticated = false) {
  const headers = {
    'Content-Type': 'application/json'
  };
  
  if (authenticated && state.token) {
    headers['Authorization'] = `Bearer ${state.token}`;
  }
  
  const options = { method, headers };
  if (body) {
    options.body = JSON.stringify(body);
  }
  
  const res = await fetch(`${API_BASE}${endpoint}`, options);
  
  let json = {};
  try {
    json = await res.json();
  } catch (err) {
    // Ignore parsing errors for empty responses
  }
  
  if (!res.ok) {
    const error = new Error(json.error || 'API Request failed');
    error.status = res.status;
    error.error = json.error;
    throw error;
  }
  
  return json;
}

// Alert Notification Engine
function showAlert(message, type = 'info') {
  const alert = document.createElement('div');
  alert.className = `alert alert-${type}`;
  
  let icon = '✦';
  if (type === 'success') icon = '✓';
  if (type === 'danger') icon = '⚠';
  if (type === 'info') icon = 'ℹ';
  
  alert.innerHTML = `<span>${icon}</span> ${escapeHTML(message)}`;
  elements.alertContainer.appendChild(alert);
  
  // Slide out and remove after 4 seconds
  setTimeout(() => {
    alert.style.animation = 'slideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) reverse forwards';
    setTimeout(() => alert.remove(), 300);
  }, 4000);
}

// Date formatter
function formatDate(dateString) {
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (err) {
    return dateString;
  }
}

// HTML XSS escaping utility
function escapeHTML(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Boot Client
document.addEventListener('DOMContentLoaded', init);
