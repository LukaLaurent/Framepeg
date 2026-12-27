const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { promisify } = require('util');

const scrypt = promisify(crypto.scrypt);
const LIFE = 30 * 86400000;
const sha = v => crypto.createHash('sha256').update(v).digest('hex');

module.exports = dir => {
  const file = path.join(dir, 'admin.json');
  const read = () => {
    try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
  };
  const write = data => {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file + '.tmp', JSON.stringify(data, null, 2), { mode: 0o600 });
    fs.renameSync(file + '.tmp', file);
  };
  const good = p => typeof p === 'string' && p.length >= 8 && p.length <= 200;
  return {
    good,
    ready: () => !!read(),
    async set(password) {
      const salt = crypto.randomBytes(16).toString('hex');
      const hash = (await scrypt(password, salt, 64)).toString('hex');
      write({ salt, hash, sessions: [] });
    },
    async check(password) {
      const a = read();
      if (!a || typeof password !== 'string' || password.length > 200) return false;
      return crypto.timingSafeEqual(await scrypt(password, a.salt, 64), Buffer.from(a.hash, 'hex'));
    },
    open() {
      const a = read(), token = crypto.randomBytes(32).toString('hex'), now = Date.now();
      a.sessions = a.sessions.filter(s => s.until > now).slice(-19).concat({ id: sha(token), until: now + LIFE });
      write(a);
      return token;
    },
    valid(token) {
      if (!token) return false;
      const a = read(), id = sha(token);
      return !!a && a.sessions.some(s => s.id === id && s.until > Date.now());
    },
    close(token) {
      const a = read();
      if (!a || !token) return;
      a.sessions = a.sessions.filter(s => s.id !== sha(token));
      write(a);
    },
    life: LIFE / 1000
  };
};
