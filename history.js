const router = require('express').Router();
const db     = require('../db/database');
const { requireAuth } = require('../middleware/auth');

// GET /api/history — get user's watch history (most recent first)
router.get('/', requireAuth, (req, res) => {
  const limit  = Math.min(parseInt(req.query.limit)  || 50, 200);
  const offset = parseInt(req.query.offset) || 0;
  const items  = db.prepare(
    `SELECT * FROM watch_history
     WHERE user_id = ?
     ORDER BY watched_at DESC
     LIMIT ? OFFSET ?`
  ).all(req.user.id, limit, offset);
  res.json(items);
});

// POST /api/history/progress — upsert watch progress (called from player events)
router.post('/progress', requireAuth, (req, res) => {
  const {
    tmdb_id, media_type, title, poster,
    season, episode,
    progress, timestamp_s, duration_s
  } = req.body || {};

  if (!tmdb_id || !media_type)
    return res.status(400).json({ error: 'tmdb_id and media_type required' });

  try {
    db.prepare(`
      INSERT INTO watch_history
        (user_id, tmdb_id, media_type, title, poster, season, episode, progress, timestamp_s, duration_s, watched_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, strftime('%s','now'))
      ON CONFLICT(user_id, tmdb_id, media_type, season, episode) DO UPDATE SET
        progress    = excluded.progress,
        timestamp_s = excluded.timestamp_s,
        duration_s  = excluded.duration_s,
        title       = excluded.title,
        poster      = excluded.poster,
        watched_at  = strftime('%s','now')
    `).run(
      req.user.id,
      tmdb_id, media_type,
      title   || '',
      poster  || null,
      season  || null,
      episode || null,
      progress    || 0,
      timestamp_s || 0,
      duration_s  || 0
    );
    res.json({ success: true });
  } catch (err) {
    console.error('progress error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/history/progress/:tmdb_id/:media_type — get saved progress
// For TV: also pass ?season=1&episode=1
router.get('/progress/:tmdb_id/:media_type', requireAuth, (req, res) => {
  const { tmdb_id, media_type } = req.params;
  const { season, episode } = req.query;

  let row;
  if (season && episode) {
    row = db.prepare(
      `SELECT * FROM watch_history
       WHERE user_id=? AND tmdb_id=? AND media_type=? AND season=? AND episode=?`
    ).get(req.user.id, tmdb_id, media_type, parseInt(season), parseInt(episode));
  } else {
    row = db.prepare(
      `SELECT * FROM watch_history
       WHERE user_id=? AND tmdb_id=? AND media_type=?
       ORDER BY watched_at DESC LIMIT 1`
    ).get(req.user.id, tmdb_id, media_type);
  }
  res.json(row || null);
});

// DELETE /api/history/:id — remove one history entry
router.delete('/:id', requireAuth, (req, res) => {
  const info = db.prepare(
    'DELETE FROM watch_history WHERE id = ? AND user_id = ?'
  ).run(req.params.id, req.user.id);
  res.json({ success: true, removed: info.changes > 0 });
});

// DELETE /api/history — clear all history
router.delete('/', requireAuth, (req, res) => {
  db.prepare('DELETE FROM watch_history WHERE user_id = ?').run(req.user.id);
  res.json({ success: true });
});

module.exports = router;
