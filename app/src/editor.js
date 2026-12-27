window.editorView = (root, clip, ctx) => {
  const { t, ic, esc, fmt } = UI;
  let src = clip ? clip.src : null, link = clip ? (src.type === 'youtube' ? `https://www.youtube.com/${src.tall ? 'shorts/' : 'watch?v='}${src.id}` : src.url) : '';
  let tags = clip ? [...clip.tags] : [], marks = clip ? clip.marks.map(m => ({ ...m })) : [], stage = null, open = null, tall = !!(src && src.tall), known = clip ? clip.duration : 0, gone = false;
  let range = { from: clip && clip.from || 0, to: clip && clip.to != null ? clip.to : null }, crop = clip && clip.crop ? { ...clip.crop } : null, cover = clip && clip.cover || null;
  const id = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), b => b.toString(16).padStart(2, '0')).join('');
  root.innerHTML = `<form class="edit" novalidate><div class="edit-head"><h1>${t(clip ? 'editClip' : 'newClip')}</h1><div class="row"><button type="button" class="btn btn-outline" id="import" title="${t('importHint')}">${ic('upload')}${t('import')}</button><button type="button" class="btn btn-outline" id="export" title="${t('exportHint')}" ${src ? '' : 'hidden'}>${ic('download')}${t('export')}</button><input type="file" id="file" accept=".json,application/json" hidden><a class="btn btn-ghost" href="${clip ? `#/clip/${clip.id}` : '#/'}">${t('cancel')}</a><button class="btn btn-primary" id="save" ${src ? '' : 'hidden'}>${t('save')}</button></div></div>
