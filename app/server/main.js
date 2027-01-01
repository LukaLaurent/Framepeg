const crypto = require('crypto');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const HOME = process.env.FRAMEPEG_HOME || path.join(ROOT, '..');
const LOGS = path.join(HOME, 'logs');
const DATA = path.join(HOME, 'data');
const PORT = Number(process.env.FRAMEPEG_PORT || process.argv[2] || 5320);
const VERSION = (/version: '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'src', 'ui.js'), 'utf8')) || [])[1];
const auth = require('./auth')(DATA);
const clips = require('./clips')(DATA);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const HEAD = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' https://www.youtube.com; frame-src https://www.youtube.com https://www.youtube-nocookie.com; img-src 'self' data: https://i.ytimg.com; media-src https:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
};

fs.mkdirSync(LOGS, { recursive: true });
for (const f of fs.readdirSync(LOGS)) {
  const m = /^framepeg-(\d{4}-\d{2}-\d{2})\.log$/.exec(f);
  if (m && Date.now() - Date.parse(m[1]) > 14 * 86400000) fs.unlinkSync(path.join(LOGS, f));
}
function log(level, msg) {
  const d = new Date();
  fs.appendFileSync(path.join(LOGS, `framepeg-${d.toISOString().slice(0, 10)}.log`), `${d.toISOString()} [${level}] ${msg}\n`);
}

const fail = (status, code) => Object.assign(new Error(code), { status, code });
const loopback = a => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(a);
const ip = req => loopback(req.socket.remoteAddress) && req.headers['x-forwarded-for'] ? req.headers['x-forwarded-for'].split(',').pop().trim() : req.socket.remoteAddress;
const local = req => loopback(req.socket.remoteAddress) && !req.headers['x-forwarded-for'] && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '');
const token = req => (/(?:^|;\s*)framepeg=([0-9a-f]{64})/.exec(req.headers.cookie || '') || [])[1];

const tries = new Map();
async function guess(req, password) {
  const key = ip(req), now = Date.now();
  for (const [k, v] of tries) if (v.until < now) tries.delete(k);
  const t = tries.get(key) || { n: 0, until: now + 900000 };
  if (t.n >= 8) throw fail(429, 'slow');
  t.n++;
  tries.set(key, t);
  if (!await auth.check(password)) { log('warn', `wrong password from ${key}`); throw fail(401, 'password'); }
  tries.delete(key);
}

function cookie(req, res, value, age) {
  const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `framepeg=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure}`);
}

function body(req, max) {
  return new Promise((ok, no) => {
    const parts = [];
    let size = 0;
    req.on('data', c => { size += c.length; if (size > max) { no(fail(413, 'size')); req.destroy(); } else parts.push(c); });
    req.on('end', () => { try { const j = JSON.parse(Buffer.concat(parts).toString() || '{}'); if (!j || typeof j !== 'object') throw 0; ok(j); } catch (e) { no(fail(400, 'json')); } });
    req.on('error', no);
  });
}

