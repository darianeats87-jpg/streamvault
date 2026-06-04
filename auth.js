const router  = require('express').Router();
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const db      = require('../db/database');
const { JWT_SECRET } = require('../middleware/auth');

// ── REGISTER ────────────────────────────────────────
router.post('/register', (req, res) => {
  const { username, email, password } = req.body || {};

  if (!username || !email || !password)
    return res.status(400).json({ error: 'username, email and password are required' });
  if (username.length < 3 || username.length > 30)
    return res.status(400).json({ error: 'Username must be 3-30 characters' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return res.status(400).json({ error: 'Invalid email' });
  if (password.length < 6)
    return res.status(400).json({ error: 'Password must be at least 6 characters' });

  const hash = bcrypt.hashSync(password, 10);
  try {
    const stmt = db.prepare(
      'INSERT INTO users (username, email, password) VALUES (?, ?, ?)'
    );
    const info = stmt.run(username.trim(), email.trim().toLowerCase(), hash);
    const token = jwt.sign({ id: info.lastInsertRowid, username: username.trim() }, JWT_SECRET, { expiresIn: '30d' });
    res.status(201).json({ token, user: { id: info.lastInsertRowid, username: username.trim(), email } });
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      const field = err.message.includes('username') ? 'Username' : 'Email';
      return res.status(409).json({ error: `${field} already taken` });
    }
    console.error('register error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── LOGIN ───────────────────────────────────────────
router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password)
    return res.status(400).json({ error: 'email and password are required' });

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.trim().toLowerCase());
  if (!user || !bcrypt.compareSync(password, user.password))
    return res.status(401).json({ error: 'Invalid email or password' });

  const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '30d' });
  res.json({ token, user: { id: user.id, username: user.username, email: user.email, avatar: user.avatar } });
});

// ── ME (get profile) ────────────────────────────────
router.get('/me', require('../middleware/auth').requireAuth, (req, res) => {
  const user = db.prepare('SELECT id, username, email, avatar, created_at FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

// ── UPDATE PROFILE ──────────────────────────────────
router.patch('/me', require('../middleware/auth').requireAuth, (req, res) => {
  const { username, avatar } = req.body || {};
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const newUsername = username ? username.trim() : user.username;
  const newAvatar   = avatar !== undefined ? avatar : user.avatar;

  try {
    db.prepare('UPDATE users SET username = ?, avatar = ? WHERE id = ?')
      .run(newUsername, newAvatar, req.user.id);
    res.json({ success: true, user: { id: user.id, username: newUsername, avatar: newAvatar } });
  } catch (err) {
    if (err.message.includes('UNIQUE')) return res.status(409).json({ error: 'Username taken' });
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
