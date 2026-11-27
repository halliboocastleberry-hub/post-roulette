// The Post Roulette shuffle wheel: your photos sit in round bubbles around a circle,
// the circle whips around while the photos shuffle, slows down, and stops on your next post
// under the pointer at the top.
const TAU = Math.PI * 2;
const easeOut = t => 1 - Math.pow(1 - t, 3.2);
const cache = new Map();

function loadImg(src) {
  if (!src) return Promise.resolve(null);
  if (cache.has(src)) return cache.get(src);
  const p = new Promise(resolve => { const img = new Image(); img.onload = () => resolve(img); img.onerror = () => resolve(null); img.src = src; });
  cache.set(src, p); return p;
}
const srcOf = m => m?.kind === 'video' ? (m?.thumb || '') : (m?.url || m?.thumb || '');
// Use the full photo already decoded in memory so the tiles stay sharp; videos get a large frame grab.
function sharp(m) {
  const el = m?.element;
  if (el && (el instanceof HTMLCanvasElement || (el instanceof HTMLImageElement && el.complete && el.naturalWidth))) return Promise.resolve(el);
  if (el instanceof HTMLVideoElement && el.readyState >= 2 && el.videoWidth) {
    const k = Math.min(1, 720 / Math.max(el.videoWidth, el.videoHeight)), c = document.createElement('canvas');
    c.width = Math.round(el.videoWidth * k); c.height = Math.round(el.videoHeight * k);
    try { c.getContext('2d').drawImage(el, 0, 0, c.width, c.height); return Promise.resolve(c); } catch {}
  }
  return loadImg(srcOf(m));
}
const shuffled = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function tile(ctx, x, y, r) { const k = r * .38; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - r, y - r, r * 2, r * 2, k) : ctx.rect(x - r, y - r, r * 2, r * 2); }
function cover(ctx, img, x, y, size) {
  const k = Math.max(size / img.width, size / img.height);
  ctx.drawImage(img, x - img.width * k / 2, y - img.height * k / 2, img.width * k, img.height * k);
}

