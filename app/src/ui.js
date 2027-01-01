window.UI = (() => {
  const UI = { version: '0.7.1' };
  const $ = s => document.querySelector(s);
  let prefs = {};
  try { prefs = JSON.parse(localStorage.getItem('framepeg.v1') || '{}'); } catch (e) {}
  UI.lang = prefs.lang || (/^fr/i.test(navigator.language) ? 'fr' : 'en');
  UI.theme = prefs.theme || 'system';
  UI.setPrefs = p => {
    Object.assign(UI, p);
    try { localStorage.setItem('framepeg.v1', JSON.stringify({ lang: UI.lang, theme: UI.theme })); } catch (e) {}
    if (UI.theme === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = UI.theme;
    document.documentElement.lang = UI.lang;
  };
  document.documentElement.lang = UI.lang;

  const esc = UI.esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const t = UI.t = (k, v) => (TEXT[k] || [k, k])[UI.lang === 'fr' ? 1 : 0].replace('{x}', () => v && v.x !== undefined ? v.x : '');
  UI.ic = n => `<svg class="ic" viewBox="0 0 960 960" aria-hidden="true"><path d="${ICONS[n] || ''}"/></svg>`;
  UI.errorText = e => TEXT['e_' + e.code] ? t('e_' + e.code) : t('e_net');

  UI.fmt = s => {
    const c = Math.max(0, Math.round(s * 100)), p = n => String(n).padStart(2, '0');
    const h = Math.floor(c / 360000), m = Math.floor(c / 6000) % 60, r = `${p(Math.floor(c / 100) % 60)}.${p(c % 100)}`;
    return h ? `${h}:${p(m)}:${r}` : `${m}:${r}`;
  };
  UI.short = s => UI.fmt(Math.floor(s)).slice(0, -3);
  UI.parse = (text, duration) => {
    const parts = text.trim().replace(',', '.').split(':');
    if (parts.length > 3 || parts.some((x, i) => !(i === parts.length - 1 ? /^\d+(\.\d+)?$/ : /^\d+$/).test(x))) return null;
    const n = parts.map(Number);
    let v = n.reduce((a, b) => a * 60 + b, 0);
    if (n.length === 3 && duration && v > duration && /^\d{1,2}$/.test(parts[2])) v = n[0] * 60 + n[1] + Number(parts[2].padEnd(2, '0')) / 100;
    if (duration && v > duration + 0.5) return null;
    return Math.round(v * 100) / 100;
  };

  UI.api = async (method, url, body) => {
    let r, j;
    try {
      r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
      j = await r.json();
    } catch (e) { throw { code: 'net' }; }
    if (!r.ok) throw { code: j.error };
    return j;
  };

  let toastTimer;
  UI.toast = (text, bad) => {
    const el = $('#toast');
    el.innerHTML = UI.ic(bad ? 'error' : 'check_circle') + `<span>${esc(text)}</span>`;
    el.className = 'toast show' + (bad ? ' bad' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.className = 'toast'; }, 3200);
  };

  UI.dialog = ({ title, text = '', fields = [], ok, cancel, danger, run }) => new Promise(done => {
    const d = $('#ask');
    d.innerHTML = `<form><h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}${fields.map((f, i) => `<label class="field"><span>${esc(f.label)}</span><input class="input" type="password" name="f${i}" required autocomplete="${f.auto}" ${f.auto === 'new-password' ? 'minlength="8"' : ''} maxlength="200">${f.hint ? `<small>${esc(f.hint)}</small>` : ''}</label>`).join('')}<p class="error" role="alert" hidden></p><div class="row end"><button type="button" class="btn btn-ghost">${esc(cancel || t('cancel'))}</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}">${esc(ok)}</button></div></form>`;
    const form = d.querySelector('form'), err = d.querySelector('.error'), go = form.querySelector('button:not([type])');
    let result = false;
    form.querySelector('[type=button]').onclick = () => d.close();
    form.onsubmit = async e => {
      e.preventDefault();
      if (!run) { result = true; d.close(); return; }
      go.disabled = true;
      try { await run(...fields.map((f, i) => form.elements['f' + i].value)); result = true; d.close(); }
      catch (x) { err.textContent = UI.errorText(x); err.hidden = false; go.disabled = false; }
    };
    d.onclose = () => { d.innerHTML = ''; done(result); };
    d.showModal();
  });

  UI.thumb = c => {
    const own = c.cover && (c.cover.image || c.cover.pic && `/pics/${c.cover.pic}`);
    if (own) return `<div class="pic"><img src="${esc(own)}" alt="" loading="lazy"></div>`;
    if (c.cover && c.cover.art && BRAWL.duo(c)) return BRAWL.art(c);
    const r = c.src.tall ? null : c.crop, z = r ? 1 / Math.min(r.w, r.h) : 1, at = c.cover && c.cover.t !== undefined ? c.cover.t : (c.from || 0) + 0.5;
    const look = r ? ` style="width:${z * 100}%;height:${z * 100}%;left:${50 - (r.x + r.w / 2) * z * 100}%;top:${50 - (r.y + r.h / 2) * z * 100}%"` : '';
    return `<div class="pic"${look}>${c.src.type === 'youtube' ? `<img src="https://i.ytimg.com/vi/${c.src.id}/hq${c.cover && c.cover.n || 'default'}.jpg" alt="" loading="lazy">` : `<video src="${esc(c.src.url)}#t=${at}" preload="metadata" muted playsinline tabindex="-1"></video>`}</div>`;
  };

  const shrink = async file => {
    let bmp;
    try { bmp = await createImageBitmap(file); } catch (e) { throw { code: 'picture' }; }
    const z = Math.min(1, 960 / bmp.width, 960 / bmp.height), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * z));
    c.height = Math.max(1, Math.round(bmp.height * z));
    const g = c.getContext('2d');
    g.fillStyle = '#111417';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(bmp, 0, 0, c.width, c.height);
    for (const q of [0.86, 0.7, 0.5]) { const url = c.toDataURL('image/jpeg', q); if (url.length < 500000) return url; }
    throw { code: 'picture' };
  };

  UI.picture = (clip, run) => new Promise(done => {
    const d = $('#ask'), from = clip.from || 0, len = (clip.to == null ? clip.duration || 0 : clip.to) - from;
    const list = clip.src.type === 'youtube' ? [null, { n: 1 }, { n: 2 }, { n: 3 }] : [null, ...(len > 1 ? [0.25, 0.5, 0.75].map(x => ({ t: Math.round((from + len * x) * 100) / 100 })) : [])];
    if (BRAWL.duo(clip)) list.unshift({ art: true });
    const same = (a, b) => JSON.stringify(a || null) === JSON.stringify(b || null);
    let pick = clip.cover || null, own = pick && (pick.pic || pick.image) ? pick : null, result;
    if (pick && !own && !list.some(x => same(x, pick))) list.push(pick);
    d.classList.add('wide');
    d.innerHTML = `<form><h2>${t('picTitle')}</h2><p>${t('picText')}</p><div class="picks"></div><input type="file" accept="image/*" hidden><p class="error" role="alert" hidden></p><div class="row end"><button type="button" class="btn btn-ghost" id="pcancel">${t('cancel')}</button><button class="btn btn-primary">${t('usePic')}</button></div></form>`;
    const form = d.querySelector('form'), box = d.querySelector('.picks'), file = d.querySelector('[type=file]'), err = d.querySelector('.error'), go = form.querySelector('.btn-primary');
    const draw = () => {
      const all = own ? [...list, own] : list;
      box.innerHTML = all.map((x, i) => `<button type="button" class="pick${same(x, pick) ? ' on' : ''}" aria-pressed="${same(x, pick)}" data-i="${i}" aria-label="${t('picture')} ${i + 1}"><span class="thumb${clip.src.tall ? ' tall' : ''}">${UI.thumb({ ...clip, cover: x })}</span></button>`).join('') + `<button type="button" class="pick mine" data-own>${UI.ic('add_photo_alternate')}<span>${t('ownPic')}</span></button>`;
      box.onclick = e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.own !== undefined) { file.click(); return; }
        pick = all[Number(b.dataset.i)];
        draw();
        box.querySelector(`[data-i="${b.dataset.i}"]`).focus();
      };
    };
    const take = async f => {
      err.hidden = true;
      try { own = pick = { image: await shrink(f) }; draw(); }
      catch (x) { err.textContent = UI.errorText(x); err.hidden = false; }
    };
    file.onchange = () => { if (file.files[0]) take(file.files[0]); file.value = ''; };
    d.onpaste = e => { const f = [...e.clipboardData.files].find(x => x.type.startsWith('image/')); if (f) { e.preventDefault(); take(f); } };
    d.querySelector('#pcancel').onclick = () => d.close();
    form.onsubmit = async e => {
      e.preventDefault();
      go.disabled = true;
      try { result = await run(pick); d.close(); }
      catch (x) { err.textContent = UI.errorText(x); err.hidden = false; go.disabled = false; }
    };
    d.onclose = () => { d.innerHTML = ''; d.onpaste = null; d.classList.remove('wide'); done(result); };
    draw();
    d.showModal();
  });

  UI.refs = marks => {
    const names = new Map(), out = new Map(), key = s => s.trim().toLowerCase();
    const list = marks.filter(m => m.name.trim()).sort((a, b) => a.start - b.start);
    for (const m of list) if (!names.has(key(m.name))) names.set(key(m.name), m);
    const seen = new Map();
    for (const m of list) {
      const k = key(m.name), n = (seen.get(k) || 0) + 1, name = n > 1 ? `${m.name.trim()} ${n}` : m.name.trim();
      seen.set(k, n);
      if (n > 1 && !names.has(key(name))) names.set(key(name), m);
      out.set(m.id, names.get(key(name)) === m && !name.includes('#') ? name : null);
    }
    return { find: s => names.get(key(s)), name: id => out.get(id) };
  };
  UI.rich = (text, marks, base = 0) => {
    const refs = UI.refs(marks), found = [], src = text.replace(/\u0001/g, '');
    let out = '', i = 0;
    while (i < src.length) {
      if (src[i] === '#') {
        const end = src.indexOf('#', i + 1), m = end > 0 && refs.find(src.slice(i + 1, end));
        if (m) { out += `\u0001${found.push(m) - 1}\u0001`; i = end + 1; continue; }
      }
      out += src[i++];
    }
    return esc(out).replace(/\*\*(?=[^\s*])([^\n]*?[^\s*])\*\*/g, '<strong>$1</strong>').replace(/\u0001(\d+)\u0001/g, (x, n) => {
      const m = found[n], one = m.end === null;
      return `<button type="button" class="mark inline ${one ? 'moment' : 'segment'}" data-m="${m.id}" title="${UI.fmt(m.start - base)}${one ? '' : ` - ${UI.fmt(m.end - base)}`}">${UI.ic(one ? 'location_on' : 'width')}<b>${esc(m.name)}</b></button>`;
    });
  };

  UI.players = clip => [0, 1].map(i => ({ weapons: [...(clip && clip.players && clip.players[i] ? clip.players[i].weapons : [])] }));
  UI.weapon = id => { const x = BRAWL.weapon(id); return x ? `<img src="${x.img}" alt="${esc(x.name)}" width="28" height="28">` : UI.ic('location_on'); };

  UI.fox = () => {
    const head = 'M100 58C140 58 172 80 170 112C168 136 130 160 100 174C70 160 32 136 30 112C28 80 60 58 100 58Z';
    return `<svg class="fox" viewBox="14 14 172 168" aria-hidden="true"><defs><clipPath id="foxhead"><path d="${head}"/></clipPath></defs><path d="M52 92C44 60 46 34 58 22C72 30 88 50 96 70Z" fill="#F28C28"/><path d="M148 92C156 60 154 34 142 22C128 30 112 50 104 70Z" fill="#F28C28"/><path d="M60 80C56 60 58 44 63 36C72 44 80 56 86 68Z" fill="#20252B"/><path d="M140 80C144 60 142 44 137 36C128 44 120 56 114 68Z" fill="#20252B"/><path d="${head}" fill="#F28C28"/><path clip-path="url(#foxhead)" d="M100 180C82 168 50 150 36 124C58 128 80 122 100 136C120 122 142 128 164 124C150 150 118 168 100 180Z" fill="#F5F3EF"/><path d="M67 110Q76 117 85 110M115 110Q124 117 133 110" stroke="#20252B" stroke-width="5" stroke-linecap="round" fill="none"/><ellipse cx="100" cy="163" rx="9" ry="6.5" fill="#20252B"/></svg>`;
  };
  return UI;
})();
