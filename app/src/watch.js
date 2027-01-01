window.Stage = (() => {
  const { t, ic, esc, fmt } = UI;
  let loud = 1;
  try { const v = Number(localStorage.getItem('framepeg.volume') || 1); if (v > 0 && v <= 1) loud = v; } catch (e) {}
  const limit = (v, a, b) => Math.max(a, Math.min(b, v));

  return (root, src, opts) => {
    const base = opts.from || 0;
    let marks = [], loop = false, muted = false, silent = !!opts.silent, active = null, dead = false, raf = 0, ready = false, stopped = false, duration = opts.duration || 0, tall = !!src.tall, crop = opts.crop || null, range = opts.range || null;
    const btn = (cls, icon, label, extra = '') => `<button type="button" class="btn btn-outline btn-icon ${cls}" title="${t(label)}" aria-label="${t(label)}" ${extra}>${icon ? ic(icon) : ''}</button>`;
    root.innerHTML = `<div class="screen"><div class="video"></div><div class="layer"></div>${opts.edit ? `<div class="cropper" hidden><div class="rect" tabindex="0" aria-label="${t('zoom')}">${['nw', 'ne', 'sw', 'se'].map(c => `<i data-c="${c}"></i>`).join('')}</div></div>` : ''}<div class="cover"><span class="spin"></span><span>${t('loading')}</span></div></div>
<div class="track"><div class="pins"></div><div class="lanes"></div>${range ? '<div class="off a"></div><div class="off b"></div>' : ''}<i class="head"></i>${range ? `<button type="button" class="grip a" data-g="from" title="${t('clipStart')}" aria-label="${t('clipStart')}"></button><button type="button" class="grip b" data-g="to" title="${t('clipEnd')}" aria-label="${t('clipEnd')}"></button>` : ''}</div>
<div class="bar"><div class="steps">${btn('', 'chevron_left', 'frameBack', 'data-s="-1"')}${btn('', '', 'play', 'data-s="0"')}${btn('', 'chevron_right', 'frameNext', 'data-s="1"')}<span class="clock"></span></div>
<div class="speed"><label>${ic('speed')}<span>${t('speed')}</span><input type="range" class="slider" id="speed" step="0.05" value="1"></label><button type="button" class="btn btn-outline rate" title="${t('normal')}" aria-label="${t('normal')}">1x</button></div>
<div class="steps">${opts.edit ? '' : btn('loop', 'repeat', 'loop', 'aria-pressed="false"')}<span class="loud"${silent ? ' hidden' : ''}>${btn('mute', '', 'mute')}<input type="range" class="slider vol" min="0" max="1" step="0.05" aria-label="${t('volume')}"></span>${document.fullscreenEnabled ? btn('full', 'fullscreen', 'fullscreen') : ''}</div></div>`;
    const q = s => root.querySelector(s);
    const screen = q('.screen'), video = q('.video'), layer = q('.layer'), cover = q('.cover'), track = q('.track'), head = q('.head'), clock = q('.clock'), speed = q('#speed'), vol = q('.vol'), rate = q('.rate'), loopBtn = q('.loop'), muteBtn = q('.mute'), fullBtn = q('.full'), playBtn = q('[data-s="0"]'), cropper = q('.cropper'), rect = q('.rect');
    const end = () => opts.to == null ? duration : Math.min(opts.to, duration || opts.to);
    const length = () => Math.max(0, end() - base);

    const fill = el => el.style.setProperty('--fill', `${(el.value - el.min) / (el.max - el.min) * 100}%`);
    const showRate = r => {
      speed.value = r;
      rate.textContent = `${Math.round(r * 100) / 100}x`;
      fill(speed);
      rate.classList.toggle('on', Math.abs(r - 1) > 0.001);
    };
    const showPlay = () => {
      const on = player.playing();
      playBtn.innerHTML = ic(on ? 'pause' : 'play_arrow');
      playBtn.title = t(on ? 'pause' : 'play');
      playBtn.setAttribute('aria-label', playBtn.title);
      layer.classList.toggle('live', src.type === 'file' || player.started());
      layer.innerHTML = src.type === 'file' && !player.started() ? `<span>${ic('play_arrow')}</span>` : '';
    };
    const showVolume = () => {
      vol.value = muted ? 0 : loud;
      fill(vol);
      muteBtn.innerHTML = ic(muted ? 'volume_off' : 'volume_up');
      muteBtn.title = t(muted ? 'unmute' : 'mute');
      muteBtn.setAttribute('aria-label', muteBtn.title);
      player.volume(muted || silent ? 0 : loud);
    };
    const shape = () => {
      const c = !opts.edit && crop || { x: 0, y: 0, w: 1, h: 1 };
      screen.style.setProperty('--ar', (tall ? 9 / 16 : 16 / 9) * c.w / c.h);
      video.style.cssText = `left:${-c.x / c.w * 100}%;top:${-c.y / c.h * 100}%;width:${100 / c.w}%;height:${100 / c.h}%`;
      if (!cropper) return;
      cropper.hidden = !crop;
      if (crop) rect.style.cssText = `left:${crop.x * 100}%;top:${crop.y * 100}%;width:${crop.w * 100}%;height:${crop.h * 100}%`;
    };

    const player = Player(video, src, {
      ready(high) {
        ready = true;
        cover.hidden = true;
        if (high) { tall = true; shape(); }
        duration = player.duration() || duration;
        draw();
        showPlay();
        if (opts.ready) opts.ready(high);
      },
      state: showPlay,
      rate: showRate,
      error(code) {
        cover.hidden = false;
        cover.classList.add('failed');
        cover.innerHTML = `${ic('error')}<span>${t(code)}</span>`;
      }
    }, opts.at === undefined ? base : opts.at);
    speed.min = player.min;
    speed.max = player.max;
    showRate(1);
    showPlay();
    showVolume();
    shape();

    function draw() {
      const len = length(), at = s => limit((s - base) / len * 100, 0, 100), lanes = [];
      const segs = marks.filter(m => m.end !== null).map(m => {
        let i = lanes.findIndex(e => e <= m.start);
        if (i < 0) i = lanes.length;
        lanes[i] = m.end;
        return { m, i };
      });
      track.style.setProperty('--lanes', Math.max(1, lanes.length));
      q('.lanes').innerHTML = len ? segs.map(({ m, i }) => `<button type="button" tabindex="-1" data-m="${m.id}" title="${esc(m.name)}" style="left:${at(m.start)}%;width:${Math.max(0, at(m.end) - at(m.start))}%;top:${i * 14}px"></button>`).join('') : '';
      q('.pins').innerHTML = len ? marks.filter(m => m.end === null).map(m => `<button type="button" tabindex="-1" data-m="${m.id}" ${m.player === 2 ? 'class="two" ' : ''}title="${esc(m.player ? `${t('player', { x: m.player })}: ${m.name}` : m.name)}" style="left:${at(m.start)}%"></button>`).join('') : '';
      if (!range) return;
      const a = len ? at(range.from) : 0, b = len && range.to !== null ? at(range.to) : 100;
      q('.off.a').style.width = `${a}%`;
      q('.off.b').style.width = `${100 - b}%`;
      q('.grip.a').style.left = `${a}%`;
      q('.grip.b').style.left = `${b}%`;
    }

    const now = () => stopped ? end() : limit(player.time(), base, end() || Infinity);
    const seek = s => { stopped = false; player[opts.edit ? 'peek' : 'seek'](limit(s, base, end() || Infinity)); };

    function tick() {
      if (dead) return;
      raf = requestAnimationFrame(tick);
      if (!ready) return;
      const d = player.duration();
      if (d && Math.abs(d - duration) > 0.05) { duration = d; draw(); }
      const real = player.time(), over = end();
      if (active && (real < active.start - 0.7 || real > (active.end === null ? active.start : active.end) + 1.2)) active = null;
      const seg = active && active.end !== null ? active : null;
      if (loop && seg && real >= seg.end - 0.02) seek(seg.start);
      else if (!stopped && (player.ended() || (opts.to != null && over && real >= over - 0.02 && player.started()))) {
        if (loop) { seek(base); player.play(); } else { stopped = true; if (!player.ended()) player.pause(); }
      }
      const s = now(), len = length();
      head.style.left = len ? `${Math.min(100, (s - base) / len * 100)}%` : '0';
      const line = `${fmt(s - base)} / ${fmt(len)}`;
      if (clock.textContent !== line) clock.textContent = line;
      if (opts.tick) opts.tick(s);
    }

    const stage = {
      player,
      ready: () => ready,
      duration: () => duration,
      now,
      setMarks(list) { marks = [...list].sort((a, b) => a.start - b.start); draw(); },
      setRange(r) { range = r; draw(); },
      setSilent(v) { silent = v; q('.loud').hidden = v; showVolume(); },
      setCrop(c) { crop = c; shape(); },
      seek,
      go(m) {
        if (!ready) return;
        active = m;
        seek(m.start);
        player.play();
      },
      async step(n) {
        const s = stopped ? end() : await player.hold();
        seek(s + n / 30);
      },
      toggle() {
        if (!ready) return;
        if (player.playing()) { player.pause(); return; }
        if (stopped || player.ended()) seek(base);
        player.play();
      },
      destroy() { dead = true; cancelAnimationFrame(raf); document.removeEventListener('keydown', keys); document.removeEventListener('fullscreenchange', showFull); player.destroy(); }
    };

    const drag = (el, begin) => el.addEventListener('pointerdown', e => {
      if (e.button) return;
      const move = begin(e);
      if (!move) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      const stop = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', stop); el.removeEventListener('pointercancel', stop); if (move.done) move.done(); };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', stop);
      el.addEventListener('pointercancel', stop);
    });

    track.addEventListener('click', e => {
      const b = e.target.closest('[data-m]');
      if (b) { const m = marks.find(x => x.id === b.dataset.m); if (opts.pick) opts.pick(m); else stage.go(m); }
    });
    drag(track, e => {
      if (!ready || e.target.closest('[data-m], .grip')) return null;
      const r = track.getBoundingClientRect();
      let sent = 0, spot = 0;
      const move = x => {
        spot = base + limit((x.clientX - r.left) / r.width, 0, 1) * length();
        active = null;
        if (performance.now() - sent > 150) { sent = performance.now(); seek(spot); }
      };
      move.done = () => seek(spot);
      move(e);
      return move;
    });
    if (range) for (const g of root.querySelectorAll('.grip')) {
      const k = g.dataset.g;
      const set = v => {
        if (!duration) return null;
        const s = Math.round((k === 'from' ? limit(v, 0, (range.to === null ? duration : range.to) - 0.1) : limit(v, range.from + 0.1, duration)) * 100) / 100;
        range = { ...range, [k]: k === 'to' && s >= duration - 0.02 ? null : s };
        draw();
        opts.onRange(range);
        return s;
      };
      drag(g, () => {
        if (!ready) return null;
        player.pause();
        const r = track.getBoundingClientRect();
        let sent = 0, spot = null;
        const move = x => {
          spot = set((x.clientX - r.left) / r.width * duration);
          if (performance.now() - sent > 150) { sent = performance.now(); seek(spot); }
        };
        move.done = () => { g.focus(); if (spot !== null) seek(spot); };
        return move;
      });
      g.addEventListener('keydown', e => {
        const n = { ArrowLeft: -0.1, ArrowRight: 0.1 }[e.key];
        if (!n || !ready) return;
        e.preventDefault();
        seek(set((k === 'to' && range.to === null ? duration : range[k]) + n));
      });
    }
    if (cropper) {
      const put = c => { crop = c; shape(); opts.onCrop(c); };
      drag(rect, e => {
        const box = cropper.getBoundingClientRect(), c = { ...crop }, corner = e.target.dataset.c, x0 = e.clientX, y0 = e.clientY;
        let moved = false;
        const move = x => {
          const dx = (x.clientX - x0) / box.width, dy = (x.clientY - y0) / box.height;
          if (Math.abs(x.clientX - x0) + Math.abs(x.clientY - y0) > 3) moved = true;
          if (!moved) return;
          if (!corner) { put({ ...c, x: limit(c.x + dx, 0, 1 - c.w), y: limit(c.y + dy, 0, 1 - c.h) }); return; }
          let l = c.x, r = c.x + c.w, u = c.y, d = c.y + c.h;
          if (corner[1] === 'w') l = limit(l + dx, 0, r - 0.1); else r = limit(r + dx, l + 0.1, 1);
          if (corner[0] === 'n') u = limit(u + dy, 0, d - 0.1); else d = limit(d + dy, u + 0.1, 1);
          put({ x: l, y: u, w: r - l, h: d - u });
        };
        move.done = () => { if (!moved && !corner) stage.toggle(); };
        return move;
      });
      rect.addEventListener('keydown', e => {
        const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (!d) return;
        e.preventDefault();
        e.stopPropagation();
        put({ ...crop, x: limit(crop.x + d[0] / 100, 0, 1 - crop.w), y: limit(crop.y + d[1] / 100, 0, 1 - crop.h) });
      });
    }

    const full = () => { if (document.fullscreenElement) document.exitFullscreen(); else if (document.fullscreenEnabled) (opts.full || root).requestFullscreen().catch(() => {}); };
    const showFull = () => { if (fullBtn) { const on = document.fullscreenElement === (opts.full || root); fullBtn.innerHTML = ic(on ? 'fullscreen_exit' : 'fullscreen'); fullBtn.title = t(on ? 'fullscreenExit' : 'fullscreen'); fullBtn.setAttribute('aria-label', fullBtn.title); } };
    document.addEventListener('fullscreenchange', showFull);
    if (fullBtn) fullBtn.addEventListener('click', full);
    layer.addEventListener('click', () => stage.toggle());
    layer.addEventListener('dblclick', full);
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-s]');
      if (!b || !ready) return;
      const n = Number(b.dataset.s);
      if (n) stage.step(n); else stage.toggle();
    });
    speed.addEventListener('input', () => { showRate(Number(speed.value)); player.setRate(Number(speed.value)); });
    rate.addEventListener('click', () => { showRate(1); player.setRate(1); });
    vol.addEventListener('input', () => {
      const v = Number(vol.value);
      muted = !v;
      if (v) { loud = v; try { localStorage.setItem('framepeg.volume', v); } catch (e) {} }
      showVolume();
    });
    muteBtn.addEventListener('click', () => { muted = !muted; showVolume(); });
    if (loopBtn) loopBtn.addEventListener('click', () => {
      loop = !loop;
      if (loop && !active) { const s = now(); active = marks.find(m => m.end !== null && s >= m.start && s < m.end) || null; }
      loopBtn.classList.toggle('on', loop);
      loopBtn.setAttribute('aria-pressed', loop);
    });
    const keys = e => {
      if (!ready || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input:not([type=range]), textarea, button, a, dialog')) return;
      const act = { ' ': () => stage.toggle(), k: () => stage.toggle(), f: full, ',': () => stage.step(-1), '.': () => stage.step(1) }[e.key];
      if (act) { e.preventDefault(); act(); return; }
      if (e.target.type === 'range') return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); seek(now() + (e.key === 'ArrowLeft' ? -2 : 2)); }
    };
    document.addEventListener('keydown', keys);
    tick();
    return stage;
  };
})();