async function lookup(link) {
  const src = clips.source(link);
  if (src.type !== 'youtube') return { src, title: decodeURIComponent(new URL(src.url).pathname.split('/').pop()).replace(/\.\w+$/, '').replace(/[_-]+/g, ' ') };
  try {
    const page = src.tall ? `https://www.youtube.com/shorts/${src.id}` : `https://www.youtube.com/watch?v=${src.id}`;
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(page)}`, { signal: AbortSignal.timeout(5000) });
    return { src, title: r.ok ? String((await r.json()).title || '') : '' };
  } catch (e) { return { src, title: '' }; }
}

async function api(req, res, url) {
  const is = (m, p) => req.method === m && url === p;
  const admin = auth.valid(token(req));
  if (is('GET', '/api/state')) return { version: VERSION, admin, ready: auth.ready(), setup: !auth.ready() && local(req) };
  if (is('GET', '/api/clips')) return clips.all();
  if (req.method === 'GET') throw fail(404, 'missing');
  if (!/^application\/json/.test(req.headers['content-type'] || '')) throw fail(415, 'json');
  if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) throw fail(403, 'origin');
  const data = await body(req, admin ? 800000 : 20000);
  if (is('POST', '/api/setup')) {
    if (auth.ready() || !local(req)) throw fail(403, 'admin');
    if (!auth.good(data.password)) throw fail(400, 'short');
    await auth.set(data.password);
    cookie(req, res, auth.open(), auth.life);
    log('info', 'admin password created');
    return { ok: true };
  }
  if (is('POST', '/api/login')) {
    await guess(req, data.password);
    cookie(req, res, auth.open(), auth.life);
    log('info', `admin signed in from ${ip(req)}`);
    return { ok: true };
  }
  if (is('POST', '/api/logout')) { auth.close(token(req)); cookie(req, res, '', 0); return { ok: true }; }
  if (!admin) throw fail(401, 'admin');
  if (is('POST', '/api/password')) {
    if (!auth.good(data.next)) throw fail(400, 'short');
    await guess(req, data.current);
    await auth.set(data.next);
    cookie(req, res, auth.open(), auth.life);
    log('info', 'admin password changed');
    return { ok: true };
  }
  if (is('POST', '/api/lookup')) return lookup(data.link);
  if (is('POST', '/api/clips')) { const c = clips.add(data); log('info', `clip added ${c.id}`); return c; }
  const m = /^\/api\/clips\/([0-9a-f]{10})$/.exec(url);
  if (m && req.method === 'PUT') { const c = clips.edit(m[1], data); if (!c) throw fail(404, 'missing'); log('info', `clip edited ${c.id}`); return c; }
  const p = /^\/api\/clips\/([0-9a-f]{10})\/cover$/.exec(url);
  if (p && req.method === 'PUT') { const c = clips.setCover(p[1], data.cover); if (!c) throw fail(404, 'missing'); log('info', `picture changed ${c.id}`); return c; }
  if (m && req.method === 'DELETE') { if (!clips.remove(m[1])) throw fail(404, 'missing'); log('info', `clip deleted ${m[1]}`); return { ok: true }; }
  throw fail(404, 'missing');
}

const server = http.createServer(async (req, res) => {
  for (const k in HEAD) res.setHeader(k, HEAD[k]);
  try {
    let url;
    try { url = decodeURIComponent(req.url.split('?')[0]); } catch (e) { throw fail(400, 'url'); }
    if (url.startsWith('/api/')) {
      const out = JSON.stringify(await api(req, res, url));
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(out);
    }
    const pic = /^\/pics\/([^/]+)$/.exec(url), shot = pic && clips.picture(pic[1]);
    if (shot && ['GET', 'HEAD'].includes(req.method)) {
      const data = await fs.promises.readFile(shot);
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable' });
      return res.end(data);
    }
    const file = path.normalize(path.join(ROOT, url === '/' ? 'index.html' : url));
    const open = file === path.join(ROOT, 'index.html') || ['src', 'styles', 'assets'].some(d => file.startsWith(path.join(ROOT, d) + path.sep));
    if (!open || !['GET', 'HEAD'].includes(req.method)) throw fail(404, 'missing');
    const data = await fs.promises.readFile(file).catch(() => { throw fail(404, 'missing'); });
    const tag = `W/"${crypto.createHash('sha1').update(data).digest('hex').slice(0, 16)}"`;
    if (req.headers['if-none-match'] === tag) { res.writeHead(304, { ETag: tag, 'Cache-Control': 'no-cache' }); return res.end(); }
    res.writeHead(200, { ETag: tag, 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': url.startsWith('/assets/brawlhalla/') ? 'public, max-age=86400' : 'no-cache' });
    res.end(data);
  } catch (e) {
    if (!e.status) log('error', e.stack || String(e));
    if (res.headersSent) return res.end();
    res.writeHead(e.status || 500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: e.status ? e.code : 'server' }));
  }
}).listen(PORT, '127.0.0.1', () => { log('info', `server on ${PORT}`); console.log(`Framepeg on http://localhost:${PORT}`); });

if (process.argv.includes('--renew')) {
  const { spawn, spawnSync } = require('child_process');
  const files = [...fs.readdirSync(__dirname).filter(f => f.endsWith('.js')).map(f => path.join(__dirname, f)), path.join(ROOT, 'src', 'ui.js')];
  const stamp = () => { try { return files.map(f => fs.statSync(f).mtimeMs).join(); } catch (e) { return ''; } };
  const first = stamp();
  let last = first;
  const timer = setInterval(() => {
    const now = stamp();
    if (!now || now === first || now !== last) { last = now || last; return; }
    if (files.some(f => spawnSync(process.execPath, ['--check', f], { windowsHide: true }).status !== 0)) return;
    clearInterval(timer);
    log('info', 'new version found, starting again');
    server.close(() => {
      spawn(process.execPath, process.argv.slice(1), { detached: true, stdio: 'ignore', windowsHide: true, env: process.env }).unref();
      process.exit(0);
    });
    server.closeAllConnections();
  }, 3000);
}