<label class="field"><span>${t('link')}</span><div class="row nowrap"><input class="input" id="link" type="url" inputmode="url" autocomplete="off" value="${esc(link)}" placeholder="https://www.youtube.com/watch?v=..."><button type="button" class="btn btn-secondary" id="load">${t('load')}</button></div><small>${t('linkHint')}</small></label>
<div id="rest" ${src ? '' : 'hidden'}><div class="stage"></div>
<section class="card cut"><div class="cutrow"><h2>${ic('content_cut')}${t('part')}</h2><div class="cuttimes"><div class="time"><span>${t('start')}</span><input class="input" data-r="from" aria-label="${t('clipStart')}"><button type="button" class="btn btn-ghost btn-icon" data-n="from" title="${t('useNow')}" aria-label="${t('useNow')}">${ic('my_location')}</button></div><div class="time"><span>${t('end')}</span><input class="input" data-r="to" aria-label="${t('clipEnd')}"><button type="button" class="btn btn-ghost btn-icon" data-n="to" title="${t('useNow')}" aria-label="${t('useNow')}">${ic('my_location')}</button></div></div><button type="button" class="btn btn-ghost" id="whole">${t('whole')}</button></div>
<div class="cutrow"><h2>${ic('crop')}${t('zoom')}</h2><small class="grow" id="zoomtext"></small><button type="button" class="btn btn-outline" id="zoom"></button></div></section>
<section class="card marker"><div class="row"><button type="button" class="btn btn-primary" id="moment">${ic('add_location_alt')}${t('addMoment')}</button><button type="button" class="btn btn-secondary" id="segment"></button><button type="button" class="btn btn-ghost" id="nosegment" hidden>${t('cancelSegment')}</button><span class="since" role="status"></span></div><div id="rows"></div></section>
<section class="card form"><label class="field"><span>${t('title')}</span><input class="input" id="title" maxlength="120" value="${esc(clip ? clip.title : '')}"></label>
<div class="field"><label for="tag">${t('tags')}</label><div class="tagbox" id="tagbox"></div><div class="tags" id="suggest"></div></div>
<div class="field"><span>${t('picture')}</span><div class="row"><div class="thumb small" id="cover"></div><button type="button" class="btn btn-outline" id="repic">${ic('image')}${t('changePic')}</button></div></div>
<div class="field"><label for="text">${t('notes')}</label><div class="tools"><button type="button" class="tag add" id="bold" title="${t('bold')}" aria-label="${t('bold')}"><strong>B</strong></button><span class="tools" id="insert"></span></div><textarea class="input" id="text" maxlength="3000" rows="5">${esc(clip ? clip.text : '')}</textarea><small>${t('notesHint')}</small></div>
<div class="field" id="seen" hidden><span>${t('preview')}</span><div class="desc" id="preview"></div></div></section>
${clip ? `<div class="row"><button type="button" class="btn btn-danger" id="del">${ic('delete')}${t('del')}</button></div>` : ''}</div><datalist id="names">${ctx.names.map(n => `<option value="${esc(n)}">`).join('')}</datalist></form>`;
  const q = s => root.querySelector(s), rows = q('#rows');
  const dirty = () => ctx.dirty(true);

  function showTags() {
    q('#tagbox').innerHTML = tags.map((x, i) => `<button type="button" class="tag" data-i="${i}" aria-label="${t('remove')} ${esc(x)}">${esc(x)}${ic('close')}</button>`).join('') + `<input id="tag" maxlength="30" autocomplete="off" placeholder="${t('tagsHint')}">`;
    const rest = ctx.tags.filter(x => !tags.some(y => y.toLowerCase() === x.toLowerCase())).slice(0, 7);
    q('#suggest').innerHTML = rest.map(x => `<button type="button" class="tag add" data-x="${esc(x)}">${ic('add')}${esc(x)}</button>`).join('');
  }
  const addTag = v => {
    for (const x of v.split(',').map(s => s.trim().replace(/^#+/, ''))) if (x && tags.length < 20 && !tags.some(y => y.toLowerCase() === x.toLowerCase())) { tags.push(x); dirty(); }
  };
  q('#tagbox').addEventListener('click', e => {
    const b = e.target.closest('[data-i]');
    if (b) { tags.splice(Number(b.dataset.i), 1); dirty(); showTags(); }
    q('#tag').focus();
  });
  q('#tagbox').addEventListener('keydown', e => {
    if (e.target.id !== 'tag') return;
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(e.target.value); showTags(); q('#tag').focus(); }
    if (e.key === 'Backspace' && !e.target.value && tags.length) { tags.pop(); dirty(); showTags(); q('#tag').focus(); }
  });
  q('#suggest').addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (b) { addTag(b.dataset.x); showTags(); } });

  const text = q('#text');
  function showText() {
    const refs = UI.refs(marks);
    q('#insert').innerHTML = [...marks].sort((a, b) => a.start - b.start).filter(m => refs.name(m.id)).map(m => `<button type="button" class="tag add" data-r="${esc(refs.name(m.id))}" title="${t('insert')}">${ic(m.end === null ? 'location_on' : 'width')}${esc(refs.name(m.id))}</button>`).join('');
    q('#preview').innerHTML = UI.rich(text.value, marks);
    q('#seen').hidden = !text.value.trim();
  }
  const put = (before, after) => {
    const a = text.selectionStart, b = text.selectionEnd, mid = text.value.slice(a, b);
    if (text.value.length + before.length + after.length > 3000) return;
    text.setRangeText(before + mid + after, a, b, 'end');
    if (after) text.setSelectionRange(a + before.length, a + before.length + mid.length);
    text.focus();
    dirty();
    showText();
  };
  q('#bold').onclick = () => put('**', '**');
  q('#insert').addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b) { text.selectionStart = text.selectionEnd; put(`#${b.dataset.r}#`, ''); } });
  q('#preview').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) { stage.go(marks.find(m => m.id === b.dataset.m)); q('.stage').scrollIntoView({ block: 'center', behavior: 'smooth' }); } });

  function showMarks(focus) {
    marks.sort((a, b) => a.start - b.start);
    const time = (m, k) => `<div class="time"><input class="input" data-k="${k}" value="${fmt(m[k])}" aria-label="${t(m.end === null ? 'time' : k)}"><button type="button" class="btn btn-ghost btn-icon" data-a="now" data-k="${k}" title="${t('useNow')}" aria-label="${t('useNow')}">${ic('my_location')}</button></div>`;
    rows.innerHTML = marks.length ? marks.map(m => `<div class="mrow ${m.end === null ? 'moment' : 'segment'}" data-m="${m.id}"><button type="button" class="btn btn-ghost btn-icon go" data-a="go" title="${t('goTo')}" aria-label="${t('goTo')} ${esc(m.name)}">${ic(m.end === null ? 'location_on' : 'width')}</button><input class="input name" list="names" maxlength="60" value="${esc(m.name)}" placeholder="${t('markName')}" aria-label="${t('title')}">${time(m, 'start')}${m.end === null ? '' : time(m, 'end')}<button type="button" class="btn btn-ghost btn-icon x" data-a="x" title="${t('remove')}" aria-label="${t('remove')} ${esc(m.name)}">${ic('delete')}</button></div>`).join('') : `<p class="none">${t('noMarks')}</p>`;
    if (stage) stage.setMarks(marks);
    showText();
    if (focus) { const i = rows.querySelector(`[data-m="${focus}"] .name`); if (i) i.focus(); }
  }
  const showOpen = () => {
    q('#segment').innerHTML = ic(open === null ? 'width' : 'stop_circle') + t(open === null ? 'startSegment' : 'endSegment');
    q('#nosegment').hidden = open === null;
    q('.since').textContent = open === null ? '' : t('segmentFrom', { x: fmt(open) });
  };
  const hold = async () => { const end = stage.player.ended(), s = await stage.player.hold(); return end ? stage.now() : s; };
  const round = v => Math.round(v * 100) / 100;
  const cut = q('.cut'), limitTo = () => range.to === null ? stage && stage.duration() || known : range.to;
  function showRange() {
    for (const i of cut.querySelectorAll('[data-r]')) { i.value = fmt(i.dataset.r === 'from' ? range.from : limitTo()); i.classList.remove('wrong'); }
    q('#whole').disabled = !range.from && range.to === null;
  }
  const setRange = (k, v) => {
    const d = stage.duration(), next = { ...range, [k]: k === 'to' && d && v >= d - 0.05 ? null : v };
    if (k === 'from' && next.to !== null && next.to - v < 0.1) next.to = null;
    if (k === 'to' && v - next.from < 0.1) next.from = 0;
    if ((next.to === null ? d : next.to) - next.from < 0.1) return false;
    range = next;
    dirty();
    stage.setRange(range);
    showRange();
    return true;
  };
  const length = () => { const d = stage.duration(); return known && (!d || d === Math.ceil(known)) ? known : d; };
  function showCover() {
    q('#cover').classList.toggle('tall', tall);
    q('#cover').innerHTML = UI.thumb({ src: { ...src, tall }, from: range.from, crop, cover });
  }
  q('#repic').onclick = async () => {
    const r = await UI.picture({ src: { ...src, tall }, from: range.from, to: range.to, duration: length(), crop, cover }, async c => ({ c }));
    if (r && !gone) { cover = r.c; dirty(); showCover(); }
  };
  function showZoom() {
    q('#zoom').textContent = t(crop ? 'fullPicture' : 'zoomIn');
    q('#zoomtext').textContent = t(crop ? 'zoomHint' : 'zoomOff');
  }
  cut.addEventListener('input', e => e.target.classList.remove('wrong'));
  cut.addEventListener('change', e => {
    const k = e.target.dataset.r, v = UI.parse(e.target.value, stage.duration());
    if (v === null || !setRange(k, v)) { e.target.classList.add('wrong'); UI.toast(t('e_range', { x: fmt(stage.duration()) }), true); } else stage.seek(v);
  });
  cut.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); e.target.blur(); } });
  cut.addEventListener('click', async e => {
    const b = e.target.closest('[data-n]');
    if (!b || !stage.ready()) return;
    if (!setRange(b.dataset.n, round(stage.now()))) UI.toast(t('e_time'), true);
  });
  q('#whole').onclick = () => { range = { from: 0, to: null }; dirty(); stage.setRange(range); showRange(); };
  q('#zoom').onclick = () => { crop = crop ? null : { x: 0.2, y: 0.2, w: 0.6, h: 0.6 }; dirty(); stage.setCrop(crop); showZoom(); showCover(); if (crop) q('.screen').scrollIntoView({ block: 'center', behavior: 'smooth' }); };

  rows.addEventListener('input', e => {
    const m = marks.find(x => x.id === e.target.closest('.mrow').dataset.m), k = e.target.dataset.k;
    dirty();
    e.target.classList.remove('wrong');
    if (!k) { m.name = e.target.value; showText(); return; }
  });
  rows.addEventListener('change', e => {
    const k = e.target.dataset.k;
    if (!k) return;
    const m = marks.find(x => x.id === e.target.closest('.mrow').dataset.m), v = UI.parse(e.target.value, stage && stage.duration());
    e.target.classList.toggle('wrong', v === null);
    if (v === null) return;
    m[k] = v;
    e.target.value = fmt(v);
    stage.setMarks(marks);
    showText();
  });
  rows.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); e.target.blur(); } });
  rows.addEventListener('click', async e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const row = b.closest('.mrow'), m = marks.find(x => x.id === row.dataset.m);
    if (b.dataset.a === 'go') stage.go(m);
    if (b.dataset.a === 'x') { marks = marks.filter(x => x !== m); dirty(); showMarks(); }
    if (b.dataset.a === 'now' && stage.ready()) {
      m[b.dataset.k] = round(await hold());
      const i = row.querySelector(`input[data-k="${b.dataset.k}"]`);
      i.value = fmt(m[b.dataset.k]);
      i.classList.remove('wrong');
      dirty();
      stage.setMarks(marks);
      showText();
    }
  });
  const add = (start, end) => {
    if (end !== null && end < start) [start, end] = [end, start];
    const m = { id: id(), name: '', start, end };
    marks.push(m);
    dirty();
    showMarks(m.id);
  };
  q('#moment').onclick = async () => { if (stage.ready()) add(round(await hold()), null); };
  q('#segment').onclick = async () => {
    if (!stage.ready()) return;
    if (open === null) { open = round(stage.now()); showOpen(); return; }
    const from = open, to = round(await hold());
    if (Math.abs(to - from) < 0.05) return;
    open = null;
    showOpen();
    add(from, to);
  };
  q('#nosegment').onclick = () => { open = null; showOpen(); };

  function show() {
    if (stage) stage.destroy();
    stage = Stage(q('.stage'), src, { edit: true, duration: known, range, crop, at: range.from, onRange: r => { range = r; dirty(); showRange(); }, onCrop: c => { crop = c; dirty(); showCover(); }, ready: x => { if (x) tall = true; showRange(); showCover(); } });
    showRange();
    showZoom();
    showCover();
    stage.setMarks(marks);
  }
  async function load() {
    const b = q('#load');
    if (b.disabled) return;
    b.disabled = true;
    try {
      const r = await UI.api('POST', '/api/lookup', { link: q('#link').value });
      if (gone) return;
      src = r.src; link = q('#link').value; tall = !!src.tall; known = 0; open = null; range = { from: 0, to: null }; crop = null; if (cover && !cover.pic && !cover.image) cover = null;
      if (!q('#title').value.trim()) q('#title').value = r.title.slice(0, 120);
      q('#rest').hidden = q('#save').hidden = q('#export').hidden = false;
      dirty();
      showOpen();
      show();
    } catch (e) { UI.toast(UI.errorText(e), true); q('#link').focus(); }
    b.disabled = false;
  }
  q('#load').onclick = load;

  const dataUrl = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
  q('#export').onclick = async () => {
    const b = q('#export');
    b.disabled = true;
    try {
      let picture = cover;
      if (cover && cover.pic) {
        const r = await fetch(`/pics/${cover.pic}`);
        if (!r.ok) throw { code: 'net' };
        picture = { image: await dataUrl(await r.blob()) };
      }
      const title = q('#title').value.trim(), all = { framepeg: 1, link, tall, title, tags, text: text.value, from: range.from, to: range.to, crop, duration: length(), marks: marks.map(({ name, start, end }) => ({ name, start, end })), picture };
      const a = document.createElement('a'), url = URL.createObjectURL(new Blob([JSON.stringify(all, null, 2)], { type: 'application/json' }));
      a.href = url;
      a.download = `${title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'clip'}.framepeg.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      UI.toast(t('exported'));
    } catch (e) { UI.toast(UI.errorText(e), true); }
    b.disabled = false;
  };

  function readFile(raw) {
    let f;
    try { f = JSON.parse(raw); } catch (e) { throw { code: 'file' }; }
    if (!f || f.framepeg !== 1 || typeof f.link !== 'string') throw { code: 'file' };
    const num = v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 360000, str = (v, n) => String(v == null ? '' : v).slice(0, n), list = v => Array.isArray(v) ? v : [];
    const c = f.crop, p = f.picture, from = num(f.from) ? f.from : 0;
    return {
      link: f.link, tall: f.tall === true, title: str(f.title, 120), text: str(f.text, 3000), from, to: num(f.to) && f.to - from >= 0.1 ? f.to : null, duration: num(f.duration) ? f.duration : 0,
      tags: list(f.tags).map(x => str(x, 30).trim()).filter(Boolean).slice(0, 20),
      marks: list(f.marks).slice(0, 300).filter(m => m && num(m.start) && (m.end == null || num(m.end) && m.end > m.start)).map(m => ({ id: id(), name: str(m.name, 60), start: m.start, end: m.end == null ? null : m.end })),
      crop: c && [c.x, c.y, c.w, c.h].every(num) && c.w >= 0.05 && c.h >= 0.05 && c.x + c.w <= 1.001 && c.y + c.h <= 1.001 ? { x: c.x, y: c.y, w: c.w, h: c.h } : null,
      cover: !p ? null : typeof p.image === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(p.image) && p.image.length < 540000 ? { image: p.image } : [1, 2, 3].includes(p.n) ? { n: p.n } : num(p.t) ? { t: p.t } : null
    };
  }
  q('#import').onclick = () => q('#file').click();
  q('#file').onchange = async () => {
    const f = q('#file').files[0];
    q('#file').value = '';
    if (!f) return;
    try {
      if (f.size > 3000000) throw { code: 'file' };
      const x = readFile(await f.text());
      if (src && !await UI.dialog({ title: t('importTitle'), text: t('importText'), ok: t('importOk') })) return;
      const r = await UI.api('POST', '/api/lookup', { link: x.link });
      if (gone) return;
      src = r.src; link = x.link; tall = !!src.tall || x.tall; known = x.duration; open = null;
      ({ tags, marks, crop, cover } = x);
      range = { from: x.from, to: x.to };
      q('#link').value = link;
      q('#title').value = x.title || r.title.slice(0, 120);
      text.value = x.text;
      q('#rest').hidden = q('#save').hidden = q('#export').hidden = false;
      dirty();
      showTags();
      showOpen();
      show();
      showMarks();
      UI.toast(t('imported'));
    } catch (e) { UI.toast(UI.errorText(e), true); if (e.code === 'admin') ctx.login(); }
  };
  q('#link').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); load(); } });
  q('#link').addEventListener('paste', () => { if (!src) setTimeout(load); });
  q('#title').oninput = dirty;
  text.oninput = () => { dirty(); showText(); };
  q('form').onsubmit = async e => {
    e.preventDefault();
    if (!src) return load();
    const save = q('#save');
    if (save.disabled) return;
    addTag(q('#tag').value);
    showTags();
    const stop = (el, code) => { UI.toast(t(code), true); el.focus(); };
    const wrong = cut.querySelector('.wrong') || rows.querySelector('.wrong'), same = marks.find(m => m.end === m.start), blank = marks.find(m => !m.name.trim());
    if (!q('#title').value.trim()) return stop(q('#title'), 'e_title');
    if (wrong) return stop(wrong, 'e_time');
    if (same) { const i = rows.querySelector(`[data-m="${same.id}"] [data-k="end"]`); i.classList.add('wrong'); return stop(i, 'e_time'); }
    const last = range.to === null ? Infinity : range.to, out = marks.find(m => m.start < range.from || (m.end === null ? m.start : m.end) > last);
    if (out) { const i = rows.querySelector(`[data-m="${out.id}"] [data-k="${out.start < range.from || out.end === null ? 'start' : 'end'}"]`); i.classList.add('wrong'); return stop(i, 'e_out'); }
    if (blank) { const i = rows.querySelector(`[data-m="${blank.id}"] .name`); i.classList.add('wrong'); return stop(i, 'e_name'); }
    save.disabled = true;
    save.textContent = t('saving');
    try {
      const saved = await UI.api(clip ? 'PUT' : 'POST', '/api/clips' + (clip ? `/${clip.id}` : ''), { link, tall, title: q('#title').value, text: q('#text').value, tags, marks, from: range.from, to: range.to, crop, cover, duration: length() });
      ctx.dirty(false);
      ctx.saved(saved);
    } catch (x) {
      save.disabled = false;
      save.textContent = t('save');
      UI.toast(UI.errorText(x), true);
      if (x.code === 'admin') ctx.login();
    }
  };
  if (clip) q('#del').onclick = async () => {
    if (await UI.dialog({ title: t('delTitle'), text: t('delText', { x: clip.title }), ok: t('del'), danger: true, run: () => UI.api('DELETE', `/api/clips/${clip.id}`, {}) })) { ctx.dirty(false); ctx.deleted(); }
  };
  showTags();
  showMarks();
  showOpen();
  if (src) show(); else q('#link').focus();
  return () => { gone = true; if (stage) stage.destroy(); };
};
