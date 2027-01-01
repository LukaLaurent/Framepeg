const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const bad = code => Object.assign(new Error(code), { status: 400, code });
const text = (v, max) => String(v == null ? '' : v).trim().slice(0, max);

function source(link) {
  let raw = text(link, 2000), u;
  if (!raw) throw bad('link');
  if (!/^[a-z]+:\/\//i.test(raw)) raw = 'https://' + raw;
  try { u = new URL(raw); } catch (e) { throw bad('link'); }
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  if (['youtube.com', 'youtube-nocookie.com', 'youtu.be'].includes(host)) {
    const parts = u.pathname.split('/').filter(Boolean);
    const id = host === 'youtu.be' ? parts[0] : ['shorts', 'embed', 'live', 'v'].includes(parts[0]) ? parts[1] : u.searchParams.get('v');
    if (!/^[\w-]{11}$/.test(id || '')) throw bad('link');
    return { type: 'youtube', id, tall: parts[0] === 'shorts' };
  }
  if (u.protocol !== 'https:' || u.username || u.password) throw bad('link');
  if (host === 'github.com') {
    const m = /^\/([^/]+)\/([^/]+)\/(?:blob|raw)\/(.+)$/.exec(u.pathname);
    if (m) return { type: 'file', url: `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}` };
    if (!/^\/(?:[^/]+\/[^/]+\/releases\/download\/|user-attachments\/assets\/)/.test(u.pathname)) throw bad('link');
    return { type: 'file', url: u.href };
  }
  if (host !== 'raw.githubusercontent.com' && !/\.(mp4|m4v|webm|mov|ogv)$/i.test(u.pathname)) throw bad('link');
  return { type: 'file', url: u.href };
}

function clean(body) {
  const src = source(body.link);
  const title = text(body.title, 120);
  if (!title) throw bad('title');
  const seen = new Set();
  const tags = (Array.isArray(body.tags) ? body.tags : []).map(x => text(x, 30).replace(/^#+/, '')).filter(x => x && !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase())).slice(0, 20);
  const ids = new Set();
  const time = v => { const n = Math.round(Number(v) * 100) / 100; if (v === null || v === '' || !Number.isFinite(n) || n < 0 || n > 360000) throw bad('time'); return n; };
  const slug = v => typeof v === 'string' && /^[a-z][a-z-]{1,29}$/.test(v) ? v : null;
  const marks = (Array.isArray(body.marks) ? body.marks : []).slice(0, 300).map(m => {
    const name = text(m && m.name, 60);
    if (!name) throw bad('name');
    let start = time(m.start), end = m.end == null ? null : time(m.end);
    if (end !== null && end < start) [start, end] = [end, start];
    if (end === start) throw bad('time');
    const id = typeof m.id === 'string' && /^[a-z0-9]{4,16}$/.test(m.id) && !ids.has(m.id) ? m.id : crypto.randomBytes(4).toString('hex');
    ids.add(id);
    const player = m.player === 1 || m.player === 2 ? m.player : 0;
    return player ? { id, name, start, end: null, player, weapon: slug(m.weapon) } : { id, name, start, end };
  }).sort((a, b) => a.start - b.start);
  let players = [0, 1].map(i => { const p = Array.isArray(body.players) && body.players[i], list = p && Array.isArray(p.weapons) ? p.weapons : []; return { weapons: [...new Set(list.map(slug).filter(Boolean))].slice(0, 20) }; });
  if (!players.some(p => p.weapons.length)) players = [];
  const from = body.from == null ? 0 : time(body.from), to = body.to == null ? null : time(body.to);
  if (to !== null && to - from < 0.1) throw bad('time');
  let crop = null;
  if (body.crop) {
    const [x, y, w, h] = ['x', 'y', 'w', 'h'].map(k => Math.round(Number(body.crop[k]) * 10000) / 10000);
    if (![x, y, w, h].every(Number.isFinite) || x < 0 || y < 0 || w < 0.05 || h < 0.05 || x + w > 1.001 || y + h > 1.001) throw bad('crop');
    if (w < 0.995 || h < 0.995) crop = { x, y, w, h };
  }
  const duration = Number(body.duration);
  if (src.type === 'youtube' && body.tall === true) src.tall = true;
  return { title, tags, text: text(body.text, 3000), src, marks, players, from, to, crop, silent: body.silent === true, duration: duration > 0 && duration < 360000 ? Math.round(duration * 100) / 100 : 0 };
}

module.exports = dir => {
  const file = path.join(dir, 'clips.json'), pics = path.join(dir, 'pics');
  const has = name => typeof name === 'string' && /^[0-9a-f]{20}\.jpg$/.test(name) && fs.existsSync(path.join(pics, name));
  const cover = (want, src, old) => {
    const kept = old && old.cover && (old.cover.pic || old.cover.art || JSON.stringify(old.src) === JSON.stringify(src)) ? old.cover : null;
    if (want === undefined) return kept;
    if (!want) return null;
    if (want.art === true) return { art: true };
    if (want.image !== undefined) {
      const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(want.image), data = m && Buffer.from(m[1], 'base64');
      if (!data || data.length > 400000 || data.readUIntBE(0, 3) !== 0xffd8ff) throw bad('picture');
      const name = crypto.createHash('sha256').update(data).digest('hex').slice(0, 20) + '.jpg';
      fs.mkdirSync(pics, { recursive: true });
      fs.writeFileSync(path.join(pics, name), data);
      return { pic: name };
    }
    if (want.pic !== undefined) return has(want.pic) ? { pic: want.pic } : kept;
    if (src.type === 'youtube' && [1, 2, 3].includes(want.n)) return { n: want.n };
    if (src.type === 'file' && Number.isFinite(want.t) && want.t >= 0 && want.t < 360000) return { t: Math.round(want.t * 100) / 100 };
    return null;
  };
  const drop = (clip, list) => {
    const name = clip.cover && clip.cover.pic;
    if (has(name) && !list.some(c => c.cover && c.cover.pic === name)) fs.unlinkSync(path.join(pics, name));
  };
  const read = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return []; throw e; } };
  read();
  const save = next => {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file + '.tmp', JSON.stringify(next, null, 2));
    if (fs.existsSync(file)) fs.copyFileSync(file, file + '.bak');
    fs.renameSync(file + '.tmp', file);
  };
  return {
    source,
    all: read,
    picture: name => has(name) ? path.join(pics, name) : null,
    setCover(id, want) {
      const list = read(), old = list.find(c => c.id === id);
      if (!old) return null;
      const clip = { ...old, cover: cover(want || null, old.src, old), updated: Date.now() }, next = list.map(c => c.id === id ? clip : c);
      save(next);
      drop(old, next);
      return clip;
    },
    add(body) {
      const fields = clean(body), clip = { id: crypto.randomBytes(5).toString('hex'), ...fields, cover: cover(body.cover, fields.src), created: Date.now(), updated: Date.now() };
      save([clip, ...read()]);
      return clip;
    },
    edit(id, body) {
      const list = read(), old = list.find(c => c.id === id);
      if (!old) return null;
      const fields = clean(body), clip = { ...old, ...fields, cover: cover(body.cover, fields.src, old), updated: Date.now() }, next = list.map(c => c.id === id ? clip : c);
      save(next);
      drop(old, next);
      return clip;
    },
    remove(id) {
      const list = read(), old = list.find(c => c.id === id), next = list.filter(c => c.id !== id);
      if (!old) return false;
      save(next);
      drop(old, next);
      return true;
    }
  };
};
