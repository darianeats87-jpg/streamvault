# 🎬 StreamVault — Full Stack Setup & Hosting Guide

## Project Structure

```
streamvault/
├── backend/
│   ├── db/
│   │   └── database.js       # SQLite schema & connection
│   ├── middleware/
│   │   └── auth.js           # JWT middleware
│   ├── routes/
│   │   ├── auth.js           # Register, login, profile
│   │   ├── watchlist.js      # Add/remove/list watchlist
│   │   ├── history.js        # Watch progress & history
│   │   └── tmdb.js           # TMDB proxy (hides API key)
│   ├── data/                 # SQLite DB lives here (auto-created)
│   ├── server.js             # Express entry point
│   ├── package.json
│   └── .env.example          # Copy to .env and fill in
├── frontend/
│   └── index.html            # Full single-page app
├── logs/                     # PM2 logs (auto-created)
├── ecosystem.config.js       # PM2 process config
└── nginx.conf                # Nginx reverse proxy config
```

---

## API Endpoints

### Auth
| Method | Path | Body | Auth |
|--------|------|------|------|
| POST | `/api/auth/register` | `{username, email, password}` | No |
| POST | `/api/auth/login` | `{email, password}` | No |
| GET | `/api/auth/me` | — | ✅ |
| PATCH | `/api/auth/me` | `{username?, avatar?}` | ✅ |

### Watchlist
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/watchlist` | Get full watchlist |
| POST | `/api/watchlist` | Add item |
| DELETE | `/api/watchlist/:id/:type` | Remove item |
| GET | `/api/watchlist/check/:id/:type` | Check if saved |

### History / Progress
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/history` | Recent watch history |
| POST | `/api/history/progress` | Upsert progress |
| GET | `/api/history/progress/:id/:type` | Get saved progress |
| DELETE | `/api/history/:id` | Remove one entry |
| DELETE | `/api/history` | Clear all history |

