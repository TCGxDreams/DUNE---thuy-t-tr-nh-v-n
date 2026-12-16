// ===== DUNE SAGA: INTERACTIONS =====

const docEl = document.documentElement;
const body = document.body;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(pointer: fine)').matches;
const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));

// ===== LANGUAGE (VI default, EN from i18n.js) =====
const EN = window.DUNE_I18N_EN || {};
const i18nEls = Array.from(document.querySelectorAll('[data-i18n]'));
const viText = new Map(i18nEls.map(el => [el, el.innerHTML]));
const viByKey = { 'hud.open': 'Mở đầu' };
i18nEls.forEach(el => {
  if (!(el.dataset.i18n in viByKey)) viByKey[el.dataset.i18n] = el.textContent.trim();
});
const metaDesc = document.querySelector('meta[name="description"]');
const viMeta = { title: document.title, description: metaDesc ? metaDesc.content : '' };
const langBtns = document.querySelectorAll('.lang-btn');
let lang = localStorage.getItem('dune-lang') === 'en' ? 'en' : 'vi';

function label(key) {
  if (lang === 'en' && key in EN) return EN[key].replace(/<[^>]+>/g, ' ').trim();
  return viByKey[key] || '';
}

function translate(nextLang) {
  lang = nextLang;
  i18nEls.forEach(el => {
    const key = el.dataset.i18n;
    el.innerHTML = lang === 'en' && key in EN ? EN[key] : viText.get(el);
  });
  docEl.lang = lang;
  document.title = lang === 'en' ? EN['meta.title'] || viMeta.title : viMeta.title;
  if (metaDesc) metaDesc.content = lang === 'en' ? EN['meta.description'] || viMeta.description : viMeta.description;
  langBtns.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.lang === lang)));
  document.querySelectorAll('.theme-toggle').forEach(btn =>
    btn.setAttribute('aria-label', lang === 'en' ? 'Switch theme' : 'Đổi giao diện'));
  hudLabel = '';
  splitStatements();
  formatStats();
  layoutHScroll();
  requestTick();
}

function setLang(nextLang) {
  if (nextLang === lang) return;
  localStorage.setItem('dune-lang', nextLang);
  if (reduceMotion) { translate(nextLang); return; }
  body.classList.add('is-switching');
  setTimeout(() => {
    translate(nextLang);
    body.classList.remove('is-switching');
  }, 280);
}

langBtns.forEach(btn => btn.addEventListener('click', () => setLang(btn.dataset.lang)));

// ===== THEME =====
const themeBtns = document.querySelectorAll('#themeToggleBtn, #mobileThemeToggleBtn');

function applyTheme(isLight) {
  body.classList.toggle('light-theme', isLight);
  themeBtns.forEach(btn => {
    const icon = btn.querySelector('i');
    if (!icon) return;
    icon.classList.toggle('fa-sun', !isLight);
    icon.classList.toggle('fa-moon', isLight);
  });
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.content = isLight ? '#E6D6B8' : '#0c0907';
}

applyTheme(localStorage.getItem('dune-theme') === 'light');
themeBtns.forEach(btn => btn.addEventListener('click', () => {
  const isLight = !body.classList.contains('light-theme');
  applyTheme(isLight);
  localStorage.setItem('dune-theme', isLight ? 'light' : 'dark');
}));

// ===== STATEMENTS: WORD BY WORD REVEAL =====
const statements = Array.from(document.querySelectorAll('.split-words'));

function wrapWords(node) {
  Array.from(node.childNodes).forEach(child => {
    if (child.nodeType === Node.TEXT_NODE) {
      const frag = document.createDocumentFragment();
      child.textContent.split(/(\s+)/).forEach(part => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
        const span = document.createElement('span');
        span.className = 'word';
        span.textContent = part;
        frag.appendChild(span);
      });
      child.replaceWith(frag);
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      wrapWords(child);
    }
  });
}

