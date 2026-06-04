require('dotenv').config();
const express    = require('express');
const cors       = require('cors');
const helmet     = require('helmet');
const rateLimit  = require('express-rate-limit');
const path       = require('path');

const http = require('http');
const { Server } = require('socket.io');

const app  = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });
const PORT = process.env.PORT || 3001;

// ── SECURITY MIDDLEWARE ──────────────────────────────
app.use(helmet({
  contentSecurityPolicy: false, // frontend handles this
  crossOriginEmbedderPolicy: false,
}));

app.use(cors({
  origin: process.env.FRONTEND_URL || '*', // lock this down in production
  credentials: true,
}));

app.use(express.json({ limit: '50kb' }));
app.use(express.urlencoded({ extended: true }));

// ── RATE LIMITING ───────────────────────────────────
const globalLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, slow down.' },
});

const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many auth attempts.' },
});

app.use('/api/', globalLimit);
app.use('/api/auth/', authLimit);

// ── ROUTES ───────────────────────────────────────────
app.use('/api/auth',      require('./routes/auth'));
app.use('/api/watchlist', require('./routes/watchlist'));
app.use('/api/history',   require('./routes/history'));
app.use('/api/tmdb',      require('./routes/tmdb'));

// ── LIVE ONLINE COUNT ─────────────────────────
let onlineUsers = 0;
io.on('connection', (socket) => {
  onlineUsers++;
  io.emit('onlineCount', onlineUsers);

  socket.on('disconnect', () => {
    onlineUsers = Math.max(0, onlineUsers - 1);
    io.emit('onlineCount', onlineUsers);
  });
});

app.get('/api/online', (req, res) => {
  res.json({ online: onlineUsers });
});

// ── SERVE FRONTEND ───────────────────────────────────
const frontendPath = path.join(__dirname, '..', 'frontend');
app.use(express.static(frontendPath));
// SPA fallback — any unknown route serves index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(frontendPath, 'index.html'));
});

// ── HEALTH CHECK ─────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime(), timestamp: Date.now() });
});

// ── ERROR HANDLER ────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// ── START ────────────────────────────────────────────
server.listen(PORT, () => {
  console.log(`\n🎬 StreamVault backend running on http://localhost:${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/api/health`);
  console.log(`   Mode:   ${process.env.NODE_ENV || 'development'}\n`);
});

// Graceful shutdown
process.on('SIGTERM', () => { console.log('SIGTERM received, shutting down'); process.exit(0); });
process.on('SIGINT',  () => { console.log('\nStopping server'); process.exit(0); });