// Draws the whole wheel. `slots` are images (or null) in their bubbles; slot 0 sits at the top when rot = 0.
function paint(ctx, w, h, dpr, s) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
  const cx = w / 2, cy = h / 2 + h * .03, R = Math.min(w, h) * .43, n = s.slots.length, slice = TAU / n;
  // disc
  const disc = ctx.createRadialGradient(cx, cy - R * .2, R * .1, cx, cy, R * 1.05);
  disc.addColorStop(0, '#16291e'); disc.addColorStop(1, '#0a130e');
  ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(cx, cy, R * 1.04, 0, TAU); ctx.fill();
  ctx.strokeStyle = s.fast ? '#c5ff6380' : '#c5ff6345'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, R * 1.04, 0, TAU); ctx.stroke();
  ctx.strokeStyle = '#c5ff631f'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, R * .72, 0, TAU); ctx.stroke();
  // spokes
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(s.rot);
  ctx.strokeStyle = '#c5ff6314'; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i * slice + slice / 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * .3, Math.sin(a) * R * .3); ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R); ctx.stroke(); }
  ctx.restore();
  // photo bubbles
  const br = R * .2;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + s.rot + i * slice, x = cx + Math.cos(a) * R * .72, y = cy + Math.sin(a) * R * .72;
    const pop = Math.min(1, Math.max(0, (s.fill * 1.3 - i / n) * 4)); if (pop <= 0) continue;
    const lit = s.landed && i === 0, r = br * (.5 + .5 * pop) * (lit ? 1.12 : 1);
    ctx.save(); ctx.globalAlpha = pop;
    ctx.shadowColor = lit ? '#c5ff63' : '#000a'; ctx.shadowBlur = lit ? 26 : 12;
    ctx.fillStyle = '#1d2a22'; tile(ctx, x, y, r); ctx.fill(); ctx.shadowBlur = 0;
    tile(ctx, x, y, r); ctx.clip();
    if (s.slots[i]) cover(ctx, s.slots[i], x, y, r * 2);
    if (s.flash[i] > 0) { ctx.fillStyle = `rgba(197,255,99,${s.flash[i] * .35})`; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
    ctx.restore();
    ctx.save(); ctx.globalAlpha = pop; ctx.strokeStyle = lit ? '#c5ff63' : '#e9eee2'; ctx.lineWidth = lit ? 4 : 2;
    tile(ctx, x, y, r); ctx.stroke(); ctx.restore();
  }
  // centre hub: shows SHUFFLE at rest, flickers through photos while spinning
  const hr = R * .3;
  ctx.save(); ctx.shadowColor = '#c5ff6355'; ctx.shadowBlur = s.fast ? 30 : 14;
  ctx.fillStyle = '#0b1510'; ctx.beginPath(); ctx.arc(cx, cy, hr, 0, TAU); ctx.fill(); ctx.restore();
  if (s.hub) {
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, hr - 3, 0, TAU); ctx.clip(); ctx.globalAlpha = .9; cover(ctx, s.hub, cx, cy, hr * 2); ctx.restore();
  } else {
    ctx.fillStyle = '#c5ff63'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 ${hr * .62}px Studio, Arial, sans-serif`; ctx.fillText('⌘', cx, cy - hr * .14);
    ctx.font = `700 ${Math.max(8, hr * .17)}px Studio, Arial, sans-serif`; ctx.fillText('S H U F F L E', cx, cy + hr * .45);
  }
  ctx.strokeStyle = '#c5ff6399'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, hr, 0, TAU); ctx.stroke();
  // pointer at the top
  const py = cy - R * 1.04 - 4;
  ctx.fillStyle = '#c5ff63'; ctx.shadowColor = '#c5ff63'; ctx.shadowBlur = s.landed ? 22 : 8;
  ctx.beginPath(); ctx.moveTo(cx, py + R * .13); ctx.lineTo(cx - R * .08, py - R * .03); ctx.lineTo(cx + R * .08, py - R * .03); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
}

function sizeCanvas(canvas) {
  const box = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 3);
  const w = Math.max(1, box.width), h = Math.max(1, box.height);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  return { w, h, dpr };
}

const SLOTS = 8;

// The resting wheel on the home screen: drifts slowly and swaps a photo now and then.
export function createIdleWheel(canvas, { onTap } = {}) {
  const ctx = canvas.getContext('2d');
  let raf = 0, items = [], imgs = [], queue = [], last = 0, nextSwap = 0;
  const s = { slots: Array(SLOTS).fill(null), flash: Array(SLOTS).fill(0), rot: 0, fill: 1, hub: null, landed: false, fast: false };
  canvas.addEventListener('click', e => {
    const b = canvas.getBoundingClientRect(), dx = e.clientX - b.left - b.width / 2, dy = e.clientY - b.top - b.height * .53;
    if (Math.hypot(dx, dy) < Math.min(b.width, b.height) * .43 * 1.05) onTap?.();
  });
  async function setItems(list) {
    const key = list.map(m => m.id).join('|'); if (key === items.map(m => m.id).join('|') && imgs.length) return;
    items = list; imgs = (await Promise.all(list.slice(0, 40).map(sharp))).filter(Boolean);
    queue = shuffled(imgs); s.slots = s.slots.map((_, i) => imgs.length ? imgs[i % imgs.length] : null);
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, Math.max(0, (now - (last || now)) / 1000)); last = now;
    s.rot += dt * .18; s.flash = s.flash.map(f => Math.max(0, f - dt * 2.5));
    if (imgs.length > SLOTS && now > nextSwap) { nextSwap = now + 1400; const i = Math.floor(Math.random() * SLOTS); if (!queue.length) queue = shuffled(imgs); s.slots[i] = queue.pop(); s.flash[i] = 1; }
    const { w, h, dpr } = sizeCanvas(canvas); paint(ctx, w, h, dpr, s);
  }
  return {
    async show(list) { await setItems(list); if (!raf) { last = 0; raf = requestAnimationFrame(frame); } },
    hide() { cancelAnimationFrame(raf); raf = 0; },
  };
}

// The full-screen spin.
export function createWheel(root) {
  const canvas = root.querySelector('canvas'), ctx = canvas.getContext('2d');
  const winnerImg = root.querySelector('.wheel-winner'), label = root.querySelector('.wheel-label');
  let audio = null;
  const click = (pitch = 1) => {
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
      o.type = 'triangle'; o.frequency.value = 1500 * pitch; g.gain.setValueAtTime(.06, t); g.gain.exponentialRampToValueAtTime(.0001, t + .035);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .05);
    } catch {}
  };

  async function spin({ items, winnerId, reduced = false, onTick }) {
    const winner = items.find(m => m.id === winnerId) || items[0];
    const pool = items.length > 60 ? [winner, ...shuffled(items.filter(m => m !== winner)).slice(0, 59)] : items;
    const pairs = (await Promise.all(pool.map(async m => [m, await sharp(m)]))).filter(p => p[1]);
    const imgs = pairs.map(p => p[1]), winImg = pairs.find(p => p[0] === winner)?.[1] || imgs[0] || null;
    let queue = shuffled(imgs);
    const next = () => { if (!queue.length) queue = shuffled(imgs); return queue.pop() || null; };
    root.hidden = false; root.classList.remove('done'); winnerImg.hidden = true; label.textContent = 'Loading your moments…';
    const { w, h, dpr } = sizeCanvas(canvas);
    const s = { slots: Array.from({ length: SLOTS }, next), flash: Array(SLOTS).fill(0), rot: 0, fill: 0, hub: null, landed: false, fast: false };
    const turns = reduced ? 0 : 5 + Math.floor(Math.random() * 2), finalRot = turns * TAU;
    const loadMs = reduced ? 0 : 650, spinMs = reduced ? 0 : 4800;
    if (reduced) s.slots[0] = winImg;
    const t0 = performance.now(); let lastFill = 0, prevRot = 0, lastHub = 0;
    const crossed = (from, to, i, at) => { const k = i * TAU / SLOTS - at; return Math.floor((from + k) / TAU) !== Math.floor((to + k) / TAU); };
    await new Promise(resolve => {
      const frame = now => {
        const t = now - t0;
        s.flash = s.flash.map(f => Math.max(0, f - .06));
        if (t < loadMs) {
          s.fill = t / loadMs; const f = Math.floor(s.fill * SLOTS); if (f !== lastFill) { lastFill = f; click(.7); }
        } else {
          s.fill = 1; label.textContent = 'Shuffling your camera roll…';
          const p = Math.min(1, (t - loadMs) / Math.max(1, spinMs)), rot = finalRot * easeOut(p);
          s.fast = p < .8;
          for (let i = 0; i < SLOTS; i++) {
            // a bubble swaps its photo each time it passes the bottom, so the gallery keeps shuffling
            if (crossed(prevRot, rot, i, Math.PI)) {
              s.slots[i] = (i === 0 && finalRot - rot < TAU) ? winImg : next(); s.flash[i] = 1;
            }
            // tick as each bubble passes under the pointer
            if (crossed(prevRot, rot, i, 0)) { click(1 + (1 - p) * .5); onTick?.(); }
          }
          prevRot = rot; s.rot = rot;
          // the hub flickers through photos, slower as the wheel slows
          if (p < .92 && now - lastHub > 40 + p * p * 260) { lastHub = now; s.hub = next(); }
          if (p >= .92) s.hub = null;
          if (p >= 1) { s.rot = finalRot; s.slots[0] = winImg; s.landed = true; s.fast = false; paint(ctx, w, h, dpr, s); return resolve(); }
        }
        paint(ctx, w, h, dpr, s); requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    navigator.vibrate?.([12, 40, 22]);
    label.textContent = 'It landed on…';
    winnerImg.src = srcOf(winner); winnerImg.hidden = false;
    await new Promise(r => setTimeout(r, reduced ? 60 : 450));
    root.classList.add('done');
    await new Promise(r => setTimeout(r, reduced ? 200 : 1200));
    root.hidden = true; root.classList.remove('done');
    return winner;
  }
  return { spin };
}

// Quick content directions to go with the photo the wheel lands on (written prompts, not image analysis).
const IDEAS = [
  ['Post it as a photo dump with a few more from that day.', 'Photo dump from a day I almost forgot.'],
  ['Use it to open a storytime about what happened next.', 'Storytime: this was the moment everything changed.'],
  ['Make it the first shot of a “day in my life”.', 'A day in my life, starting right here.'],
  ['Pair it with one lesson you learned around this time.', 'Something this season taught me…'],
  ['Turn it into a then-vs-now throwback.', 'Throwback to this moment. Look at us now.'],
  ['Ask your followers a question about it.', 'Be honest — would you have done the same?'],
  ['Give it a POV caption.', 'POV: you finally post what’s in your camera roll.'],
  ['Point out the little detail nobody notices.', 'It’s in the details.'],
  ['Make it a quiet flex: what it took to get here.', 'Nobody saw the work behind this one.'],
  ['Use it as a soft reminder for your audience.', 'Your camera roll is full of content. Post it.'],
];
const VIDEO_IDEAS = [
  ['Keep the best six seconds and add a voiceover.', 'Let me tell you about this moment…'],
  ['Slow it down and let the moment breathe.', 'Some moments deserve to be watched twice.'],
  ['Put a POV hook on the first second.', 'POV: you almost didn’t record this.'],
];
export function contentIdea(item) {
  const list = item?.kind === 'video' ? VIDEO_IDEAS : IDEAS;
  const [hint, caption] = list[Math.floor(Math.random() * list.length)];
  return { hint, caption };
}