function splitStatements() {
  statements.forEach(el => {
    wrapWords(el);
    el._words = Array.from(el.querySelectorAll('.word'));
  });
}

function updateStatements(vh) {
  statements.forEach(el => {
    if (!el._words) return;
    const rect = el.getBoundingClientRect();
    const progress = clamp((vh * 0.85 - rect.top) / (rect.height + vh * 0.3));
    const lit = Math.round(progress * el._words.length * 1.1);
    el._words.forEach((w, i) => w.classList.toggle('lit', i < lit));
  });
}

// ===== STATS COUNTERS =====
const statNums = Array.from(document.querySelectorAll('.stat-num[data-count]'));

function formatNumber(n) {
  return Math.round(n).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN');
}

function formatStats() {
  statNums.forEach(el => {
    if (el._counting) return;
    el.textContent = formatNumber(Number(el.dataset.count));
  });
}

function countUp(el) {
  if (reduceMotion || el._counted) return;
  el._counted = true;
  el._counting = true;
  const target = Number(el.dataset.count);
  const start = performance.now();
  const duration = 1800;
  const step = now => {
    const t = clamp((now - start) / duration);
    el.textContent = formatNumber(target * (1 - Math.pow(1 - t, 3)));
    if (t < 1) requestAnimationFrame(step);
    else el._counting = false;
  };
  requestAnimationFrame(step);
}

// ===== REVEAL ON SCROLL =====
const revealObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('active');
    entry.target.querySelectorAll('.stat-num[data-count]').forEach(countUp);
    revealObserver.unobserve(entry.target);
  });
}, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });

document.querySelectorAll('.reveal').forEach(el => {
  if (reduceMotion) { el.classList.add('active'); return; }
  revealObserver.observe(el);
});

// ===== FILM SCENES: LETTERBOX AND TITLE CARDS =====
const sceneEls = Array.from(document.querySelectorAll('.scene, .quote-section, .the-end'));

if (reduceMotion) {
  sceneEls.forEach(el => el.classList.add('is-in', 'was-in'));
} else {
  const sceneObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      entry.target.classList.toggle('is-in', entry.isIntersecting);
      if (entry.isIntersecting) entry.target.classList.add('was-in');
    });
  }, { threshold: 0.28 });
  sceneEls.forEach(el => sceneObserver.observe(el));
}

// ===== LOADER: FILM LEADER 3, 2, 1 =====
const loader = document.getElementById('loader');
const leaderNum = document.getElementById('leaderNum');
let loadDone = false;
let seenIntro = false;
try { seenIntro = sessionStorage.getItem('dune-intro') === '1'; } catch (e) { /* storage blocked */ }

function finishLoading() {
  if (loadDone) return;
  loadDone = true;
  loader.classList.add('hidden');
  body.classList.add('is-loaded');
  try { sessionStorage.setItem('dune-intro', '1'); } catch (e) { /* storage blocked */ }
  setTimeout(() => body.classList.add('is-ready'), reduceMotion ? 0 : 3300);
}

if (reduceMotion || seenIntro) {
  loader.classList.add('is-quick');
  setTimeout(finishLoading, reduceMotion ? 0 : 200);
} else {
  let n = 3;
  const countdown = () => {
    if (loadDone) return;
    n -= 1;
    if (n <= 0) { finishLoading(); return; }
    leaderNum.textContent = n;
    setTimeout(countdown, 620);
  };
  setTimeout(countdown, 620);
  loader.addEventListener('click', finishLoading);
}

// ===== CUSTOM CURSOR =====
const cursorDot = document.getElementById('cursorDot');
const cursorRing = document.getElementById('cursorRing');

if (finePointer && !reduceMotion) {
  let mx = -100, my = -100, rx = -100, ry = -100;
  document.addEventListener('mousemove', e => {
    mx = e.clientX; my = e.clientY;
    cursorDot.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
    body.classList.add('has-cursor');
  });
  document.addEventListener('mouseleave', () => body.classList.remove('has-cursor'));
  document.addEventListener('mouseover', e => {
    const hit = e.target.closest('a, button, .era-card, .ticket, .pb');
    cursorRing.classList.toggle('hover', Boolean(hit));
  });
  const followRing = () => {
    rx += (mx - rx) * 0.16;
    ry += (my - ry) * 0.16;
    cursorRing.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
    requestAnimationFrame(followRing);
  };
  followRing();
}