window.watchView = (root, clip, markId, admin) => {
  const { t, ic, esc } = UI, base = clip.from || 0;
  const players = UI.players(clip), free = clip.marks.filter(m => !m.player), moves = clip.marks.filter(m => m.player), duo = moves.length || players.some(p => p.weapons.length);
  const panel = n => {
    const own = moves.filter(m => m.player === n), used = players[n - 1].weapons;
    return `<section class="player p${n}" aria-label="${t('player', { x: n })}"><div class="who"><h2>${t('player', { x: n })}</h2>${used.length ? `<div class="arms">${used.map(w => { const x = BRAWL.weapon(w); return x ? `<span title="${esc(x.name)}">${UI.weapon(w)}</span>` : ''; }).join('')}</div>` : ''}</div>${own.length ? `<ol>${own.map(m => `<li><button type="button" class="mark move" data-m="${m.id}">${UI.weapon(m.weapon)}<b>${esc(m.name)}</b><span>${UI.fmt(m.start - base)}</span></button></li>`).join('')}</ol>` : ''}</section>`;
  };
  root.classList.toggle('wide', !!duo);
  root.innerHTML = `<div class="watch"><div class="info"><div class="grow"><h1>${esc(clip.title)}</h1>${clip.tags.length ? `<div class="tags">${clip.tags.map(x => `<a class="tag" href="#/tag/${encodeURIComponent(x)}">${esc(x)}</a>`).join('')}</div>` : ''}</div><div class="row"><button class="btn btn-outline" id="share">${ic('link')}${t('share')}</button>${admin ? `<a class="btn btn-outline" href="#/edit/${clip.id}">${ic('edit')}${t('edit')}</a>` : ''}</div></div>${duo ? `<div class="duo"><div class="stage"></div>${panel(1)}${panel(2)}</div>` : '<div class="stage"></div>'}${clip.text ? `<div class="desc">${UI.rich(clip.text, free, base)}</div>` : ''}</div>`;
  const chips = [...root.querySelectorAll('.desc .mark, .move')], shown = clip.marks.filter(m => chips.some(c => c.dataset.m === m.id)), first = shown.find(m => m.id === markId);
  const until = m => { const next = m.player && moves.find(x => x.player === m.player && x.start > m.start); return Math.min(m.start + 1, next ? next.start : Infinity) - 0.05; };
  let lit = '';
  const stage = Stage(root.querySelector('.stage'), clip.src, {
    duration: clip.duration, from: base, to: clip.to, crop: clip.crop, silent: clip.silent, full: root.querySelector('.duo'),
    at: first ? first.start : undefined,
    pick: m => pick(m),
    tick(now) {
      const on = shown.filter(m => m.end === null ? now >= m.start - 0.05 && now < (m.player ? until(m) : m.start + 1) : now >= m.start - 0.05 && now < m.end).map(m => m.id);
      if (on.join() === lit) return;
      lit = on.join();
      for (const c of chips) c.classList.toggle('on', on.includes(c.dataset.m));
    }
  });
  stage.setMarks(shown);
  const pick = m => { stage.go(m); if (root.querySelector('.screen').getBoundingClientRect().top < 0) window.scrollTo({ top: 0, behavior: 'smooth' }); history.replaceState(null, '', `#/clip/${clip.id}/${m.id}`); };
  for (const c of chips) c.onclick = () => pick(shown.find(m => m.id === c.dataset.m));
  root.querySelector('#share').onclick = async () => {
    try { await navigator.clipboard.writeText(location.href); UI.toast(t('copied')); } catch (e) { UI.toast(t('copyFail'), true); }
  };
  return () => stage.destroy();
};
