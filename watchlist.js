const router = require('express').Router();
const db     = require('../db/database');
const { requireAuth } = require('../middleware/auth');

// GET /api/watchlist — get user's full watchlist
router.get('/', requireAuth, (req, res) => {
  const items = db.prepare(
    'SELECT * FROM watchlist WHERE user_id = ? ORDER BY added_at DESC'
  ).all(req.user.id);
  res.json(items);
});

// POST /api/watchlist — add item
router.post('/', requireAuth, (req, res) => {
  const { tmdb_id, media_type, title, poster, year, rating } = req.body || {};
  if (!tmdb_id || !media_type || !title)
    return res.status(400).json({ error: 'tmdb_id, media_type and title required' });
  if (!['movie','tv'].includes(media_type))
    return res.status(400).json({ error: 'media_type must be movie or tv' });

  try {
    const info = db.prepare(
      `INSERT INTO watchlist (user_id, tmdb_id, media_type, title, poster, year, rating)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, tmdb_id, media_type) DO NOTHING`
    ).run(req.user.id, tmdb_id, media_type, title, poster||null, year||null, rating||null);

    res.status(201).json({ success: true, added: info.changes > 0 });
  } catch (err) {
    console.error('watchlist add error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/watchlist/:tmdb_id/:media_type — remove item
router.delete('/:tmdb_id/:media_type', requireAuth, (req, res) => {
  const { tmdb_id, media_type } = req.params;
  const info = db.prepare(
    'DELETE FROM watchlist WHERE user_id = ? AND tmdb_id = ? AND media_type = ?'
  ).run(req.user.id, tmdb_id, media_type);
  res.json({ success: true, removed: info.changes > 0 });
});

// GET /api/watchlist/check/:tmdb_id/:media_type — is it on watchlist?
router.get('/check/:tmdb_id/:media_type', requireAuth, (req, res) => {
  const { tmdb_id, media_type } = req.params;
  const row = db.prepare(
    'SELECT id FROM watchlist WHERE user_id = ? AND tmdb_id = ? AND media_type = ?'
  ).get(req.user.id, tmdb_id, media_type);
  res.json({ inWatchlist: !!row });
});

module.exports = router;