// ===== SOFT SPRITES (dust, spice, sand mounds) =====
function makeSprite(size, stops) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([at, color]) => grad.addColorStop(at, color));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

const spiceSprite = makeSprite(32, [[0, 'rgba(255, 196, 110, 1)'], [0.28, 'rgba(244, 132, 50, 0.6)'], [1, 'rgba(224, 100, 30, 0)']]);
const dustSprite = makeSprite(64, [[0, 'rgba(222, 178, 124, 1)'], [0.4, 'rgba(206, 160, 108, 0.5)'], [1, 'rgba(190, 140, 92, 0)']]);
const moundLight = makeSprite(64, [[0, 'rgba(255, 230, 188, 1)'], [1, 'rgba(255, 230, 188, 0)']]);
const moundShade = makeSprite(64, [[0, 'rgba(38, 18, 6, 1)'], [1, 'rgba(38, 18, 6, 0)']]);

// The cursor is a hand passing through the sand
const pointer = { x: -9999, y: -9999, speed: 0 };
if (finePointer && !reduceMotion) {
  document.addEventListener('mousemove', e => {
    if (pointer.x > -9000) pointer.speed = Math.min(60, Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y));
    pointer.x = e.clientX;
    pointer.y = e.clientY;
  }, { passive: true });
  document.addEventListener('mouseleave', () => { pointer.x = -9999; pointer.y = -9999; });
}

// ===== DRIFTING SAND (whole page, wind follows scroll speed) =====
const sandCanvas = document.getElementById('sandCanvas');
const sctx = sandCanvas.getContext('2d');
let grains = [];
let sandW = window.innerWidth;
let sandH = window.innerHeight;
let lastSandY = window.scrollY;
let gust = 0;

