const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./database/db');

const authRouter = require('./routes/auth');
const postsRouter = require('./routes/posts');
const commentsRouter = require('./routes/comments');

const app = express();
const PORT = process.env.PORT || 3000;

// Enable CORS
app.use(cors());

// Body parsers
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static assets from the 'public' directory
app.use(express.static(path.join(__dirname, 'public')));

// Register API Routes
app.use('/api/auth', authRouter);
app.use('/api/posts', postsRouter);
app.use('/api/comments', commentsRouter);

// Fallback: serve index.html for SPA routes (if any client-side routing is used, though we'll keep it simple)
app.get('*', (req, res, next) => {
  // If it's an API route that didn't match, return 404
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API route not found' });
  }
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ error: 'Internal server error occurred.' });
});

// Initialize database and start server
async function startServer() {
  try {
    await db.init();
    
    const server = app.listen(PORT, () => {
      console.log(`===============================================`);
      console.log(` Blog Platform Server running on port ${PORT}`);
      console.log(` Mode: ${db.isJsonFallback() ? 'JSON Local DB' : 'SQLite DB'}`);
      console.log(` URL: http://localhost:${PORT}`);
      console.log(`===============================================`);
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`❌ Error: Port ${PORT} is already in use. Please stop any running instances or set a different PORT env variable.`);
      } else {
        console.error('❌ Server startup error:', err);
      }
      process.exit(1);
    });
  } catch (err) {
    console.error('Critical database initialization failure:', err);
    process.exit(1);
  }
}

startServer();
