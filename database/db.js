const fs = require('fs');
const path = require('path');

// Determine path for databases
const DB_DIR = __dirname;
const SQLITE_DB_PATH = path.join(DB_DIR, 'blog.db');
const JSON_DB_PATH = path.join(DB_DIR, 'database.json');

let dbInstance = null;
let useJsonFallback = false;

// Interface definitions (represented by functions below)
const db = {
  init: async () => {
    try {
      console.log('Attempting to initialize SQLite database...');
      const sqlite3 = require('sqlite3').verbose();
      
      return new Promise((resolve, reject) => {
        const sqliteDb = new sqlite3.Database(SQLITE_DB_PATH, (err) => {
          if (err) {
            console.error('Failed to open SQLite database, falling back to JSON:', err.message);
            setupJsonDb();
            resolve();
            return;
          }
          
          // Enable foreign keys
          sqliteDb.run('PRAGMA foreign_keys = ON');

          // Create tables
          sqliteDb.serialize(() => {
            sqliteDb.run(`
              CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
              )
            `);

            sqliteDb.run(`
              CREATE TABLE IF NOT EXISTS posts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                content TEXT NOT NULL,
                author_id INTEGER NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
              )
            `);

            sqliteDb.run(`
              CREATE TABLE IF NOT EXISTS comments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                post_id INTEGER NOT NULL,
                author_id INTEGER NOT NULL,
                content TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
                FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
              )
            `, (err) => {
              if (err) {
                console.error('Error creating SQLite tables:', err.message);
                reject(err);
              } else {
                dbInstance = sqliteDb;
                console.log('SQLite database initialized successfully at:', SQLITE_DB_PATH);
                resolve();
              }
            });
          });
        });
      });
    } catch (err) {
      console.warn('sqlite3 module not available or failed to load. Falling back to JSON database.');
      setupJsonDb();
    }
  },

  // USER CRUD
  createUser: async (username, passwordHash) => {
    if (useJsonFallback) {
      const data = readJsonDb();
      if (data.users.some(u => u.username.toLowerCase() === username.toLowerCase())) {
        const err = new Error('SQLITE_CONSTRAINT: UNIQUE constraint failed: users.username');
        err.code = 'SQLITE_CONSTRAINT';
        throw err;
      }
      const newUser = {
        id: data.nextUserId++,
        username,
        password_hash: passwordHash,
        created_at: new Date().toISOString()
      };
      data.users.push(newUser);
      writeJsonDb(data);
      return { id: newUser.id, username: newUser.username };
    } else {
      return new Promise((resolve, reject) => {
        const stmt = dbInstance.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)');
        stmt.run(username, passwordHash, function(err) {
          if (err) {
            reject(err);
          } else {
            resolve({ id: this.lastID, username });
          }
        });
        stmt.finalize();
      });
    }
  },

  getUserByUsername: async (username) => {
    if (useJsonFallback) {
      const data = readJsonDb();
      const user = data.users.find(u => u.username.toLowerCase() === username.toLowerCase());
      return user || null;
    } else {
      return new Promise((resolve, reject) => {
        dbInstance.get('SELECT * FROM users WHERE username = ?', [username], (err, row) => {
          if (err) reject(err);
          else resolve(row || null);
        });
      });
    }
  },

  getUserById: async (id) => {
    if (useJsonFallback) {
      const data = readJsonDb();
      const user = data.users.find(u => u.id === Number(id));
      if (!user) return null;
      // return without sensitive hash if possible, but routes handle it
      return user;
    } else {
      return new Promise((resolve, reject) => {
        dbInstance.get('SELECT * FROM users WHERE id = ?', [id], (err, row) => {
          if (err) reject(err);
          else resolve(row || null);
        });
      });
    }
  },

  // POSTS CRUD
  createPost: async (title, content, authorId) => {
    if (useJsonFallback) {
      const data = readJsonDb();
      const user = data.users.find(u => u.id === Number(authorId));
      if (!user) throw new Error('User not found');
      
      const newPost = {
        id: data.nextPostId++,
        title,
        content,
        author_id: Number(authorId),
        created_at: new Date().toISOString()
      };
      data.posts.push(newPost);
      writeJsonDb(data);
      return { ...newPost, author_username: user.username };
    } else {
      return new Promise((resolve, reject) => {
        const stmt = dbInstance.prepare('INSERT INTO posts (title, content, author_id) VALUES (?, ?, ?)');
        stmt.run(title, content, authorId, function(err) {
          if (err) {
            reject(err);
          } else {
            const insertedId = this.lastID;
            dbInstance.get(
              'SELECT p.*, u.username as author_username FROM posts p JOIN users u ON p.author_id = u.id WHERE p.id = ?',
              [insertedId],
              (err, row) => {
                if (err) reject(err);
                else resolve(row);
              }
            );
          }
        });
        stmt.finalize();
      });
    }
  },

  getPosts: async () => {
    if (useJsonFallback) {
      const data = readJsonDb();
      return data.posts.map(post => {
        const author = data.users.find(u => u.id === post.author_id);
        return {
          ...post,
          author_username: author ? author.username : 'Unknown'
        };
      }).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    } else {
      return new Promise((resolve, reject) => {
        dbInstance.all(
          `SELECT p.*, u.username as author_username 
           FROM posts p 
           JOIN users u ON p.author_id = u.id 
           ORDER BY p.created_at DESC`,
          [],
          (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
          }
        );
      });
    }
  },

  getPostById: async (id) => {
    if (useJsonFallback) {
      const data = readJsonDb();
      const post = data.posts.find(p => p.id === Number(id));
      if (!post) return null;
      const author = data.users.find(u => u.id === post.author_id);
      return {
        ...post,
        author_username: author ? author.username : 'Unknown'
      };
    } else {
      return new Promise((resolve, reject) => {
        dbInstance.get(
          `SELECT p.*, u.username as author_username 
           FROM posts p 
           JOIN users u ON p.author_id = u.id 
           WHERE p.id = ?`,
          [id],
          (err, row) => {
            if (err) reject(err);
            else resolve(row || null);
          }
        );
      });
    }
  },

  updatePost: async (id, title, content) => {
    if (useJsonFallback) {
      const data = readJsonDb();
      const postIndex = data.posts.findIndex(p => p.id === Number(id));
      if (postIndex === -1) return null;
      data.posts[postIndex].title = title;
      data.posts[postIndex].content = content;
      writeJsonDb(data);
      const author = data.users.find(u => u.id === data.posts[postIndex].author_id);
      return {
        ...data.posts[postIndex],
        author_username: author ? author.username : 'Unknown'
      };
    } else {
      return new Promise((resolve, reject) => {
        const stmt = dbInstance.prepare('UPDATE posts SET title = ?, content = ? WHERE id = ?');
        stmt.run(title, content, id, function(err) {
          if (err) {
            reject(err);
          } else {
            dbInstance.get(
              `SELECT p.*, u.username as author_username 
               FROM posts p 
               JOIN users u ON p.author_id = u.id 
               WHERE p.id = ?`,
              [id],
              (err, row) => {
                if (err) reject(err);
                else resolve(row || null);
              }
            );
          }
        });
        stmt.finalize();
      });
    }
  },

  deletePost: async (id) => {
    if (useJsonFallback) {
      const data = readJsonDb();
      const initialLength = data.posts.length;
      data.posts = data.posts.filter(p => p.id !== Number(id));
      // Delete associated comments
      data.comments = data.comments.filter(c => c.post_id !== Number(id));
      writeJsonDb(data);
      return data.posts.length < initialLength;
    } else {
      return new Promise((resolve, reject) => {
        dbInstance.run('DELETE FROM posts WHERE id = ?', [id], function(err) {
          if (err) reject(err);
          else resolve(this.changes > 0);
        });
      });
    }
  },

  // COMMENTS CRUD
  createComment: async (postId, authorId, content) => {
    if (useJsonFallback) {
      const data = readJsonDb();
      const user = data.users.find(u => u.id === Number(authorId));
      if (!user) throw new Error('User not found');
      const post = data.posts.find(p => p.id === Number(postId));
      if (!post) throw new Error('Post not found');

      const newComment = {
        id: data.nextCommentId++,
        post_id: Number(postId),
        author_id: Number(authorId),
        content,
        created_at: new Date().toISOString()
      };
      data.comments.push(newComment);
      writeJsonDb(data);
      return { ...newComment, author_username: user.username };
    } else {
      return new Promise((resolve, reject) => {
        const stmt = dbInstance.prepare('INSERT INTO comments (post_id, author_id, content) VALUES (?, ?, ?)');
        stmt.run(postId, authorId, content, function(err) {
          if (err) {
            reject(err);
          } else {
            const insertedId = this.lastID;
            dbInstance.get(
              `SELECT c.*, u.username as author_username 
               FROM comments c 
               JOIN users u ON c.author_id = u.id 
               WHERE c.id = ?`,
              [insertedId],
              (err, row) => {
                if (err) reject(err);
                else resolve(row);
              }
            );
          }
        });
        stmt.finalize();
      });
    }
  },

  getCommentsByPostId: async (postId) => {
    if (useJsonFallback) {
      const data = readJsonDb();
      return data.comments
        .filter(c => c.post_id === Number(postId))
        .map(c => {
          const author = data.users.find(u => u.id === c.author_id);
          return {
            ...c,
            author_username: author ? author.username : 'Unknown'
          };
        })
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    } else {
      return new Promise((resolve, reject) => {
        dbInstance.all(
          `SELECT c.*, u.username as author_username 
           FROM comments c 
           JOIN users u ON c.author_id = u.id 
           WHERE c.post_id = ? 
           ORDER BY c.created_at ASC`,
          [postId],
          (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
          }
        );
      });
    }
  },

  getCommentById: async (id) => {
    if (useJsonFallback) {
      const data = readJsonDb();
      const comment = data.comments.find(c => c.id === Number(id));
      if (!comment) return null;
      const author = data.users.find(u => u.id === comment.author_id);
      return {
        ...comment,
        author_username: author ? author.username : 'Unknown'
      };
    } else {
      return new Promise((resolve, reject) => {
        dbInstance.get(
          `SELECT c.*, u.username as author_username 
           FROM comments c 
           JOIN users u ON c.author_id = u.id 
           WHERE c.id = ?`,
          [id],
          (err, row) => {
            if (err) reject(err);
            else resolve(row || null);
          }
        );
      });
    }
  },

  deleteComment: async (id) => {
    if (useJsonFallback) {
      const data = readJsonDb();
      const initialLength = data.comments.length;
      data.comments = data.comments.filter(c => c.id !== Number(id));
      writeJsonDb(data);
      return data.comments.length < initialLength;
    } else {
      return new Promise((resolve, reject) => {
        dbInstance.run('DELETE FROM comments WHERE id = ?', [id], function(err) {
          if (err) reject(err);
          else resolve(this.changes > 0);
        });
      });
    }
  },
  
  // Expose check to see which database is active
  isJsonFallback: () => useJsonFallback
};

// HELPER FUNCTIONS FOR JSON DATABASE
function setupJsonDb() {
  useJsonFallback = true;
  console.log('Using JSON file-based database fallback at:', JSON_DB_PATH);
  
  if (!fs.existsSync(JSON_DB_PATH)) {
    const defaultData = {
      users: [],
      posts: [],
      comments: [],
      nextUserId: 1,
      nextPostId: 1,
      nextCommentId: 1
    };
    writeJsonDb(defaultData);
  }
}

function readJsonDb() {
  try {
    const raw = fs.readFileSync(JSON_DB_PATH, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Error reading JSON DB file, re-initializing:', err);
    return {
      users: [],
      posts: [],
      comments: [],
      nextUserId: 1,
      nextPostId: 1,
      nextCommentId: 1
    };
  }
}

function writeJsonDb(data) {
  try {
    fs.writeFileSync(JSON_DB_PATH, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('Error writing JSON DB file:', err);
  }
}

module.exports = db;