function sizeSand() {
  sandW = window.innerWidth;
  sandH = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  sandCanvas.width = sandW * dpr;
  sandCanvas.height = sandH * dpr;
  sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function makeGrain(initial) {
  const depth = Math.random() * 0.7 + 0.3;
  return {
    x: initial ? Math.random() * sandW : -20 - Math.random() * 120,
    y: Math.random() * sandH,
    depth,
    size: (Math.random() * 1.1 + 0.5) * depth * 1.6,
    drift: Math.random() * 0.5 + 0.3,
    phase: Math.random() * Math.PI * 2,
    alpha: (Math.random() * 0.35 + 0.15) * depth,
    spice: Math.random() < 0.07
  };
}

function drawSand() {
  const y = window.scrollY;
  const dy = clamp(y - lastSandY, -80, 80);
  lastSandY = y;
  gust += (Math.max(Math.abs(dy), pointer.speed * 0.35) - gust) * 0.08;
  pointer.speed *= 0.9;
  const light = body.classList.contains('light-theme');
  const wind = 0.55 + gust * 0.14;
  const streak = gust > 5;

  sctx.clearRect(0, 0, sandW, sandH);
  sctx.fillStyle = light ? 'rgb(118, 76, 30)' : 'rgb(238, 198, 148)';

  for (const g of grains) {
    g.phase += 0.02;
    g.x += (g.drift + wind) * g.depth;
    g.y += Math.sin(g.phase) * 0.25 - dy * 0.3 * g.depth;
    if (g.y < -20) g.y += sandH + 40;
    else if (g.y > sandH + 20) g.y -= sandH + 40;
    if (g.x > sandW + 20) Object.assign(g, makeGrain(false));

    // Grains part around the cursor
    const px = g.x - pointer.x;
    const py = g.y - pointer.y;
    const d2 = px * px + py * py;
    if (d2 < 14400 && d2 > 0.01) {
      const d = Math.sqrt(d2);
      const push = (1 - d / 120) * 2.6 * g.depth;
      g.x += (px / d) * push;
      g.y += (py / d) * push;
    }

    // Spice motes: melange glinting in the air
    if (g.spice) {
      const glow = 0.55 + 0.45 * Math.sin(g.phase * 3);
      if (light) {
        sctx.globalAlpha = g.alpha * glow * 1.6;
        sctx.fillStyle = 'rgb(176, 84, 22)';
        sctx.fillRect(g.x, g.y, g.size * 1.3, g.size * 1.3);
        sctx.fillStyle = 'rgb(118, 76, 30)';
      } else {
        const r = 3 + g.depth * 5;
        sctx.globalAlpha = Math.min(1, g.alpha * 2.4) * glow;
        sctx.drawImage(spiceSprite, g.x - r, g.y - r, r * 2, r * 2);
      }
      continue;
    }

    sctx.globalAlpha = g.alpha;
    if (streak) {
      const len = g.size + gust * 0.9 * g.depth;
      sctx.fillRect(g.x - len, g.y, len, Math.max(0.6, g.size * 0.6));
    } else {
      sctx.fillRect(g.x, g.y, g.size, g.size);
    }
  }
  sctx.globalAlpha = 1;
  requestAnimationFrame(drawSand);
}

if (!reduceMotion) {
  sizeSand();
  const count = Math.round(clamp(sandW * sandH / 13000, 36, 140));
  grains = Array.from({ length: count }, () => makeGrain(true));
  requestAnimationFrame(drawSand);
}

// ===== ARRAKIS: HEAT SHIMMER OVER THE DUNES, AND THE ODD WORMSIGN =====
// Each [data-heat] photo gets a canvas laid over it. Rows of the photo inside the
// heat band ("top bottom", as fractions of the image height) are redrawn with a
// small sideways wobble. [data-worm] sets the line a sandworm travels along.
const hud = document.getElementById('hud');
const heatScenes = [];

function photoMap(h, mRect) {
  const img = h.img;
  const bw = img.offsetWidth;
  const bh = img.offsetHeight;
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  if (!bw || !bh || !nw || !nh) return null;
  if (!h.pos) {
    const op = getComputedStyle(img).objectPosition.split(' ').map(v => parseFloat(v) / 100);
    h.pos = [Number.isFinite(op[0]) ? op[0] : 0.5, Number.isFinite(op[1]) ? op[1] : 0.5];
  }
  const r = img.getBoundingClientRect();
  const fit = Math.max(bw / nw, bh / nh);
  const k = r.width / bw;
  return {
    S: fit * k,
    x0: r.left - mRect.left + (bw - nw * fit) * h.pos[0] * k,
    y0: r.top - mRect.top + (bh - nh * fit) * h.pos[1] * k,
    nh
  };
}

function shimmer(h, m, t, mRect, vh) {
  const yTop = m.y0 + h.band[0] * m.nh * m.S;
  const yBot = m.y0 + h.band[1] * m.nh * m.S;
  const from = Math.max(yTop, -mRect.top, 0);
  const to = Math.min(yBot, vh - mRect.top, h.h);
  if (to <= from) return;
  const step = 2;
  const pad = 8;
  const amp = clamp(h.w / 700, 1.1, 2.4);
  const sx = (-pad - m.x0) / m.S;
  const sw = (h.w + pad * 2) / m.S;
  const sh = (step + 0.6) / m.S;
  for (let y = from; y < to; y += step) {
    const env = Math.pow(Math.sin(((y - yTop) / (yBot - yTop)) * Math.PI), 1.4);
    const v = (y - m.y0) / m.S;
    const dx = amp * env * (0.7 * Math.sin(v * 0.09 + t * 3.2) + 0.3 * Math.sin(v * 0.27 - t * 5.1));
    const dv = (env * 0.8 * Math.sin(v * 0.05 - t * 2.3)) / m.S;
    h.ctx.drawImage(h.img, sx, v + dv, sw, sh, -pad + dx, y, h.w + pad * 2, step + 0.6);
  }
}

function wormsign(h, m, now, mRect, vh) {
  const wm = h.worm;
  const ctx = h.ctx;
  if (!wm.armed) {
    wm.armed = true;
    wm.start = now + (h.media.classList.contains('hero-scene') ? 5200 : 1600) + Math.random() * 2400;
  }
  const lineV = wm.y * m.nh;
  const p = (now - wm.start) / wm.dur;
  let active = false;

  if (p >= 0 && p <= 1) {
    active = true;
    const x = wm.dir > 0 ? (-0.08 + p * 1.16) * h.w : (1.08 - p * 1.16) * h.w;
    const u = (x - m.x0) / m.S;
    const life = (now - wm.start) / 1000;
    const headV = lineV + Math.sin(life * 2.1) * 5;

    // Sand thrown up by the worm: a plume that rises and trails behind
    for (let i = 0; i < 2; i++) {
      wm.dust.push({
        u: u + (Math.random() - 0.5) * 24,
        v: headV - Math.random() * 6,
        vu: -wm.dir * (0.2 + Math.random() * 0.9) + 0.2,
        vv: -(0.35 + Math.random() * 1.1),
        r: 3 + Math.random() * 5,
        grow: 0.1 + Math.random() * 0.2,
        age: 0,
        life: 70 + Math.random() * 90
      });
    }

    // The mound of sand moving over the worm's back
    for (let i = 14; i >= 0; i--) {
      const bu = u - wm.dir * i * 15;
      const bv = lineV + Math.sin(life * 2.1 - i * 0.45) * 5;
      const fade = Math.pow(1 - i / 15, 1.5);
      const bx = m.x0 + bu * m.S;
      const by = m.y0 + bv * m.S;
      const bw = 52 * m.S;
      const bh = 12 * m.S;
      ctx.globalAlpha = 0.5 * fade;
      ctx.drawImage(moundShade, bx - bw / 2, by - bh / 2 + 4 * m.S, bw, bh);
      ctx.globalAlpha = 0.55 * fade;
      ctx.drawImage(moundLight, bx - bw / 2, by - bh / 2 - 2 * m.S, bw, bh * 0.8);
    }

    // The ground trembles while it passes close
    h.media.style.translate = p > 0.2 && p < 0.8 ? `0 ${((Math.random() - 0.5) * 1.4).toFixed(2)}px` : '';
  } else if (p > 1) {
    wm.start = now + 9000 + Math.random() * 7000;
    wm.dir = -wm.dir;
    h.media.style.translate = '';
  }

  for (let i = wm.dust.length - 1; i >= 0; i--) {
    const d = wm.dust[i];
    d.age += 1;
    if (d.age > d.life) { wm.dust.splice(i, 1); continue; }
    d.u += d.vu;
    d.v += d.vv;
    d.vv *= 0.975;
    d.r += d.grow;
    const r = d.r * m.S;
    ctx.globalAlpha = 0.2 * Math.sin((d.age / d.life) * Math.PI);
    ctx.drawImage(dustSprite, m.x0 + d.u * m.S - r, m.y0 + d.v * m.S - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;

  const lineY = mRect.top + m.y0 + lineV * m.S;
  return active && lineY > vh * 0.08 && lineY < vh * 0.95;
}

function drawHeat(now) {
  requestAnimationFrame(drawHeat);
  if (document.hidden) return;
  const vh = window.innerHeight;
  let wormSeen = false;
  for (const h of heatScenes) {
    const mRect = h.media.getBoundingClientRect();
    if (mRect.bottom <= 0 || mRect.top >= vh || !h.img.complete || !h.img.naturalWidth) {
      if (h.dirty) { h.ctx.clearRect(0, 0, h.w, h.h); h.dirty = false; }
      continue;
    }
    const w = Math.round(mRect.width);
    const hh = Math.round(mRect.height);
    if (w !== h.w || hh !== h.h) {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      h.w = w;
      h.h = hh;
      h.canvas.width = Math.round(w * dpr);
      h.canvas.height = Math.round(hh * dpr);
      h.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      h.pos = null;
    }
    const m = photoMap(h, mRect);
    if (!m) continue;
    h.ctx.clearRect(0, 0, h.w, h.h);
    h.dirty = true;
    if (h.band) shimmer(h, m, now / 1000, mRect, vh);
    if (h.worm && wormsign(h, m, now, mRect, vh)) wormSeen = true;
  }
  hud.classList.toggle('is-worm', wormSeen);
}

if (!reduceMotion) {
  document.querySelectorAll('[data-heat], [data-worm]').forEach(media => {
    const img = media.querySelector('.photo');
    if (!img) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'heat';
    canvas.setAttribute('aria-hidden', 'true');
    img.after(canvas);
    heatScenes.push({
      media,
      img,
      canvas,
      ctx: canvas.getContext('2d'),
      band: media.dataset.heat ? media.dataset.heat.split(' ').map(Number) : null,
      worm: media.dataset.worm
        ? { y: Number(media.dataset.worm), armed: false, start: 0, dur: 12000, dir: Math.random() < 0.5 ? 1 : -1, dust: [] }
        : null,
      w: 0,
      h: 0,
      pos: null,
      dirty: false
    });
  });
  if (heatScenes.length) requestAnimationFrame(drawHeat);
}

// ===== HORIZONTAL TIMELINE (a reel of film) =====
const hSection = document.querySelector('.hscroll');
const hTrack = document.getElementById('hTrack');
const hReel = hTrack ? hTrack.parentElement : null;
const hProgress = document.getElementById('hProgress');
const pinQuery = window.matchMedia('(min-width: 901px)');
let hDist = 0;

function layoutHScroll() {
  if (!hSection) return;
  hSection.classList.remove('is-pinned');
  hSection.style.height = '';
  hTrack.style.transform = '';
  hProgress.style.transform = '';
  if (!pinQuery.matches || reduceMotion) return;
  hSection.classList.add('is-pinned');
  const padX = parseFloat(getComputedStyle(hReel).paddingLeft) || 0;
  hDist = hTrack.scrollWidth - (hReel.clientWidth - padX * 2);
  if (hDist <= 0) { hSection.classList.remove('is-pinned'); return; }
  hSection.style.height = `${hDist + window.innerHeight}px`;
}

function updateHScroll() {
  if (!hSection || !hSection.classList.contains('is-pinned')) return;
  const p = clamp(-hSection.getBoundingClientRect().top / hDist);
  hTrack.style.transform = `translate3d(${-p * hDist}px, 0, 0)`;
  hProgress.style.transform = `scaleX(${p})`;
}

// ===== FILM HUD: SCENE NAME AND TIMECODE =====
const hudScene = document.getElementById('hudScene');
const hudTc = document.getElementById('hudTc');
const sceneMarks = Array.from(document.querySelectorAll('[data-scene], [data-scene-title]'));
const filmStart = performance.now();
let hudLabel = '';

function updateHudScene(mid) {
  const mark = sceneMarks.find(s => {
    const r = s.getBoundingClientRect();
    return r.top <= mid && r.bottom > mid;
  });
  if (!mark) return;
  const text = mark.dataset.sceneTitle || label(mark.dataset.scene);
  if (text && text !== hudLabel) {
    hudLabel = text;
    hudScene.textContent = text;
  }
}

function renderTimecode() {
  const running = reduceMotion ? 0 : (performance.now() - filmStart) / (1000 / 24);
  const frames = Math.floor(running + window.scrollY / 2);
  const secs = Math.floor(frames / 24);
  const parts = [Math.floor(secs / 3600), Math.floor(secs / 60) % 60, secs % 60, frames % 24];
  hudTc.textContent = parts.map(n => String(n).padStart(2, '0')).join(':');
}

if (!reduceMotion) setInterval(renderTimecode, 1000 / 24);

// ===== SCROLL-DRIVEN UPDATES =====
const scrollProgress = document.getElementById('scrollProgress');
const navbar = document.getElementById('navbar');
const heroEl = document.getElementById('hero');
const heroContent = document.querySelector('.hero-content');
const heroPhoto = document.querySelector('.hero-photo');
const scenes = Array.from(document.querySelectorAll('.scene'));
const navLinks = Array.from(document.querySelectorAll('.nav-links a[data-section]'));
const navSections = Array.from(document.querySelectorAll('main section[id]'));
const bookSections = Array.from(document.querySelectorAll('.book'));
const rail = document.getElementById('chapterRail');
const railLinks = Array.from(rail.querySelectorAll('a'));

function onScroll() {
  ticking = false;
  const y = window.scrollY;
  const vh = window.innerHeight;
  const maxScroll = docEl.scrollHeight - vh;

  scrollProgress.style.transform = `scaleX(${maxScroll > 0 ? y / maxScroll : 0})`;
  navbar.classList.toggle('scrolled', y > 60);

  // Hero parallax: the photograph drifts slower than the page
  if (!reduceMotion && y < heroEl.offsetHeight) {
    heroPhoto.style.transform = `translate3d(0, ${y * Number(heroPhoto.dataset.speed || 0)}px, 0)`;
    heroContent.style.transform = `translate3d(0, ${y * 0.3}px, 0)`;
    heroContent.style.opacity = String(clamp(1 - y / (vh * 0.65)));
  }

  // Book scenes: progress through each shot drives the photo parallax
  if (!reduceMotion) {
    scenes.forEach(scene => {
      const r = scene.getBoundingClientRect();
      if (r.bottom < -50 || r.top > vh + 50) return;
      scene.style.setProperty('--p', clamp((vh - r.top) / (vh + r.height)).toFixed(3));
    });
  }

  updateHScroll();
  updateStatements(vh);

  // Active nav item, chapter rail and HUD scene
  const mid = vh * 0.45;
  const current = navSections.find(s => {
    const r = s.getBoundingClientRect();
    return r.top <= mid && r.bottom > mid;
  });
  const navKey = current ? current.dataset.nav || current.id : null;
  navLinks.forEach(a => a.classList.toggle('active', a.dataset.section === navKey));

  const currentBook = bookSections.find(s => {
    const r = s.getBoundingClientRect();
    return r.top <= mid && r.bottom > mid;
  });
  rail.classList.toggle('visible', Boolean(currentBook));
  railLinks.forEach(a => a.classList.toggle('active', Boolean(currentBook) && a.dataset.book === currentBook.id));

  updateHudScene(mid);
  if (reduceMotion) renderTimecode();
}

let ticking = false;
function requestTick() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(onScroll);
}

window.addEventListener('scroll', requestTick, { passive: true });
window.addEventListener('resize', () => {
  layoutHScroll();
  if (!reduceMotion) sizeSand();
  requestTick();
});
pinQuery.addEventListener('change', () => { layoutHScroll(); requestTick(); });

// ===== MOBILE MENU =====
const hamburger = document.getElementById('hamburger');
const mobileMenu = document.getElementById('mobileMenu');

function closeMenu() {
  hamburger.classList.remove('active');
  mobileMenu.classList.remove('active');
  body.style.overflow = '';
}

hamburger.addEventListener('click', () => {
  const open = !mobileMenu.classList.contains('active');
  hamburger.classList.toggle('active', open);
  mobileMenu.classList.toggle('active', open);
  body.style.overflow = open ? 'hidden' : '';
});
mobileMenu.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));

// ===== BACK TO TOP =====
document.getElementById('toTop').addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
});

// ===== INIT =====
translate(lang);
renderTimecode();
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => { layoutHScroll(); requestTick(); });
}
window.addEventListener('load', () => { layoutHScroll(); requestTick(); });
