(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const small = () => matchMedia('(max-width:720px)').matches;
  const coarse = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0;
  let z = 20, cascade = 0;

  /* ---------- toque direto: no celular o botão age quando o dedo sobe,
     sem esperar o "click" do navegador (que o iPhone às vezes cancela) ---------- */
  let lastPointer = 'mouse', tapStart = null, synth = false, suppress = { el: null, until: 0 };
  document.addEventListener('pointerdown', e => {
    lastPointer = e.pointerType || 'mouse';
    tapStart = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY, t: performance.now(), el: e.target };
  }, true);
  document.addEventListener('pointerup', e => {
    if (!tapStart || e.pointerType === 'mouse') return;
    const s = tapStart; tapStart = null;
    if (Math.hypot(e.clientX - s.x, e.clientY - s.y) > 12 || performance.now() - s.t > 800) return;
    /* links (WhatsApp, Instagram) ficam com o clique normal do navegador */
    const el = s.el.closest && s.el.closest('button, a[href], [data-open], select, input, label');
    if (!el || el.disabled || el.closest('.dpad, #flBtn') || el.matches('a, select, input, label')) return;
    synth = true; el.click(); synth = false;
    suppress = { el, until: performance.now() + 700 };
  }, true);
  document.addEventListener('pointercancel', () => { tapStart = null; }, true);
  /* engole o "click" nativo que vem logo depois, pra não acionar duas vezes */
  document.addEventListener('click', e => {
    if (synth || performance.now() > suppress.until || !suppress.el) return;
    if (suppress.el === e.target || suppress.el.contains(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); suppress.until = 0; }
  }, true);

  /* monta a barra de título de cada janela */
  $$('#desktop .win').forEach(w => {
    const tb = document.createElement('header');
    tb.className = 'tb';
    tb.innerHTML = `<svg><use href="#${w.dataset.icon}"/></svg><span class="ttl"></span>
      <div class="ctl"><button class="mn" aria-label="Minimizar">_</button><button class="mx" aria-label="Maximizar">□</button><button class="x" aria-label="Fechar">×</button></div>`;
    tb.querySelector('.ttl').textContent = w.dataset.title;
    w.prepend(tb);
    w.setAttribute('role', 'dialog');
    w.setAttribute('aria-label', w.dataset.title);
    tb.querySelector('.mn').onclick = e => { e.stopPropagation(); minimize(w); };
    tb.querySelector('.mx').onclick = e => { e.stopPropagation(); w.classList.toggle('max'); };
    tb.querySelector('.x').onclick = e => { e.stopPropagation(); close(w); };
    tb.addEventListener('dblclick', e => { if (!e.target.closest('.ctl') && !small()) w.classList.toggle('max'); });
    w.addEventListener('pointerdown', () => { if (!w.classList.contains('active')) focus(w); });
    drag(w, tb);
  });

  function focus(w){
    $$('#desktop .win').forEach(x => x.classList.toggle('active', x === w));
    w.style.zIndex = ++z;
    renderTasks();
  }
  function open(id){
    const w = $('#w-' + id);
    if (!w) return;
    if (w.hidden) {
      w.hidden = false;
      w.dataset.min = '';
      if (!w.dataset.placed) {
        const base = 160 + (cascade % 6) * 34;
        w.style.left = Math.max(12, Math.min(base + 60, innerWidth - w.offsetWidth - 16)) + 'px';
        w.style.top = Math.max(12, Math.min(20 + (cascade % 6) * 30, innerHeight - w.offsetHeight - 80)) + 'px';
        cascade++;
      }
      w.dataset.placed = '1';
    }
    w.dataset.min = '';
    w.hidden = false;
    focus(w);
    closeStart();
  }
  function close(w){ w.hidden = true; w.classList.remove('max','active'); renderTasks(); }
  function minimize(w){ w.hidden = true; w.dataset.min = '1'; w.classList.remove('active'); renderTasks(); }

  let taskKey = '';
  function renderTasks(){
    const t = $('#tasks');
    const list = $$('#desktop .win').filter(w => !w.hidden || w.dataset.min === '1');
    const key = list.map(w => w.id).join(',');
    /* se a lista de janelas não mudou, só troca o destaque (sem recriar botões no meio do toque) */
    if (key === taskKey) {
      [...t.children].forEach((b, i) => b.classList.toggle('on', list[i].classList.contains('active') && !list[i].hidden));
      return;
    }
    taskKey = key;
    t.innerHTML = '';
    list.forEach(w => {
      const b = document.createElement('button');
      b.className = 'task' + (w.classList.contains('active') && !w.hidden ? ' on' : '');
      b.innerHTML = `<svg><use href="#${w.dataset.icon}"/></svg><span class="lbl"></span>`;
      b.querySelector('.lbl').textContent = w.dataset.title;
      b.setAttribute('aria-label', w.dataset.title);
      b.onclick = () => {
        if (w.hidden) { w.hidden = false; w.dataset.min = ''; focus(w); }
        else if (w.classList.contains('active')) minimize(w);
        else focus(w);
      };
      t.append(b);
    });
  }

  function drag(w, handle){
    let sx, sy, ox, oy, on = false;
    handle.addEventListener('pointerdown', e => {
      if (e.target.closest('.ctl') || small() || w.classList.contains('max')) return;
      on = true; sx = e.clientX; sy = e.clientY; ox = w.offsetLeft; oy = w.offsetTop;
      handle.setPointerCapture(e.pointerId); handle.style.cursor = 'grabbing';
    });
    handle.addEventListener('pointermove', e => {
      if (!on) return;
      const d = $('#desktop');
      const x = Math.min(Math.max(ox + e.clientX - sx, -w.offsetWidth + 80), d.clientWidth - 80);
      const y = Math.min(Math.max(oy + e.clientY - sy, 0), d.clientHeight - 30);
      w.style.left = x + 'px'; w.style.top = y + 'px';
    });
    const end = () => { on = false; handle.style.cursor = ''; };
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  }

  /* ícones: um clique seleciona, dois abrem (toque abre direto) */
  $$('.icon').forEach(ic => {
    ic.addEventListener('click', () => {
      $$('.icon').forEach(x => x.classList.toggle('sel', x === ic));
      if (coarse || small() || lastPointer !== 'mouse') open(ic.dataset.open);
    });
    ic.addEventListener('dblclick', () => open(ic.dataset.open));
    ic.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); open(ic.dataset.open); } });
  });
  $('#desktop').addEventListener('pointerdown', e => { if (!e.target.closest('.icon,.win')) $$('.icon').forEach(x => x.classList.remove('sel')); });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-open]');
    if (b && !b.classList.contains('icon')) open(b.dataset.open);
  });

  /* ---------- player: trap 8-bit gerado ao vivo com Web Audio ---------- */
  const TRACKS = [
    { name:'Aquecimento da pista — BROOKLYN Tapejara', bpm:140, tr:0,  lead:true,  roll:true },
    { name:'Grave no talo — set de abertura',           bpm:140, tr:5,  lead:false, roll:true },
    { name:'Pista cheia — 01:00 — não sai daí',         bpm:148, tr:-2, lead:true,  roll:true },
    { name:'Último som — marca quem vai contigo',       bpm:132, tr:3,  lead:true,  roll:false }
  ];
  /* 4 compassos de 16 passos. 808: [passo, nota MIDI]. Lead: nota ou 0. */
  const BASS = [[[0,36],[6,36],[10,39]],[[0,36],[6,36],[11,34]],[[0,32],[6,32],[10,31]],[[0,31],[3,31],[8,34],[12,36]]];
  const LEAD = [
    [72,0,0,75,0,0,79,0,77,0,75,0,72,0,0,0],
    [72,0,0,75,0,0,79,0,82,0,79,0,77,0,75,0],
    [68,0,0,72,0,0,75,0,74,0,72,0,70,0,0,0],
    [67,0,70,0,72,0,74,0,75,0,74,0,72,0,70,0]
  ];
  const A = { ctx:null, out:null, an:null, noise:null, on:false, step:0, next:0, timer:null, raf:0 };
  let ti = 0, userPaused = false;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);

  function initAudio(){
    if (A.ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { $('#now').textContent = 'Seu navegador não toca o som'; return false; }
    const c = A.ctx = new AC();
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    A.out = c.createGain(); A.out.gain.value = 0.55;
    A.an = c.createAnalyser(); A.an.fftSize = 64; A.an.smoothingTimeConstant = .6;
    A.out.connect(comp); comp.connect(A.an); A.an.connect(c.destination);
    const len = c.sampleRate;
    A.noise = c.createBuffer(1, len, c.sampleRate);
    const d = A.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  function env(g, t, peak, dec){
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
  }
  function osc(type, f, t, dur, peak, dec, glideTo){
    const c = A.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + 0.07);
    env(g, t, peak, dec);
    o.connect(g); g.connect(A.out); o.start(t); o.stop(t + dur);
  }
  function noise(t, type, freq, peak, dec){
    const c = A.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = A.noise; f.type = type; f.frequency.value = freq;
    env(g, t, peak, dec);
    s.connect(f); f.connect(g); g.connect(A.out);
    s.start(t, Math.random() * 0.5); s.stop(t + dec + 0.02);
  }
  const b808  = (t, m) => { osc('triangle', hz(m + 24), t, 0.7, 0.9, 0.65, hz(m)); osc('square', hz(m), t, 0.5, 0.12, 0.45); };
  const kick  = t => osc('square', 160, t, 0.12, 0.35, 0.09, 45);
  const snare = t => { noise(t, 'bandpass', 1900, 0.55, 0.16); osc('square', 220, t, 0.06, 0.18, 0.05, 140); };
  const hat   = (t, v = 0.16) => noise(t, 'highpass', 8000, v, 0.035);
  const lead  = (t, m, len) => { osc('square', hz(m), t, len + 0.05, 0.07, len); osc('square', hz(m + 12), t, len + 0.05, 0.025, len * .6); };

  function playStep(s, t, sp){
    const cfg = TRACKS[ti], bar = Math.floor(s / 16) % 4, st = s % 16;
    BASS[bar].forEach(([p, m]) => { if (p === st) { b808(t, m + cfg.tr); if (p === 0 || p === 6) kick(t); } });
    if (st === 8) snare(t);
    if (bar === 3 && (st === 14 || st === 15)) noise(t, 'bandpass', 2200, 0.2, 0.08);
    const rollZone = cfg.roll && (bar === 1 || bar === 3) && st >= 12;
    if (rollZone) {
      hat(t);
      if (st === 14) { hat(t + sp / 3, .11); hat(t + 2 * sp / 3, .11); }
      if (st === 15 && bar === 3) { for (let k = 1; k < 4; k++) hat(t + k * sp / 4, .09); }
    } else if (st % 2 === 0) hat(t, st % 4 === 0 ? .17 : .11);
    if (cfg.lead) { const n = LEAD[bar][st]; if (n) lead(t, n + cfg.tr, sp * 1.6); }
  }
  function scheduler(){
    const sp = 60 / TRACKS[ti].bpm / 4;
    while (A.next < A.ctx.currentTime + 0.12) {
      playStep(A.step, A.next, sp);
      A.next += sp; A.step = (A.step + 1) % 64;
    }
  }
  const bars = $$('.eq i'), fd = new Uint8Array(32);
  function draw(){
    A.an.getByteFrequencyData(fd);
    bars.forEach((b, i) => { b.style.height = Math.max(6, fd[Math.min(31, 1 + i)] / 255 * 100) + '%'; });
    A.raf = requestAnimationFrame(draw);
  }
  function play(){
    if (!initAudio()) return;
    A.ctx.resume();
    if (A.on) return;
    bmStop();
    A.on = true; A.step = 0; A.next = A.ctx.currentTime + 0.06;
    A.timer = setInterval(scheduler, 25); scheduler();
    if (!matchMedia('(prefers-reduced-motion:reduce)').matches) draw();
    syncUI();
  }
  function pause(){
    if (!A.on) return;
    A.on = false; clearInterval(A.timer); cancelAnimationFrame(A.raf);
    bars.forEach(b => b.style.height = '6%');
    syncUI();
  }
  function syncUI(){
    const p = $('#play');
    p.textContent = A.on ? '❚❚' : '▶';
    p.setAttribute('aria-label', A.on ? 'Pausar' : 'Tocar');
    $('#playerBody').classList.toggle('paused', !A.on);
    $('#now').textContent = A.on ? 'Tocando agora' : 'Pausado';
    $('#mute').setAttribute('aria-pressed', String(!A.on));
    $('#trk').textContent = TRACKS[ti].name;
    $('#bpm').textContent = TRACKS[ti].bpm + ' BPM';
    $('#tnum').textContent = String(ti + 1).padStart(2, '0') + '/' + String(TRACKS.length).padStart(2, '0');
  }
  const toggle = () => { if (A.on) { userPaused = true; pause(); } else { userPaused = false; play(); } };
  $('#play').onclick = toggle;
  $('#mute').onclick = toggle;
  $('#next').onclick = () => { ti = (ti + 1) % TRACKS.length; A.step = 0; syncUI(); };
  $('#prev').onclick = () => { ti = (ti - 1 + TRACKS.length) % TRACKS.length; A.step = 0; syncUI(); };
  /* o navegador só libera som depois de um clique: o primeiro clique em qualquer lugar solta o beat */
  const firstGesture = e => {
    if (e.target.closest('#play,#mute,#shutdown,#skip,#setup,#w-beatmaker,#w-games,#w-cobrinha,#w-flash')) return;
    document.removeEventListener('click', firstGesture, true);
    if (!userPaused) play();
  };
  /* "click" e não "pointerdown": no iPhone só o clique libera o som */
  document.addEventListener('click', firstGesture, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden && A.ctx) A.ctx.suspend(); else if (A.ctx && A.on) A.ctx.resume(); });
  syncUI();
  $('#now').textContent = 'Clica em qualquer lugar pra soltar o som';

  /* ---------- BeatMaker: sequenciador de 16 passos ---------- */
  const kickD = t => osc('sine', 160, t, 0.4, 0.95, 0.32, 42);
  const clap  = t => { noise(t, 'bandpass', 1500, 0.4, 0.03); noise(t + 0.012, 'bandpass', 1500, 0.4, 0.03); noise(t + 0.024, 'bandpass', 1400, 0.45, 0.18); };
  const ohat  = t => noise(t, 'highpass', 7000, 0.14, 0.28);
  const piano = (t, m) => { osc('triangle', hz(m), t, 1, 0.26, 0.9); osc('square', hz(m), t, 0.3, 0.025, 0.22); osc('sine', hz(m + 12), t, 0.5, 0.05, 0.4); };
  const SCALE = [12, 10, 8, 7, 5, 3, 2, 0];
  const NOTES = ['Dó agudo', 'Si♭', 'Lá♭', 'Sol', 'Fá', 'Mi♭', 'Ré', 'Dó'];
  const mel = (base, f) => SCALE.map((s, i) => ({ l: NOTES[i], f: t => f(t, base + s) }));
  const INST = {
    bateria: { name: 'Bateria', rows: [
      { l: 'Kick', f: kickD }, { l: 'Caixa', f: snare }, { l: 'Palma', f: clap },
      { l: 'Chimbal', f: t => hat(t, 0.16) }, { l: 'Chimbal aberto', f: ohat }
    ]},
    b808:  { name: '808',   rows: mel(36, b808) },
    piano: { name: 'Piano', rows: mel(60, piano) },
    synth: { name: 'Synth', rows: mel(72, (t, m) => lead(t, m, 0.16)) }
  };
  const KEYS = Object.keys(INST);
  const empty = () => Object.fromEntries(KEYS.map(k => [k, INST[k].rows.map(() => Array(16).fill(false))]));
  let P = empty(), cur = 'bateria';
  const BM = { on: false, step: 0, next: 0, timer: null, bpm: 140, marks: [] };

  const PRESETS = {
    trap: { bpm: 140, bateria: { 0: [0, 10], 1: [8], 2: [8], 3: [0, 2, 4, 6, 8, 10, 12, 13, 14, 15] }, b808: { 7: [0, 3], 5: [10] }, piano: { 3: [0], 5: [0, 8], 7: [0], 2: [8], 0: [8] }, synth: { 0: [0], 1: [3], 3: [6, 10], 2: [8], 5: [12] } },
    funk: { bpm: 130, bateria: { 0: [0, 3, 7, 10], 1: [4, 12], 2: [4, 12, 14], 3: [2, 6, 10, 14] }, b808: { 7: [0, 3, 7, 10] }, piano: {}, synth: { 0: [0, 8], 3: [2, 10] } },
    rap:  { bpm: 90,  bateria: { 0: [0, 7, 10], 1: [4, 12], 3: [0, 2, 4, 6, 8, 10, 12, 14], 4: [14] }, b808: { 7: [0], 4: [7], 5: [10] }, piano: { 2: [0], 5: [0], 7: [0], 3: [8], 6: [8] }, synth: {} }
  };
  function loadPreset(name){
    const pr = PRESETS[name]; if (!pr) return;
    P = empty();
    KEYS.forEach(k => Object.entries(pr[k] || {}).forEach(([r, steps]) => steps.forEach(s => { P[k][r][s] = true; })));
    setBpm(pr.bpm); renderBM(); save();
  }
  function randomize(){
    P = empty();
    const d = P.bateria;
    d[0][0] = true; [3, 6, 8, 10, 11, 14].forEach(s => { if (Math.random() < .35) d[0][s] = true; });
    d[1][Math.random() < .5 ? 8 : 4] = true; if (Math.random() < .5) d[1][12] = true;
    for (let s = 0; s < 16; s += 2) d[3][s] = true;
    if (Math.random() < .6) [13, 15].forEach(s => d[3][s] = true);
    if (Math.random() < .4) d[4][14] = true;
    ['b808', 'piano', 'synth'].forEach((k, i) => {
      const p = [.22, .14, .25][i];
      for (let s = 0; s < 16; s++) if (Math.random() < p) P[k][Math.floor(Math.random() * 8)][s] = true;
    });
    P.b808[7][0] = true;
    renderBM(); save();
  }
  function setBpm(v){ BM.bpm = +v; $('#bmBpm').value = v; $('#bmBpmOut').textContent = v; }

  function renderTabs(){
    const t = $('#bmTabs'); t.innerHTML = '';
    KEYS.forEach(k => {
      const b = document.createElement('button');
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(k === cur));
      b.textContent = INST[k].name;
      if (P[k].some(r => r.some(Boolean))) b.className = 'has';
      b.onclick = () => { cur = k; renderBM(); };
      t.append(b);
    });
  }
  function renderBM(){
    renderTabs();
    const g = $('#bmGrid'); g.innerHTML = '';
    const steps = document.createElement('div'); steps.className = 'bm-steps';
    steps.append(document.createElement('span'));
    for (let s = 0; s < 16; s++) { const n = document.createElement('span'); n.textContent = s + 1; n.dataset.s = s; steps.append(n); }
    g.append(steps);
    INST[cur].rows.forEach((row, r) => {
      const lb = document.createElement('button');
      lb.className = 'bm-lbl'; lb.textContent = row.l; lb.title = 'Ouvir ' + row.l;
      lb.onclick = () => { if (initAudio()) { A.ctx.resume(); row.f(A.ctx.currentTime + 0.02); } };
      g.append(lb);
      for (let s = 0; s < 16; s++) {
        const c = document.createElement('button');
        c.className = 'bm-cell' + (Math.floor(s / 4) % 2 ? ' q' : '');
        c.dataset.s = s;
        c.setAttribute('aria-label', `${row.l}, passo ${s + 1}`);
        c.setAttribute('aria-pressed', String(P[cur][r][s]));
        c.onclick = () => {
          P[cur][r][s] = !P[cur][r][s];
          c.setAttribute('aria-pressed', String(P[cur][r][s]));
          if (P[cur][r][s] && !BM.on && initAudio()) { A.ctx.resume(); row.f(A.ctx.currentTime + 0.02); }
          renderTabs(); save();
        };
        g.append(c);
      }
    });
  }
  function markStep(s){
    $$('#bmGrid .ph').forEach(e => e.classList.remove('ph'));
    $$(`#bmGrid [data-s="${s}"]`).forEach(e => e.classList.add('ph'));
  }
  function bmScheduler(){
    const sp = 60 / BM.bpm / 4;
    while (BM.next < A.ctx.currentTime + 0.12) {
      const s = BM.step, t = BM.next;
      KEYS.forEach(k => INST[k].rows.forEach((row, r) => { if (P[k][r][s]) row.f(t); }));
      BM.marks.push(setTimeout(() => { if (BM.on) markStep(s); }, Math.max(0, (t - A.ctx.currentTime) * 1000)));
      if (BM.marks.length > 64) BM.marks.splice(0, 32);
      BM.next += sp; BM.step = (BM.step + 1) % 16;
    }
  }
  function bmPlay(){
    if (!initAudio()) return;
    A.ctx.resume();
    if (A.on) { pause(); }
    BM.on = true; BM.step = 0; BM.next = A.ctx.currentTime + 0.06;
    BM.timer = setInterval(bmScheduler, 25); bmScheduler();
    $('#bmPlay').textContent = '■ Parar'; $('#bmStatus').textContent = 'Tocando · ' + BM.bpm + ' BPM';
  }
  function bmStop(){
    if (!BM.on) return;
    BM.on = false; clearInterval(BM.timer); BM.marks.forEach(clearTimeout); BM.marks = [];
    $$('#bmGrid .ph').forEach(e => e.classList.remove('ph'));
    $('#bmPlay').textContent = '▶ Tocar'; $('#bmStatus').textContent = 'Parado';
  }
  $('#bmPlay').onclick = () => { userPaused = true; BM.on ? bmStop() : bmPlay(); };
  $('#bmBpm').oninput = e => { setBpm(e.target.value); if (BM.on) $('#bmStatus').textContent = 'Tocando · ' + BM.bpm + ' BPM'; save(); };
  $('#bmPreset').onchange = e => { loadPreset(e.target.value); e.target.value = ''; };
  $('#bmRandom').onclick = randomize;
  $('#bmClear').onclick = () => { P = empty(); renderBM(); save(); };
  /* lembra o beat de cada pessoa neste navegador */
  function save(){ try { localStorage.setItem('brooklyn-beat', JSON.stringify({ P, bpm: BM.bpm })); } catch (e) {} }
  try {
    const s = JSON.parse(localStorage.getItem('brooklyn-beat') || 'null');
    if (s && s.P && KEYS.every(k => Array.isArray(s.P[k]) && s.P[k].length === INST[k].rows.length)) {
      /* só aceita o formato esperado: 16 liga/desliga por linha e BPM dentro do limite */
      P = Object.fromEntries(KEYS.map(k => [k, INST[k].rows.map((_, r) => Array.from({ length: 16 }, (_, i) => Array.isArray(s.P[k][r]) && s.P[k][r][i] === true))]));
      const b = Math.round(Number(s.bpm));
      setBpm(b >= 70 && b <= 170 ? b : 140);
    }
    else loadPreset('trap');
  } catch (e) { loadPreset('trap'); }
  renderBM();

  /* ---------- jogos: utilidades ---------- */
  const getBest = k => { try { return +localStorage.getItem(k) || 0; } catch (e) { return 0; } };
  const setBest = (k, v) => { try { localStorage.setItem(k, String(v)); } catch (e) {} };
  const isActive = id => { const w = $('#w-' + id); return !w.hidden && w.classList.contains('active'); };
  function quietOthers(){ if (A.on) { userPaused = true; pause(); } bmStop(); }

  /* ---------- Cobrinha do Rolê ---------- */
  const SN = { N: 18, c: 20, snake: [], dir: { x: 1, y: 0 }, nd: { x: 1, y: 0 }, food: null, score: 0, alive: false, timer: null, ms: 150 };
  const snCtx = $('#snCanvas').getContext('2d');
  const SN_BASE = coarse ? 210 : 150;  /* no celular começa mais devagar */
  if (coarse) $('#snHint').textContent = 'Usa as setas embaixo ou arrasta o dedo na tela';
  $('#snBest').textContent = getBest('brooklyn-snake');
  function snPlace(){
    let f;
    do { f = { x: Math.floor(Math.random() * SN.N), y: Math.floor(Math.random() * SN.N) }; }
    while (SN.snake.some(p => p.x === f.x && p.y === f.y));
    SN.food = f;
  }
  function snDraw(){
    const g = snCtx, c = SN.c;
    g.fillStyle = '#0e0e0e'; g.fillRect(0, 0, 360, 360);
    g.fillStyle = 'rgba(68,71,255,.35)';
    for (let x = 0; x < SN.N; x++) for (let y = 0; y < SN.N; y++) g.fillRect(x * c + c / 2 - 1, y * c + c / 2 - 1, 2, 2);
    if (SN.food) {
      const fx = SN.food.x * c, fy = SN.food.y * c;
      g.fillStyle = '#ffffff'; g.fillRect(fx + 7, fy + 2, 6, 6);
      g.fillStyle = '#0003FF'; g.fillRect(fx + 4, fy + 9, 12, 9);
      g.fillStyle = '#4447FF'; g.fillRect(fx + 2, fy + 9, 3, 6); g.fillRect(fx + 15, fy + 9, 3, 6);
    }
    SN.snake.forEach((p, i) => {
      g.fillStyle = i === 0 ? '#ffffff' : (i % 2 ? '#d4d4d4' : '#ffffff');
      g.fillRect(p.x * c + 1, p.y * c + 1, c - 2, c - 2);
    });
    const h = SN.snake[0];
    if (h) {
      g.fillStyle = '#181818';
      const cx = h.x * c + c / 2, cy = h.y * c + c / 2, d = SN.dir;
      const ox = d.y !== 0 ? 4 : 0, oy = d.x !== 0 ? 4 : 0;
      g.fillRect(cx + d.x * 4 - ox - 1.5, cy + d.y * 4 - oy - 1.5, 3, 3);
      g.fillRect(cx + d.x * 4 + ox - 1.5, cy + d.y * 4 + oy - 1.5, 3, 3);
    }
  }
  function snStart(){
    initAudio(); if (A.ctx) A.ctx.resume();
    quietOthers();
    SN.snake = [{ x: 8, y: 9 }, { x: 7, y: 9 }, { x: 6, y: 9 }];
    SN.dir = { x: 1, y: 0 }; SN.nd = SN.dir; SN.q = []; SN.score = 0; SN.ms = SN_BASE; SN.alive = true;
    snPlace(); $('#snScore').textContent = 0; $('#snSpeed').textContent = 1;
    $('#snOver').hidden = true; $('#snStatus').textContent = 'Jogando';
    clearInterval(SN.timer); SN.timer = setInterval(snStep, SN.ms);
    snDraw();
  }
  function snEnd(quiet){
    SN.alive = false; clearInterval(SN.timer);
    if (quiet) { $('#snOver').hidden = false; $('#snStatus').textContent = 'Pausado'; return; }
    if (A.ctx) { const t = A.ctx.currentTime; [660, 494, 370, 247].forEach((f, i) => osc('square', f, t + i * 0.12, 0.14, 0.25, 0.12)); }
    const best = Math.max(getBest('brooklyn-snake'), SN.score);
    setBest('brooklyn-snake', best); $('#snBest').textContent = best;
    $('#snTitle').textContent = 'Fim do rolê';
    $('#snMsg').textContent = SN.score === 1 ? 'Você juntou 1 pessoa. Dá pra chamar mais gente.' : `Você juntou ${SN.score} pessoas pro rolê.`;
    $('#snStart').textContent = 'Jogar de novo';
    $('#snOver').hidden = false; $('#snStatus').textContent = 'Fim de jogo';
  }
  function snStep(){
    if ($('#w-cobrinha').hidden) return snEnd(true);
    if (SN.q.length) SN.dir = SN.q.shift();
    const h = { x: SN.snake[0].x + SN.dir.x, y: SN.snake[0].y + SN.dir.y };
    const eat = SN.food && h.x === SN.food.x && h.y === SN.food.y;
    const body = eat ? SN.snake : SN.snake.slice(0, -1);
    if (h.x < 0 || h.y < 0 || h.x >= SN.N || h.y >= SN.N || body.some(p => p.x === h.x && p.y === h.y)) { snDraw(); return snEnd(false); }
    SN.snake.unshift(h);
    if (eat) {
      SN.score++; $('#snScore').textContent = SN.score; pop(); snPlace();
      if (SN.score % 3 === 0 && SN.ms > (coarse ? 100 : 70)) {
        SN.ms -= coarse ? 10 : 12; clearInterval(SN.timer); SN.timer = setInterval(snStep, SN.ms);
        $('#snSpeed').textContent = Math.round((SN_BASE - SN.ms) / (coarse ? 10 : 12)) + 1;
      }
    } else SN.snake.pop();
    snDraw();
  }
  function snTurn(x, y){
    if (!SN.alive) return;
    /* fila de até 2 curvas, pra toque rápido não se perder */
    const last = SN.q.length ? SN.q[SN.q.length - 1] : SN.dir;
    if ((x === -last.x && y === -last.y) || (x === last.x && y === last.y) || SN.q.length >= 2) return;
    SN.q.push({ x, y });
  }
  $('#snStart').onclick = snStart;
  $$('.dpad button').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); const [x, y] = b.dataset.dir.split(',').map(Number); snTurn(x, y); }));
  let swipe = null;
  $('#snStage').addEventListener('pointerdown', e => { swipe = { x: e.clientX, y: e.clientY }; });
  $('#snStage').addEventListener('pointerup', e => {
    if (!swipe) return;
    const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y; swipe = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    Math.abs(dx) > Math.abs(dy) ? snTurn(Math.sign(dx), 0) : snTurn(0, Math.sign(dy));
  });
  snDraw();

  /* ---------- Segura o Flash ---------- */
  const FL = { on: false, t0: 0, notes: [], score: 0, combo: 0, maxCombo: 0, perf: 0, good: 0, near: 0, miss: 0, step: 0, next: 0, timer: null, raf: 0, judge: null, total: 0 };
  const FL_SP = 0.125, FL_BARS = 12, HIT = 90, FL_LEAD = 1.6;
  const CHART = [[0,8],[0,8],[0,4,8,12],[0,4,8,12],[0,6,8,12],[0,6,8,12],[0,3,6,8,12,14],[0,4,8,10,12],[0,3,6,8,11,12],[0,4,8,10,12,14],[0,3,6,8,11,12,14,15],[0,2,4,6,8,10,12]];
  const ROOTS = [36, 36, 32, 31];
  const flCtx = $('#flCanvas').getContext('2d');
  $('#flBest').textContent = getBest('brooklyn-flash');
  const shutter = t => { noise(t, 'highpass', 3000, 0.55, 0.05); osc('square', 2600, t, 0.04, 0.12, 0.03); noise(t + 0.06, 'bandpass', 1200, 0.25, 0.04); };
  function flHud(){ $('#flScore').textContent = FL.score; $('#flCombo').textContent = FL.combo; }
  function flStart(){
    if (!initAudio()) return;
    A.ctx.resume(); quietOthers();
    Object.assign(FL, { on: true, score: 0, combo: 0, maxCombo: 0, perf: 0, good: 0, near: 0, miss: 0, judge: null });
    FL.t0 = A.ctx.currentTime + 0.15;
    FL.notes = [];
    CHART.forEach((steps, b) => steps.forEach(s => FL.notes.push({ t: FL.t0 + (b + 1) * 16 * FL_SP + s * FL_SP, done: false })));
    FL.total = FL.notes.length;
    FL.step = 0; FL.next = FL.t0;
    clearInterval(FL.timer); FL.timer = setInterval(flSched, 25); flSched();
    $('#flOver').hidden = true; $('#flStatus').textContent = 'Jogando'; flHud();
    cancelAnimationFrame(FL.raf); flLoop();
  }
  function flSched(){
    const last = (FL_BARS + 1) * 16 + 4;
    while (FL.on && FL.step < last && FL.next < A.ctx.currentTime + 0.12) {
      const n = FL.step, bar = Math.floor(n / 16), st = n % 16, t = FL.next;
      if (bar === 0) { if (st % 4 === 0) osc('square', st === 0 ? 1760 : 1320, t, 0.05, 0.2, 0.04); hat(t, 0.1); }
      else if (bar <= FL_BARS) {
        if (st % 2 === 0) hat(t, st % 4 === 0 ? 0.15 : 0.1);
        if (st === 0 || st === 10) kickD(t);
        if (st === 8) snare(t);
        if (st === 0) b808(t, ROOTS[(bar - 1) % 4]);
        if (bar >= 9 && (st === 13 || st === 15)) hat(t, 0.09);
      } else if (st === 0) { kickD(t); b808(t, 36); }
      FL.next += FL_SP; FL.step++;
    }
  }
  function flJudge(text){ FL.judge = { text, t: A.ctx.currentTime }; }
  function flHit(){
    if (!FL.on) return;
    const t = A.ctx.currentTime;
    shutter(t + 0.005);
    /* desconta o atraso do áudio/tela, maior no celular */
    const now = t - (A.ctx.outputLatency || 0) - (A.ctx.baseLatency || 0) - (coarse ? 0.03 : 0);
    const W1 = coarse ? 0.075 : 0.055, W2 = coarse ? 0.14 : 0.1, W3 = coarse ? 0.2 : 0.15;
    const f = $('#flFlash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
    let best = null, bd = 1;
    FL.notes.forEach(n => { if (!n.done) { const d = Math.abs(n.t - now); if (d < bd) { bd = d; best = n; } } });
    if (!best || bd > W3) { FL.combo = 0; flJudge('Cedo demais'); flHud(); return; }
    best.done = true; FL.combo++; FL.maxCombo = Math.max(FL.maxCombo, FL.combo);
    const mult = 1 + Math.floor(FL.combo / 10);
    if (bd <= W1) { FL.perf++; FL.score += 100 * mult; flJudge('Perfeito'); }
    else if (bd <= W2) { FL.good++; FL.score += 50 * mult; flJudge('Boa'); }
    else { FL.near++; FL.score += 20 * mult; flJudge('Quase'); }
    flHud();
  }
  function flStop(quiet){
    FL.on = false; clearInterval(FL.timer); cancelAnimationFrame(FL.raf);
    if (quiet) { $('#flOver').hidden = false; $('#flStatus').textContent = 'Pausado'; return; }
    const acc = (FL.perf + FL.good * 0.6 + FL.near * 0.3) / FL.total;
    const title = acc >= 0.9 ? 'Fotógrafo oficial da BROOKLYN' : acc >= 0.7 ? 'Flash na medida' : acc >= 0.4 ? 'Foto tremida' : 'Esqueceu a tampa da lente';
    const best = Math.max(getBest('brooklyn-flash'), FL.score);
    setBest('brooklyn-flash', best); $('#flBest').textContent = best;
    $('#flTitle').textContent = title;
    $('#flMsg').textContent = `${FL.score} pontos · ${FL.perf} perfeitos, ${FL.good} boas, ${FL.miss} perdidos · maior combo ${FL.maxCombo}`;
    $('#flStart').textContent = 'Jogar de novo';
    $('#flOver').hidden = false; $('#flStatus').textContent = 'Fim de jogo';
  }
  function drawOO(g, x, y, r, fill){
    g.fillStyle = fill; g.strokeStyle = '#ffffff'; g.lineWidth = 2;
    [-r * 0.55, r * 0.55].forEach(o => { g.beginPath(); g.ellipse(x + o, y, r * 0.62, r, -0.35, 0, Math.PI * 2); g.fill(); g.stroke(); });
  }
  function flLoop(){
    if ($('#w-flash').hidden) return flStop(true);
    const g = flCtx, W = 560, H = 200, now = A.ctx.currentTime, pps = (W - HIT) / FL_LEAD, mid = 104;
    g.fillStyle = '#0e0e0e'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1f1f1f'; g.fillRect(0, mid - 34, W, 68);
    /* linhas de compasso */
    const beat = 4 * FL_SP;
    for (let k = Math.floor((now - FL.t0) / beat); k < Math.floor((now - FL.t0) / beat) + 10; k++) {
      const x = HIT + (FL.t0 + k * beat - now) * pps;
      if (x < 0 || x > W) continue;
      g.fillStyle = k % 4 === 0 ? 'rgba(255,255,255,.28)' : 'rgba(255,255,255,.1)';
      g.fillRect(x - 1, mid - 34, 2, 68);
    }
    /* zona do flash, pulsa no tempo */
    const ph = ((now - FL.t0) / beat) % 1, pulse = ph >= 0 && ph < 0.15 ? 4 : 0;
    g.strokeStyle = '#ffffff'; g.lineWidth = 3;
    g.strokeRect(HIT - 30 - pulse, mid - 30 - pulse, 60 + pulse * 2, 60 + pulse * 2);
    g.fillStyle = 'rgba(255,255,255,.6)'; g.font = '12px "DM Sans", sans-serif'; g.textAlign = 'center';
    g.fillText('FLASH', HIT, mid + 50);
    /* notas */
    FL.notes.forEach(n => {
      if (n.done) return;
      if (now - n.t > (coarse ? 0.26 : 0.18)) { n.done = true; FL.miss++; FL.combo = 0; flJudge('Perdeu'); flHud(); return; }
      const x = HIT + (n.t - now) * pps;
      if (x > W + 40) return;
      drawOO(g, x, mid, 16, '#0003FF');
    });
    /* contagem */
    const intoCount = now - FL.t0;
    if (intoCount < 16 * FL_SP && intoCount > -0.2) {
      const b = Math.max(0, Math.floor(intoCount / beat));
      g.fillStyle = '#ffffff'; g.font = '48px Anton, Impact, sans-serif'; g.textAlign = 'center';
      g.fillText(['3', '2', '1', 'VAI'][b] || '', W / 2, 60);
    }
    /* julgamento */
    if (FL.judge) {
      const a = 1 - (now - FL.judge.t) / 0.5;
      if (a > 0) {
        g.globalAlpha = a; g.fillStyle = FL.judge.text === 'Perfeito' ? '#ffffff' : FL.judge.text === 'Boa' ? '#4447FF' : '#8a8a8a';
        g.font = '28px Anton, Impact, sans-serif'; g.textAlign = 'left';
        g.fillText(FL.judge.text.toUpperCase(), HIT + 46, mid - 42 - (1 - a) * 10);
        g.globalAlpha = 1;
      }
    }
    if (FL.combo >= 10) { g.fillStyle = '#4447FF'; g.font = '14px "DM Sans", sans-serif'; g.textAlign = 'right'; g.fillText('x' + (1 + Math.floor(FL.combo / 10)) + ' combo', W - 12, 22); }
    const lastT = FL.notes.length ? FL.notes[FL.notes.length - 1].t : 0;
    if (now > lastT + 0.9) return flStop(false);
    FL.raf = requestAnimationFrame(flLoop);
  }
  $('#flStart').onclick = flStart;
  $('#flBtn').addEventListener('pointerdown', e => { e.preventDefault(); flHit(); });
  $('#flStage').addEventListener('pointerdown', e => { if (!e.target.closest('.g-over')) flHit(); });
  (function flIdle(){
    const g = flCtx; g.fillStyle = '#0e0e0e'; g.fillRect(0, 0, 560, 200);
    g.fillStyle = '#1f1f1f'; g.fillRect(0, 70, 560, 68);
    g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.strokeRect(HIT - 30, 74, 60, 60);
    [200, 300, 420].forEach(x => drawOO(g, x, 104, 16, '#0003FF'));
  })();

  /* teclado dos jogos (e Esc fecha a janela da frente) */
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { const w = $('#desktop .win.active:not([hidden])'); if (w) { close(w); return; } }
    if (isActive('cobrinha') && SN.alive) {
      const k = { ArrowUp: [0, -1], w: [0, -1], W: [0, -1], ArrowDown: [0, 1], s: [0, 1], S: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0], ArrowRight: [1, 0], d: [1, 0], D: [1, 0] }[e.key];
      if (k) { e.preventDefault(); snTurn(k[0], k[1]); }
    }
    if (isActive('flash') && FL.on && (e.code === 'Space' || e.key === 'Enter' || e.key === 'f' || e.key === 'j') && !e.repeat) { e.preventDefault(); flHit(); }
  });

  /* copiar link do grupo */
  $('#copyLink').onclick = () => {
    const inp = $('#grupoLink'), s = $('#grupoStatus');
    const fallback = () => { inp.focus(); inp.select(); s.textContent = 'Link selecionado. Use Ctrl+C pra copiar'; };
    try {
      navigator.clipboard.writeText(inp.value).then(() => { s.textContent = 'Link copiado'; }, fallback);
    } catch (e) { fallback(); }
  };

  /* menu iniciar */
  const sm = $('#startmenu'), st = $('#start');
  function closeStart(){ sm.hidden = true; st.setAttribute('aria-expanded','false'); }
  st.onclick = e => { e.stopPropagation(); sm.hidden = !sm.hidden; st.setAttribute('aria-expanded', String(!sm.hidden)); };
  document.addEventListener('pointerdown', e => { if (!sm.hidden && !e.target.closest('#startmenu,#start')) closeStart(); });
  $('#shutdown').onclick = () => { closeStart(); pause(); bmStop(); $('#off').hidden = false; };
  $('#off').onclick = () => { $('#off').hidden = true; };

  /* relógio */
  const tick = () => { const d = new Date(); $('#clock').textContent = d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}); };
  tick(); setInterval(tick, 15000);

  /* instalação */
  const steps = ['Reunindo informações necessárias…','Carregando os graves…','Ajustando o flash da câmera…','Chamando quem vai contigo…','Abrindo a pista…'];
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let p = 0, si = 0;
  let done = false;
  const finish = () => {
    if (done) return; done = true; clearInterval(iv); $('#setup').remove();
    const d = $('#desktop');
    if (!small()) {
      const pl = $('#w-player');
      pl.hidden = false; pl.dataset.placed = '1';
      pl.style.left = Math.max(12, d.clientWidth - pl.offsetWidth - 28) + 'px';
      pl.style.top = Math.max(12, d.clientHeight - pl.offsetHeight - 120) + 'px';
      focus(pl);
    }
    const g = $('#w-grupo');
    g.hidden = false; g.dataset.placed = '1';
    g.style.left = Math.max(12, (d.clientWidth - g.offsetWidth) / 2) + 'px';
    g.style.top = Math.max(12, (d.clientHeight - g.offsetHeight) / 2 - 20) + 'px';
    focus(g);
    nudge();
    revealMsgs();
    /* o beat de fundo entra depois da chamada */
    setTimeout(() => {
      if (!userPaused && !BM.on) { document.removeEventListener('click', firstGesture, true); play(); }
    }, 5200);
  };
  const iv = setInterval(() => {
    p = Math.min(100, p + (reduce ? 25 : 7 + Math.random() * 9));
    $('#bar').style.width = p + '%';
    const ns = Math.min(steps.length - 1, Math.floor(p / 100 * steps.length));
    if (ns !== si) { si = ns; $('#step').textContent = steps[si]; }
    if (p >= 100) {
      clearInterval(iv);
      $('#step').textContent = 'Instalação concluída. Clica em Concluir.';
      const b = $('#skip'); b.textContent = 'Concluir'; b.classList.remove('sec'); b.focus();
    }
  }, 260);
  $('#skip').onclick = finish;

  /* ---------- Messenger: chamar atenção + mensagens ---------- */
  function nudgeSound(){
    if (!initAudio()) return;
    A.ctx.resume();
    const t = A.ctx.currentTime + 0.03;
    for (let i = 0; i < 4; i++) {
      const s = t + i * 0.13;
      osc('square', 1500, s, 0.12, 0.55, 0.1, 520);
      osc('sawtooth', 240, s, 0.13, 0.5, 0.12, 90);
      noise(s, 'lowpass', 500, 0.7, 0.1);
    }
    osc('square', 880, t + 0.6, 0.16, 0.5, 0.15, 1320);
    osc('square', 1175, t + 0.76, 0.3, 0.5, 0.28, 1760);
  }
  const pop = () => { if (A.ctx) osc('sine', 900, A.ctx.currentTime + 0.01, 0.14, 0.35, 0.12, 1400); };
  function nudge(){
    const g = $('#w-grupo');
    if (g.hidden) open('grupo');
    nudgeSound();
    g.classList.remove('nudge'); void g.offsetWidth; g.classList.add('nudge');
  }
  $('#w-grupo').addEventListener('animationend', e => e.currentTarget.classList.remove('nudge'));
  $('#nudgeBtn').onclick = nudge;
  function revealMsgs(){
    const msgs = $$('#msgs [data-msg]'), ty = $('#typing');
    if (reduce) return;
    msgs.forEach(m => m.hidden = true);
    let i = 0;
    const nextMsg = () => {
      if (i >= msgs.length) { ty.hidden = true; return; }
      ty.hidden = false;
      setTimeout(() => { msgs[i].hidden = false; msgs[i].after(ty); pop(); i++; ty.hidden = true; setTimeout(nextMsg, 450); }, i === 0 ? 1300 : 1000);
    };
    nextMsg();
  }
})();
