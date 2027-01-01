(() => {
  const { t, ic, esc, api } = UI;
  const main = document.querySelector('#main'), nav = document.querySelector('#nav');
  let state = { admin: false, ready: true, setup: false }, clips = [], leave = null, dirty = false, here = location.hash, search = '', picked = [], folded = false, serial = 0;
  const go = h => { if (location.hash === h) route(); else location.hash = h; };
  const refresh = async () => { [state, clips] = await Promise.all([api('GET', '/api/state'), api('GET', '/api/clips')]); };
  const counts = list => {
    const m = new Map();
    for (const x of list) { const k = x.toLowerCase(); m.set(k, { x: m.has(k) ? m.get(k).x : x, n: (m.has(k) ? m.get(k).n : 0) + 1 }); }
    return [...m.values()].sort((a, b) => b.n - a.n || a.x.localeCompare(b.x)).map(v => v.x);
  };

  function showNav(on) {
    const old = document.querySelector('#old');
    old.hidden = !state.admin || state.version === UI.version;
    old.innerHTML = old.hidden ? '' : `${ic('error')}<span>${t('outdated')}</span>`;
    nav.innerHTML = `<a href="#/" class="${on === 'home' ? 'on' : ''}">${ic('video_library')}<span>${t('clips')}</span></a><a href="#/brawlhalla" class="${on === 'brawl' ? 'on' : ''}" aria-label="${t('brawl')}">${ic('swords')}<span>${t('brawl')}</span></a><a href="#/settings" class="${on === 'settings' ? 'on' : ''}">${ic('settings')}<span>${t('settings')}</span></a>${state.admin && on !== 'new' ? `<a class="btn btn-primary" href="#/new" aria-label="${t('addClip')}">${ic('add')}<span>${t('addClip')}</span></a>` : ''}`;
  }

  function login() {
    if (state.setup) return UI.dialog({ title: t('setupTitle'), text: t('setupText'), fields: [{ label: t('password'), auto: 'new-password', hint: t('eight') }], ok: t('save'), run: p => api('POST', '/api/setup', { password: p }) });
    if (!state.ready) { UI.toast(t('notReady'), true); return Promise.resolve(false); }
    return UI.dialog({ title: t('adminLogin'), fields: [{ label: t('password'), auto: 'current-password' }], ok: t('signIn'), run: p => api('POST', '/api/login', { password: p }) });
  }
  async function signIn() {
    if (!await login()) return;
    await refresh();
    UI.toast(t('signedIn'));
    route();
  }

  function card(c) {
    const len = (c.to == null ? c.duration : c.to) - (c.from || 0);
    return `<div class="cell"><a class="clip" href="#/clip/${c.id}"><div class="thumb${c.src.tall ? ' tall' : ''}">${UI.thumb(c)}${len > 0 ? `<span class="len">${UI.short(Math.round(len))}</span>` : ''}</div><div class="meta"><h2>${esc(c.title)}</h2>${c.tags.length ? `<div class="tags">${c.tags.slice(0, 4).map(x => `<span class="tag">${esc(x)}</span>`).join('')}</div>` : ''}</div></a>${state.admin ? `<button class="btn btn-icon repic" data-pic="${c.id}" title="${t('changePic')}" aria-label="${t('changePic')} ${esc(c.title)}">${ic('image')}</button>` : ''}</div>`;
  }
  const empty = (title, text, action) => `<div class="empty">${UI.fox()}<h1>${title}</h1><p>${text}</p>${action}</div>`;

  const pictures = (grid, draw) => {
    grid.onclick = async e => {
      const b = e.target.closest('[data-pic]'), clip = b && clips.find(c => c.id === b.dataset.pic);
      if (!clip) return;
      const done = await UI.picture(clip, cover => api('PUT', `/api/clips/${clip.id}/cover`, { cover }));
      if (!done || !grid.isConnected) return;
      clips = clips.map(c => c.id === done.id ? done : c);
      draw();
      UI.toast(t('picSaved'));
      const again = grid.querySelector(`[data-pic="${done.id}"]`);
      if (again) again.focus();
    };
  };

  const fill = (grid, list) => {
    if (grid.watcher) grid.watcher.disconnect();
    grid.innerHTML = '<div class="grid"></div><div class="more"></div>';
    const box = grid.firstChild, more = grid.lastChild;
    let n = 0;
    const next = () => { box.insertAdjacentHTML('beforeend', list.slice(n, n += 24).map(card).join('')); if (n >= list.length) { grid.watcher.disconnect(); more.remove(); } };
    grid.watcher = new IntersectionObserver(x => { if (x.some(y => y.isIntersecting)) { next(); if (more.isConnected) { grid.watcher.unobserve(more); grid.watcher.observe(more); } } }, { rootMargin: '600px' });
    grid.watcher.observe(more);
    next();
  };

  function brawlView(p) {
    const own = clips.filter(BRAWL.about), team = own.filter(BRAWL.team), solo = own.filter(c => !BRAWL.team(c));
    const sub = p[0] === 'clips' ? 'clips' : p[0] ? 'combos' : '', open = p.slice(p[0] === 'combos' || p[0] === 'clips' ? 1 : 0);
    const shown = { combos: team, clips: solo }, label = { combos: t('brawlCombos'), clips: t('brawlClips') };
    if (!sub) {
      main.innerHTML = `<div class="brawl"><div class="brawl-head"><h1>${t('brawl')}</h1></div><div class="doors">${Object.keys(shown).map(k => `<a class="door" href="#/brawlhalla/${k}">${ic(k === 'combos' ? 'swords' : 'video_library')}<span><b>${label[k]}</b><small>${t(k === 'combos' ? 'brawlCombosText' : 'brawlClipsText')}</small></span><i>${shown[k].length}</i></a>`).join('')}</div></div>`;
      return '';
    }
    const list = shown[sub], todo = list.filter(c => !BRAWL.done(c)), bare = open[0] === 'untagged', path = `#/brawlhalla/${sub}`, filter = sub === 'combos' && !bare;
    main.innerHTML = `<div class="brawl"><div class="brawl-head"><h1>${t('brawl')}</h1></div><div class="brawl-bar"><nav class="seg" aria-label="${t('brawl')}">${Object.keys(shown).map(k => `<a href="#/brawlhalla/${k}" class="${k === sub ? 'on' : ''}"${k === sub ? ' aria-current="page"' : ''}>${label[k]}</a>`).join('')}</nav><nav class="seg" aria-label="${label[sub]}"><a href="${path}" class="${bare ? '' : 'on'}"${bare ? '' : ' aria-current="page"'}>${t('all')}<b>${list.length}</b></a><a href="${path}/untagged" class="${bare ? 'on' : ''}"${bare ? ' aria-current="page"' : ''}>${t('untagged')}<b>${todo.length}</b></a></nav></div>${bare ? `<p class="brawl-note">${t('untaggedText')}</p>` : ''}${filter ? '<div id="picker"></div>' : ''}<div id="grid"></div></div>`;
    const grid = main.querySelector('#grid');
    if (!filter) {
      const draw = () => {
        const now = (bare ? todo : list).map(c => clips.find(x => x.id === c.id));
        if (now.length) fill(grid, now);
        else grid.innerHTML = empty(t(bare ? 'untaggedNone' : 'brawlClipsNone'), t(bare ? 'untaggedNoneText' : 'brawlClipsNoneText'), '');
      };
      pictures(grid, draw);
      draw();
      return bare ? t('untagged') : label[sub];
    }

    let picks = [];
    for (const x of open.slice(0, 2).map(BRAWL.find)) if (x && picks.length < 2 && !picks.includes(x) && (!picks[0] || !picks[0].weapons === !x.weapons)) picks.push(x);
    let kind = picks[0] && picks[0].weapons ? 'legends' : 'weapons';
    const ids = new Set(team.map(c => c.id)), found = want => clips.filter(c => ids.has(c.id) && BRAWL.fits(c, want));
    const others = x => picks.filter(y => y !== x && !y.weapons === !x.weapons).slice(0, 1);
    const picker = main.querySelector('#picker');
    picker.innerHTML = `<div class="card picker"><div class="chosen"></div><div class="picktools"><div class="seg">${BRAWL.groups.map(([k]) => `<button type="button" data-kind="${k}">${t(k)}</button>`).join('')}</div><button type="button" class="btn btn-ghost" id="fold"></button></div>${BRAWL.groups.map(([k, items]) => `<div class="icongrid mini" data-group="${k}">${items.map(x => `<button type="button" class="icon" data-id="${x.id}" title="${esc(x.name)}"><img src="${x.img}" alt="" width="48" height="48" decoding="async"><b class="count"></b></button>`).join('')}</div>`).join('')}</div>`;
    const chosen = picker.querySelector('.chosen'), fold = picker.querySelector('#fold'), icons = [...picker.querySelectorAll('.icon')].map(el => ({ el, x: BRAWL.find(el.dataset.id), n: el.querySelector('.count') }));
    const results = () => {
      const now = found(picks);
      if (now.length) fill(grid, now);
      else grid.innerHTML = team.length ? empty(t('brawlNone', { x: picks.map(x => esc(x.name)).join(' + ') }), t('brawlNoneText'), '') : empty(t('brawlCombosNone'), t('brawlCombosNoneText'), '');
    };
    const draw = () => {
      const legend = picks[0] ? !!picks[0].weapons : kind === 'legends';
      chosen.innerHTML = picks.map(x => `<button type="button" class="chose" data-id="${x.id}" aria-label="${t('remove')} ${esc(x.name)}"><img src="${x.img}" alt="" width="56" height="56"><span><b>${esc(x.name)}</b>${x.weapons ? `<small>${x.weapons.map(w => BRAWL.weapon(w).name).join(', ')}</small>` : ''}</span>${ic('close')}</button>`).join('') + (picks.length < 2 ? `<span class="chose none">${ic('add')}<span>${t(picks.length ? legend ? 'brawlMoreLegend' : 'brawlMoreWeapon' : 'brawlText')}</span></span>` : '') + `<p>${t('clipCount', { x: found(picks).length })}</p>`;
      fold.textContent = t(folded ? 'showIcons' : 'hideIcons');
      fold.setAttribute('aria-expanded', !folded);
      for (const b of picker.querySelectorAll('[data-kind]')) { const on = b.dataset.kind === kind; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
      for (const g of picker.querySelectorAll('[data-group]')) g.hidden = folded || g.dataset.group !== kind;
      for (const { el, x, n } of icons) {
        if (!x.weapons !== (kind === 'weapons')) continue;
        const on = picks.includes(x), many = on ? 0 : found([...others(x), x]).length;
        el.classList.toggle('on', on);
        el.setAttribute('aria-pressed', on);
        el.setAttribute('aria-label', many ? `${x.name}, ${t('clipCount', { x: many })}` : x.name);
        n.textContent = many || '';
        n.hidden = !many;
      }
    };
    pictures(grid, results);
    picker.onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.id === 'fold') { folded = !folded; draw(); return; }
      if (b.dataset.kind) { kind = b.dataset.kind; folded = false; draw(); return; }
      const x = BRAWL.find(b.dataset.id);
      if (picks.includes(x)) picks = picks.filter(y => y !== x);
      else { picks = [...others(x), x]; kind = x.weapons ? 'legends' : 'weapons'; }
      here = [path, ...picks.map(y => y.id)].join('/');
      history.pushState(null, '', here);
      document.title = `${picks.map(y => y.name).join(' + ') || label[sub]} | Framepeg`;
      draw();
      if (!b.isConnected) { const again = picker.querySelector(`.icon[data-id="${x.id}"]`); (folded ? fold : again).focus({ preventScroll: true }); }
      results();
    };
    draw();
    results();
    return picks.map(x => x.name).join(' + ') || label[sub];
  }

  function homeView() {
    if (!clips.length) {
      main.innerHTML = empty(t('noClips'), t(state.admin ? 'noClipsAdmin' : state.setup ? 'noClipsSetup' : 'noClipsText'), state.admin ? `<a class="btn btn-primary btn-lg" href="#/new">${ic('add')}${t('addClip')}</a>` : state.setup ? `<button class="btn btn-primary btn-lg" id="setup">${t('setupTitle')}</button>` : '');
      const b = main.querySelector('#setup');
      if (b) b.onclick = signIn;
      return;
    }
    const tags = counts(clips.flatMap(c => c.tags));
    main.innerHTML = `<div class="filters"><label class="search">${ic('search')}<input class="input" type="search" id="q" value="${esc(search)}" placeholder="${t('search')}" aria-label="${t('search')}"></label><div class="tags" id="tags"></div></div><div id="grid"></div>`;
    const list = main.querySelector('#tags'), grid = main.querySelector('#grid');
    const draw = () => {
      const has = (c, x) => c.tags.some(y => y.toLowerCase() === x.toLowerCase()), on = x => picked.some(y => y.toLowerCase() === x.toLowerCase());
      const base = clips.filter(c => picked.every(x => has(c, x)));
      list.innerHTML = tags.length ? `<button class="tag${picked.length ? '' : ' on'}" aria-pressed="${!picked.length}" data-t="">${t('all')}</button>` + tags.map(x => `<button class="tag${on(x) ? ' on' : ''}" aria-pressed="${on(x)}" data-t="${esc(x)}" ${on(x) || base.some(c => has(c, x)) ? '' : 'disabled'}>${esc(x)}${on(x) ? ic('close') : ''}</button>`).join('') : '';
      const words = search.toLowerCase().split(/\s+/).filter(Boolean);
      const found = base.filter(c => words.every(w => [c.title, ...c.tags, ...c.marks.map(m => m.name)].join('\n').toLowerCase().includes(w)));
      grid.innerHTML = found.length ? `<div class="grid">${found.map(card).join('')}</div>` : empty(t('noMatch'), t('noMatchText'), `<button class="btn btn-outline" id="clear">${t('clear')}</button>`);
      const b = grid.querySelector('#clear');
      if (b) b.onclick = () => { search = ''; picked = []; here = '#/'; history.replaceState(null, '', here); homeView(); };
    };
    pictures(grid, draw);
    main.querySelector('#q').oninput = e => { search = e.target.value; draw(); };
    list.onclick = e => {
      const b = e.target.closest('[data-t]');
      if (!b) return;
      const x = b.dataset.t, i = picked.findIndex(y => y.toLowerCase() === x.toLowerCase());
      if (!x) picked = []; else if (i < 0) picked.push(x); else picked.splice(i, 1);
      here = picked.length ? `#/tag/${picked.map(encodeURIComponent).join('/')}` : '#/';
      history.replaceState(null, '', here);
      draw();
      const again = [...list.querySelectorAll('[data-t]')].find(y => y.dataset.t === x);
      if (again) again.focus();
    };
    draw();
  }

  function settingsView() {
    const seg = (key, items) => `<div class="seg" data-k="${key}">${items.map(([v, label]) => `<button class="${UI[key] === v ? 'on' : ''}" aria-pressed="${UI[key] === v}" data-v="${v}">${label}</button>`).join('')}</div>`;
    main.innerHTML = `<div class="page"><h1>${t('settings')}</h1><div class="card"><div class="setting"><b>${t('language')}</b>${seg('lang', [['en', 'English'], ['fr', 'Français']])}</div><div class="setting"><b>${t('theme')}</b>${seg('theme', [['light', t('light')], ['system', t('system')], ['dark', t('dark')]])}</div><div class="setting"><div><b>${t('admin')}</b><small>${t(state.admin ? 'signedIn' : 'adminText')}</small></div><div class="row">${state.admin ? `<button class="btn btn-outline" id="pass">${t('changePass')}</button><button class="btn btn-outline" id="out">${t('signOut')}</button>` : `<button class="btn btn-outline" id="in">${ic('lock')}${t(state.setup ? 'setupTitle' : 'signIn')}</button>`}</div></div></div>
<div class="card about"><img src="assets/icon.svg" alt="" width="72" height="72"><h2>Framepeg</h2><p class="ver">${t('version', { x: UI.version })}</p><p>${t('about')}</p><a class="nova-link" href="https://novafox.fr" target="_blank" rel="noopener"><img src="assets/nova.svg" alt="" width="36" height="36"><span><b>NovaFox</b><small>${t('novaText')}</small></span></a></div></div>`;
    for (const s of main.querySelectorAll('.seg')) s.onclick = e => { const b = e.target.closest('[data-v]'); if (b) { UI.setPrefs({ [s.dataset.k]: b.dataset.v }); route(); } };
    const on = (sel, f) => { const b = main.querySelector(sel); if (b) b.onclick = f; };
    on('#in', signIn);
    on('#out', async () => { try { await api('POST', '/api/logout', {}); await refresh(); UI.toast(t('signedOut')); route(); } catch (e) { UI.toast(UI.errorText(e), true); } });
    on('#pass', async () => {
      if (await UI.dialog({ title: t('changePass'), text: t('changePassText'), fields: [{ label: t('current'), auto: 'current-password' }, { label: t('next'), auto: 'new-password', hint: t('eight') }], ok: t('save'), run: (current, next) => api('POST', '/api/password', { current, next }) })) UI.toast(t('passChanged'));
    });
  }

  async function route() {
    const mine = ++serial;
    if (leave) { leave(); leave = null; }
    const p = location.hash.replace(/^#\/?/, '').split('/');
    let name = 'Framepeg';
    here = location.hash;
    main.className = '';
    if (p[0] === 'clip' || p[0] === 'edit') {
      showNav('');
      const clip = clips.find(c => c.id === p[1]);
      if (!clip) main.innerHTML = empty(t('gone'), '', `<a class="btn btn-primary" href="#/">${t('back')}</a>`);
      else if (p[0] === 'clip') { leave = watchView(main, clip, p[2], state.admin); name = `${clip.title} | Framepeg`; }
      else edit(clip);
    } else if (p[0] === 'new') { showNav('new'); edit(null); }
    else if (p[0] === 'brawlhalla') {
      showNav('brawl');
      name = `${brawlView(p.slice(1).filter(Boolean)) || 'Brawlhalla'} | Framepeg`;
    } else if (p[0] === 'settings') { showNav('settings'); settingsView(); }
    else {
      try { picked = p[0] === 'tag' ? p.slice(1).filter(Boolean).map(decodeURIComponent) : []; } catch (e) { picked = []; }
      showNav('home');
      homeView();
    }
    document.title = name;
    if (mine === serial) window.scrollTo(0, 0);
  }

  function edit(clip) {
    if (!state.admin) {
      main.innerHTML = empty(t('adminLogin'), t('adminText'), `<button class="btn btn-primary" id="in">${ic('lock')}${t(state.setup ? 'setupTitle' : 'signIn')}</button>`);
      main.querySelector('#in').onclick = signIn;
      return;
    }
    leave = editorView(main, clip, {
      tags: counts(clips.flatMap(c => c.tags)),
      names: counts(clips.flatMap(c => c.marks.filter(m => !m.player).map(m => m.name))),
      dirty: v => { dirty = v; },
      login: async () => { state = await api('GET', '/api/state'); if (await login()) { state.admin = true; UI.toast(t('signedIn')); } },
      saved: async c => { clips = clip ? clips.map(x => x.id === c.id ? c : x) : [c, ...clips]; UI.toast(t('saved')); go(`#/clip/${c.id}`); },
      deleted: () => { clips = clips.filter(x => x.id !== clip.id); UI.toast(t('deleted')); go('#/'); }
    });
  }

  window.addEventListener('hashchange', async () => {
    if (!dirty) return route();
    const target = location.hash;
    if (target === here) return;
    history.replaceState(null, '', here || '#/');
    if (document.querySelector('#ask').open) return;
    if (await UI.dialog({ title: t('leaveTitle'), text: t('leaveText'), ok: t('leave'), cancel: t('stay'), danger: true })) { dirty = false; go(target); }
  });
  window.addEventListener('beforeunload', e => { if (dirty) e.preventDefault(); });

  refresh().then(route, () => { showNav(''); main.innerHTML = empty(t('e_net'), '', ''); });
})();
