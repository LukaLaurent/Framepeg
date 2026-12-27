window.Player = (() => {
  let ytReady;
  const loadYT = () => ytReady || (ytReady = new Promise((ok, no) => {
    const s = document.createElement('script'), stop = setTimeout(() => fail(), 15000);
    const fail = () => { clearTimeout(stop); ytReady = null; s.remove(); no(new Error('net')); };
    window.onYouTubeIframeAPIReady = () => { clearTimeout(stop); ok(); };
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = fail;
    document.head.append(s);
  }));

  const wait = (test, ms) => new Promise(ok => {
    const end = performance.now() + ms;
    const step = () => test() || performance.now() > end ? ok() : setTimeout(step, 20);
    step();
  });

  function youtube(box, src, on, begin) {
    let yt, dead = false, ready = false, started = false, first = begin || null, last = 0, at = 0, target = null, state = -1, loud = 1, exact = 0, peeking = false;
    const slot = document.createElement('div');
    box.append(slot);
    const jump = t => { target = { t, until: performance.now() + 1500 }; yt.seekTo(t, true); };
    loadYT().then(() => {
      if (dead) return;
      yt = new YT.Player(slot, {
        host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%', videoId: src.id,
        playerVars: { rel: 0, playsinline: 1, controls: 0, disablekb: 1, fs: 0, origin: location.origin, iv_load_policy: 3, start: Math.floor(begin || 0) },
        events: {
          onReady: () => { if (dead) return; ready = true; p.volume(loud); on.ready(); },
          onStateChange: e => {
            state = e.data;
            at = performance.now();
            last = yt.getCurrentTime();
            if (state === 1 && !started) { started = true; if (first !== null) jump(first); first = null; if (peeking) { peeking = false; yt.pauseVideo(); p.volume(loud); } }
            on.state();
          },
          onPlaybackRateChange: e => on.rate(e.data),
          onError: e => on.error([101, 150, 153].includes(e.data) ? 'v_embed' : 'v_missing')
        }
      });
    }, () => { if (!dead) on.error('v_net'); });
    const p = {
      min: 0.25, max: 2,
      playing: () => state === 1,
      started: () => started,
      ended: () => state === 0,
      duration() {
        if (!ready) return 0;
        const d = yt.getDuration() || 0;
        if (d % 1) exact = d;
        return exact || d;
      },
      rate: () => ready ? yt.getPlaybackRate() : 1,
      time() {
        if (!ready) return 0;
        if (!started) return first || 0;
        const v = yt.getCurrentTime() || 0, now = performance.now();
        if (target && now < target.until && Math.abs(v - target.t) > 0.6) return target.t;
        target = null;
        if (state === 0) return p.duration();
        if (v !== last) { last = v; at = now; }
        return state === 1 ? Math.min(v + Math.min((now - at) / 1000, 0.6) * p.rate(), p.duration() || Infinity) : v;
      },
      seek(t) {
        if (!ready) return;
        if (!started) { first = t; return; }
        const rest = state === 0;
        if (rest) state = 2;
        jump(t);
        if (rest) yt.pauseVideo();
      },
      peek(t) {
        p.seek(t);
        if (!ready || started || peeking) return;
        peeking = true;
        yt.mute();
        yt.playVideo();
      },
      play() { if (peeking) { peeking = false; p.volume(loud); } if (ready) yt.playVideo(); },
      pause() { if (ready) yt.pauseVideo(); },
      setRate(r) { if (ready) yt.setPlaybackRate(r); },
      volume(v) { loud = v; if (!ready) return; yt.setVolume(Math.round(v * 100)); if (v) yt.unMute(); else yt.mute(); },
      async hold() {
        if (state !== 1) return p.time();
        yt.pauseVideo();
        await wait(() => state !== 1, 800);
        await new Promise(ok => setTimeout(ok, 60));
        return dead ? 0 : p.time();
      },
      destroy() { dead = true; if (yt && yt.destroy) yt.destroy(); box.innerHTML = ''; }
    };
    return p;
  }

  function file(box, src, on, begin) {
    const urls = [src.url], m = /^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/(?:refs\/heads\/)?([^/]+)\/(.+)$/.exec(src.url);
    if (m) urls.push(`https://cdn.jsdelivr.net/gh/${m[1]}/${m[2]}@${m[3]}/${m[4]}`);
    const v = document.createElement('video');
    let ready = false, dead = false, started = false, n = 0;
    v.playsInline = true; v.preload = 'auto';
    v.onloadedmetadata = () => { if (ready) return; ready = true; if (begin) v.currentTime = begin; on.ready(v.videoHeight > v.videoWidth); };
    v.onplay = v.onpause = v.onended = () => { if (!v.paused) started = true; on.state(); };
    v.onratechange = () => on.rate(v.playbackRate);
    v.onerror = () => { if (dead) return; if (!ready && ++n < urls.length) v.src = urls[n]; else on.error('v_file'); };
    v.src = urls[0];
    box.append(v);
    return {
      min: 0.1, max: 3,
      playing: () => !v.paused && !v.ended,
      started: () => started,
      ended: () => v.ended,
      duration: () => Number.isFinite(v.duration) ? v.duration : 0,
      rate: () => v.playbackRate,
      time: () => v.currentTime,
      seek(t) { v.currentTime = t; },
      peek(t) { v.currentTime = t; },
      play() { v.play().catch(() => {}); },
      pause() { v.pause(); },
      setRate(r) { v.playbackRate = r; },
      volume(x) { v.volume = x; v.muted = !x; },
      async hold() { v.pause(); return v.currentTime; },
      destroy() { dead = true; v.pause(); v.removeAttribute('src'); v.load(); box.innerHTML = ''; }
    };
  }

  return (box, src, on, begin) => (src.type === 'youtube' ? youtube : file)(box, src, on, begin);
})();
