const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const path = require('path');

const app = express();
const PORT = 3000;
const SECRET_KEY = 'super_secret_key_for_demo_only'; // Use environment variables in production

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// --- Database Setup ---
const db = new sqlite3.Database('./blog.db');

db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE,
        password TEXT
    )`);
    db.run(`CREATE TABLE IF NOT EXISTS posts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT,
        content TEXT,
        user_id INTEGER,
        FOREIGN KEY(user_id) REFERENCES users(id)
    )`);
    db.run(`CREATE TABLE IF NOT EXISTS comments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        content TEXT,
        post_id INTEGER,
        user_id INTEGER,
        FOREIGN KEY(post_id) REFERENCES posts(id),
        FOREIGN KEY(user_id) REFERENCES users(id)
    )`);
});

// --- Middleware ---
const authenticateToken = (req, res, next) => {
    const token = req.headers['authorization'];
    if (!token) return res.status(401).json({ error: 'Access denied' });
    jwt.verify(token.split(' ')[1], SECRET_KEY, (err, user) => {
        if (err) return res.status(403).json({ error: 'Invalid token' });
        req.user = user;
        next();
    });
};

// --- Auth APIs ---
app.post('/api/register', async (req, res) => {
    const { username, password } = req.body;
    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        db.run('INSERT INTO users (username, password) VALUES (?, ?)', [username, hashedPassword], function(err) {
            if (err) return res.status(400).json({ error: 'Username already exists' });
            res.json({ message: 'User registered successfully' });
        });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});

app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    db.get('SELECT * FROM users WHERE username = ?', [username], async (err, user) => {
        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        const token = jwt.sign({ id: user.id, username: user.username }, SECRET_KEY);
        res.json({ token, username: user.username });
    });
});

// --- Post APIs ---
app.get('/api/posts', (req, res) => {
    db.all(`SELECT posts.*, users.username FROM posts JOIN users ON posts.user_id = users.id ORDER BY id DESC`, [], (err, rows) => {
        res.json(rows);
    });
});

app.post('/api/posts', authenticateToken, (req, res) => {
    const { title, content } = req.body;
    db.run('INSERT INTO posts (title, content, user_id) VALUES (?, ?, ?)', [title, content, req.user.id], function(err) {
        res.json({ id: this.lastID, title, content, username: req.user.username });
    });
});

app.delete('/api/posts/:id', authenticateToken, (req, res) => {
    db.run('DELETE FROM posts WHERE id = ? AND user_id = ?', [req.params.id, req.user.id], function(err) {
        if (this.changes === 0) return res.status(403).json({ error: 'Unauthorized to delete this post' });
        res.json({ message: 'Post deleted' });
    });
});

// --- Comment APIs ---
app.get('/api/posts/:postId/comments', (req, res) => {
    db.all(`SELECT comments.*, users.username FROM comments JOIN users ON comments.user_id = users.id WHERE post_id = ?`, [req.params.postId], (err, rows) => {
        res.json(rows);
    });
});

app.post('/api/posts/:postId/comments', authenticateToken, (req, res) => {
    const { content } = req.body;
    db.run('INSERT INTO comments (content, post_id, user_id) VALUES (?, ?, ?)', [content, req.params.postId, req.user.id], function(err) {
        res.json({ id: this.lastID, content, username: req.user.username });
    });
});

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