### TMDB Proxy
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/tmdb/*` | Proxied TMDB request (key hidden server-side) |

---

## ── OPTION 1: Run Locally (Dev/Test) ──

### Requirements
- Node.js 18+  →  https://nodejs.org

### Steps

```bash
# 1. Install dependencies
cd streamvault/backend
npm install

# 2. Create your .env file
cp .env.example .env
# Edit .env — at minimum change JWT_SECRET to something random

# 3. Start the server
npm run dev        # with auto-restart on file changes (nodemon)
# or
npm start          # plain node

# 4. Open your browser
# http://localhost:3001
```

The backend serves the frontend automatically from the `frontend/` folder.

---

## ── OPTION 2: VPS / Cloud Server (Production) ──

### Recommended: DigitalOcean, Linode, Hetzner, Vultr
A $6/month VPS (1 CPU, 1GB RAM) is more than enough.

---

### Step 1 — Provision a Server

Create an Ubuntu 22.04 LTS server. Get its IP address.

---

### Step 2 — Connect via SSH

```bash
ssh root@YOUR_SERVER_IP
```

---

### Step 3 — Install Node.js

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
node --version   # should print v20.x.x
```

---

### Step 4 — Install PM2 (keeps the server running forever)

```bash
npm install -g pm2
```

---

### Step 5 — Install Nginx

```bash
sudo apt update
sudo apt install -y nginx
sudo systemctl enable nginx
sudo systemctl start nginx
```

---

### Step 6 — Upload your project

From your local machine:
```bash
# Using scp
scp -r ./streamvault root@YOUR_SERVER_IP:/var/www/streamvault

# Or using rsync (faster for updates)
rsync -avz --exclude node_modules ./streamvault/ root@YOUR_SERVER_IP:/var/www/streamvault/
```

---

### Step 7 — Install dependencies on server

```bash
cd /var/www/streamvault/backend
npm install --omit=dev
```

---

### Step 8 — Create your .env file

```bash
cd /var/www/streamvault/backend
cp .env.example .env
nano .env
```

Fill in:
```env
PORT=3001
NODE_ENV=production
JWT_SECRET=paste_a_long_random_string_here_minimum_32_chars
TMDB_API_KEY=your_tmdb_key_here
FRONTEND_URL=https://yourdomain.com
```

Generate a strong JWT secret:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

---

### Step 9 — Start with PM2

```bash
cd /var/www/streamvault
pm2 start ecosystem.config.js --env production
pm2 save          # saves process list so it survives reboots
pm2 startup       # generates a startup command — run the command it prints
```

**Verify it's running:**
```bash
pm2 status
# Should show streamvault as "online"

curl http://localhost:3001/api/health
# Should return {"status":"ok",...}
```

---

### Step 10 — Configure Nginx

```bash
# Copy the nginx config
sudo cp /var/www/streamvault/nginx.conf /etc/nginx/sites-available/streamvault

# Edit and replace yourdomain.com with your actual domain
sudo nano /etc/nginx/sites-available/streamvault

# Enable it
sudo ln -s /etc/nginx/sites-available/streamvault /etc/nginx/sites-enabled/
sudo rm /etc/nginx/sites-enabled/default   # remove default nginx page

# Test config
sudo nginx -t

# Reload
sudo systemctl reload nginx
```

---

### Step 11 — Get a Free SSL Certificate (HTTPS)

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
```

Certbot auto-renews. Done — your site is now on HTTPS.

---

### Step 12 — Point your domain

In your domain registrar (Namecheap, GoDaddy, Cloudflare etc.), set:
```
A record:    @    →  YOUR_SERVER_IP
A record:   www   →  YOUR_SERVER_IP
```

DNS propagates in 5–30 minutes.

---

## ── OPTION 3: Free Hosting (Railway / Render) ──

### Railway (recommended free tier)

1. Push your project to GitHub
2. Go to https://railway.app → New Project → Deploy from GitHub
3. Select your repo
4. Set root directory to `backend`
5. Add environment variables in Railway dashboard:
   - `JWT_SECRET` = your secret
   - `TMDB_API_KEY` = your key
   - `NODE_ENV` = production
6. Railway gives you a URL like `https://streamvault-production.up.railway.app`
7. Update `API` in `frontend/index.html` to that URL

**Important:** Railway's free tier spins down after inactivity. Use a paid plan ($5/mo) or use Render.

### Render

1. Push to GitHub
2. Go to https://render.com → New Web Service
3. Root directory: `backend`
4. Build command: `npm install`
5. Start command: `node server.js`
6. Add same environment variables
7. Free tier stays up 24/7 but is slower to cold-start

---

## ── Keeping The Server Running (PM2 Commands) ──

```bash
pm2 status                    # see all processes
pm2 logs streamvault          # live logs
pm2 logs streamvault --lines 100   # last 100 lines
pm2 restart streamvault       # restart app
pm2 stop streamvault          # stop app
pm2 delete streamvault        # remove from PM2
pm2 monit                     # live CPU/RAM dashboard
```

### Auto-restart on crash
PM2 handles this automatically. If the app crashes it restarts within 3 seconds.
`max_restarts: 10` in ecosystem.config.js prevents infinite restart loops.

### Auto-start on server reboot
```bash
pm2 startup    # run the command it outputs
pm2 save       # save current process list
```

---

## ── Updating The App ──

```bash
# Upload new files
rsync -avz --exclude node_modules ./streamvault/ root@YOUR_IP:/var/www/streamvault/

# If backend changed
cd /var/www/streamvault/backend
npm install --omit=dev

# Restart
pm2 restart streamvault
```

---

## ── Firewall ──

```bash
sudo ufw allow ssh
sudo ufw allow 80
sudo ufw allow 443
sudo ufw enable
# Do NOT expose port 3001 publicly — Nginx handles that
```

---

## ── Database Backup ──

The SQLite database is a single file at `backend/data/streamvault.db`.

```bash
# Backup
cp /var/www/streamvault/backend/data/streamvault.db ~/backup-$(date +%Y%m%d).db

# Download to local machine
scp root@YOUR_IP:/var/www/streamvault/backend/data/streamvault.db ./backup.db
```

Set up a cron job for daily backups:
```bash
crontab -e
# Add this line:
0 3 * * * cp /var/www/streamvault/backend/data/streamvault.db /root/backups/sv-$(date +\%Y\%m\%d).db
```

---

## ── Troubleshooting ──

| Problem | Fix |
|---------|-----|
| `Cannot find module 'better-sqlite3'` | Run `npm install` in `backend/` |
| Port 3001 already in use | `lsof -i :3001` then `kill -9 PID` |
| 502 Bad Gateway from Nginx | Backend isn't running — check `pm2 status` |
| CORS error in browser | Set `FRONTEND_URL` in `.env` to your domain |
| Videos not loading | Open site via http/https not file:// |
| JWT errors after deploy | Make sure `JWT_SECRET` is set in `.env` |
