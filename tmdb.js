const router = require('express').Router();
const fetch  = require('node-fetch');

const TMDB_KEY  = process.env.TMDB_API_KEY || '4f5f43495afcc67e9553f6c684a82f84';
const TMDB_BASE = 'https://api.themoviedb.org/3';

// Simple in-memory cache (5 min TTL)
const cache = new Map();
const CACHE_TTL = 5 * 60 * 1000;

async function tmdbFetch(path, params = {}) {
  const url = new URL(TMDB_BASE + path);
  url.searchParams.set('api_key', TMDB_KEY);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const key = url.toString();

  const cached = cache.get(key);
  if (cached && Date.now() - cached.ts < CACHE_TTL) return cached.data;

  const r = await fetch(url.toString());
  if (!r.ok) throw new Error(`TMDB ${r.status}`);
  const data = await r.json();
  cache.set(key, { data, ts: Date.now() });

  // Keep cache from growing too large
  if (cache.size > 500) {
    const oldest = [...cache.entries()].sort((a,b) => a[1].ts - b[1].ts)[0][0];
    cache.delete(oldest);
  }
  return data;
}

// Allowed TMDB paths (whitelist to prevent abuse)
const ALLOWED = [
  /^\/trending\/(movie|tv)\/(day|week)$/,
  /^\/movie\/top_rated$/,
  /^\/movie\/popular$/,
  /^\/movie\/now_playing$/,
  /^\/movie\/upcoming$/,
  /^\/tv\/popular$/,
  /^\/tv\/top_rated$/,
  /^\/tv\/on_the_air$/,
  /^\/tv\/airing_today$/,
  /^\/movie\/\d+$/,
  /^\/tv\/\d+$/,
  /^\/tv\/\d+\/season\/\d+$/,
  /^\/search\/multi$/,
  /^\/search\/movie$/,
  /^\/search\/tv$/,
  /^\/discover\/movie$/,
  /^\/discover\/tv$/,
  /^\/genre\/movie\/list$/,
  /^\/genre\/tv\/list$/,
];

router.get('/*', async (req, res) => {
  const tmdbPath = '/' + req.params[0];

  if (!ALLOWED.some(r => r.test(tmdbPath))) {
    return res.status(403).json({ error: 'Path not allowed' });
  }

  try {
    // Forward safe query params only
    const allowed_params = ['query','page','include_adult','language','region','sort_by','with_genres','primary_release_year','first_air_date_year','vote_average.gte','vote_count.gte','with_original_language','year','append_to_response','include_image_language'];
    const params = {};
    for (const p of allowed_params) {
      if (req.query[p]) params[p] = req.query[p];
    }
    const data = await tmdbFetch(tmdbPath, params);
    res.json(data);
  } catch (err) {
    console.error('TMDB proxy error:', err.message);
    res.status(502).json({ error: 'TMDB request failed' });
  }
});

module.exports = router;
