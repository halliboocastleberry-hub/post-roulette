// Post Roulette editor: a phone-first, timeline-based editor (CapCut-style workflow,
// no CapCut branding or engine). It edits the same post format as the main studio,
// renders with the same drawPost(), and saves drafts to the same device storage.
import { templates, sceneAt, clipDurations, makePost } from './roulette-core.mjs';
import { drawPost, dimensions } from './roulette-render.mjs';
import { decodePhoto, selectionSnapshot } from './roulette-media.mjs';
import * as store from './roulette-store.mjs';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const round1 = v => Math.round(v * 10) / 10;
const uid = p => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const icon = id => `<svg><use href="#i-${id}"/></svg>`;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const FAMILIES = { sans: 'Studio, Arial, sans-serif', serif: 'Editorial, Georgia, serif', mono: 'StudioMono, monospace', script: 'Script, cursive' };
const FONTS = [['sans', 'Modern'], ['serif', 'Editorial'], ['mono', 'Mono'], ['script', 'Script']];
const INKS = ['#ffffff', '#111111', '#c5ff63', '#ff4fb4', '#ffd23f', '#69e3e8', '#ff7a3d', '#b9a3ff', '#e64739', '#f1d9cb'];
const TEXT_EFFECTS = [['plain', 'Plain'], ['shadow', 'Shadow'], ['outline', 'Outline'], ['glow', 'Glow'], ['highlight', 'Label'], ['chrome', 'Chrome']];
const MOTIONS = [['still', 'None'], ['rise', 'Rise'], ['pop', 'Pop'], ['typewriter', 'Typewriter'], ['float', 'Float']];
const TRANSITIONS = [['cut', 'Cut'], ['fade', 'Fade'], ['slide', 'Slide'], ['zoom', 'Zoom'], ['wipe', 'Wipe'], ['shutter', 'Shutter']];
const EFFECTS = [['none', 'None'], ['light-leak', 'Light leak'], ['sparkles', 'Sparkles'], ['lightning', 'Lightning'], ['film', 'Film'], ['warm', 'Warm glow'], ['cool', 'Cool tone'], ['mono', 'Black & white'], ['frame', 'Frame']];
const MOTION_PHOTO = [['still', 'Still'], ['push', 'Push in'], ['drift', 'Drift'], ['pan', 'Pan']];
const FILTERS = [
  ['none', 'Original', ''], ['vivid', 'Vivid', 'saturate(1.45) contrast(1.08)'], ['pop', 'Pop', 'saturate(1.9) contrast(1.15)'],
  ['glow', 'Glow', 'brightness(1.12) saturate(1.2)'], ['warm', 'Warm', 'sepia(.35) saturate(1.25)'], ['cool', 'Cool', 'hue-rotate(-12deg) saturate(1.1) brightness(1.03)'],
  ['retro', 'Retro', 'sepia(.55) contrast(1.1) hue-rotate(-8deg)'], ['faded', 'Faded', 'contrast(.85) brightness(1.08) saturate(.8)'], ['moody', 'Moody', 'brightness(.85) contrast(1.2) saturate(.85)'],
  ['dream', 'Dream', 'brightness(1.1) saturate(1.3) blur(.6px)'], ['mono', 'Mono', 'grayscale(1) contrast(1.1)'], ['noir', 'Noir', 'grayscale(1) contrast(1.45) brightness(.9)'],
];
const STICKERS = ['✨', '🔥', '💖', '⭐', '👑', '💸', '📸', '🌙', '🦋', '💅', '😍', '🎉', '✅', '💯', '🌸', '🍾', '💎', '☕', '🛍️', '📍', '💬', '❤️', '🖤', '⚡'];
const RATIOS = [['story', '9:16'], ['feed', '4:5'], ['square', '1:1']];
const SPEEDS = [.25, .5, .75, 1, 1.5, 2, 3, 4];
const SAMPLES = [['sample-neon', 'media/neon.jpg'], ['sample-city', 'media/city.jpg'], ['sample-arcade', 'media/arcade.jpg']];

// ---------- state ----------
const media = new Map();      // clip id -> { id, kind, element, blob, thumb, duration, width, height, sample }
let post = null, time = 0, playing = false, pps = 56, sel = null; // sel: {type:'clip'|'layer'|'effect', id}
let undoStack = [], redoStack = [], lastCoalesce = '', lastCoalesceAt = 0, exporting = false;
let tool = null; // open sheet name
const canvas = $('canvas'), ctx = canvas.getContext('2d');

// ---------- small helpers ----------
const total = () => clipDurations(post).reduce((a, b) => a + b, 0);
const starts = () => { let t = 0; return clipDurations(post).map(d => { const s = t; t += d; return s; }); };
const settings = id => (post.clipSettings[id] ||= {});
const speedOf = id => settings(id).speed || 1;
function clipAt(t = time) { const d = clipDurations(post); let acc = 0; for (let i = 0; i < d.length; i++) { if (t < acc + d[i] || i === d.length - 1) return { index: i, id: post.photoIds[i], offset: t - acc, start: acc, duration: d[i] }; acc += d[i]; } }
const layer = id => post.layers.find(l => l.id === id);
const fmt = t => { t = Math.max(0, t); const m = Math.floor(t / 60), s = Math.floor(t % 60), f = Math.floor((t % 1) * 10); return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${f}`; };
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600); }

// ---------- history ----------
const snapshot = () => JSON.stringify(post);
// Call before a change. Repeated slider moves with the same key share one undo step.
function remember(key = '') {
  const now = performance.now();
  if (key && key === lastCoalesce && now - lastCoalesceAt < 900) { lastCoalesceAt = now; return; }
  lastCoalesce = key; lastCoalesceAt = now;
  undoStack.push(snapshot()); if (undoStack.length > 80) undoStack.shift(); redoStack = [];
  paintHistory();
}
function paintHistory() { $('undo').disabled = !undoStack.length; $('redo').disabled = !redoStack.length; }
function restore(json) { post = JSON.parse(json); if (sel && !exists(sel)) sel = null; time = clamp(time, 0, Math.max(0, total() - .01)); refresh(); }
const exists = s => s.type === 'clip' ? post.photoIds.includes(s.id) : s.type === 'layer' ? !!layer(s.id) : s.type === 'effect' ? post.effect !== 'none' : false;
$('undo').onclick = () => { if (!undoStack.length) return; redoStack.push(snapshot()); restore(undoStack.pop()); lastCoalesce = ''; paintHistory(); };
$('redo').onclick = () => { if (!redoStack.length) return; undoStack.push(snapshot()); restore(redoStack.pop()); lastCoalesce = ''; paintHistory(); };

// ---------- media loading ----------
function loadVideo(url) {
  return new Promise((resolve, reject) => {
    const el = document.createElement('video'); el.preload = 'auto'; el.muted = true; el.playsInline = true; el.src = url;
    const timer = setTimeout(() => { el.src = ''; reject(new Error('This clip took too long to open. Try a shorter MP4.')); }, 20000);
    el.onloadeddata = () => { clearTimeout(timer); resolve(el); };
    el.onerror = () => { clearTimeout(timer); reject(new Error('This video format could not open. Try MP4 or MOV.')); };
  });
}
function loadImage(url) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Image could not open.')); i.src = url; }); }
async function hydrate(item) {
  const url = URL.createObjectURL(item.blob);
  const element = item.kind === 'video' ? await loadVideo(url) : await loadImage(url);
  const value = { ...item, url, element }; media.set(item.id, value); return value;
}
async function importFile(file) {
  const video = file.type.startsWith('video/') || /\.(mov|mp4|webm|m4v)$/i.test(file.name);
  if (file.size > (video ? 120 : 40) * 1024 * 1024) throw new Error('Choose a photo under 40 MB or a clip under 120 MB.');
  const id = uid(video ? 'clip' : 'photo');
  if (!video) { const d = await decodePhoto(file); const item = { id, name: file.name, ...d }; media.set(id, item); return item; }
  const url = URL.createObjectURL(file), element = await loadVideo(url);
  element.currentTime = Math.min(.1, element.duration / 2);
  await new Promise(r => { element.onseeked = r; setTimeout(r, 1500); });
  const th = document.createElement('canvas'); th.width = 200; th.height = Math.max(1, Math.round(200 * element.videoHeight / element.videoWidth));
  th.getContext('2d').drawImage(element, 0, 0, th.width, th.height);
  const item = { id, name: file.name, kind: 'video', blob: file, url, element, width: element.videoWidth, height: element.videoHeight, duration: element.duration, thumb: th.toDataURL('image/jpeg', .72) };
  media.set(id, item); return item;
}
async function loadSamples() {
  for (const [id, src] of SAMPLES) {
    try { const blob = await (await fetch(src)).blob(); const d = await decodePhoto(blob); media.set(id, { id, name: id, ...d, sample: true }); } catch { /* sample missing: skip */ }
  }
}

// ---------- post setup ----------
// The template headline becomes an editable text layer so every word on screen lives on the timeline.
function titleLayer(t) {
  return { id: 'title', kind: 'text', templateLayer: true, text: t.title, x: t.textX ?? .5, y: t.textY ?? .43, size: Math.round(148 * (t.textSize || 1)), font: t.font, ink: t.ink, weight: t.weight || 'bold', italic: false, textEffect: t.textEffect || (t.effect === 'chrome' ? 'chrome' : 'shadow'), motion: t.textMotion || 'rise', rotation: 0, opacity: 1, spacing: 0, start: 0 };
}
function fromTemplate(t, ids) {
  const p = makePost({ ...t, slots: ids.length }, ids.map(id => ({ id })), ids[0], () => .5);
  p.photoIds = [...ids];
  const each = clamp((t.duration || 6) / Math.max(1, t.slots || 1), 1.5, 4);
  p.clipSettings = Object.fromEntries(ids.map(id => [id, { duration: media.get(id)?.kind === 'video' ? Math.min(6, media.get(id).duration) : each, trim: 0, speed: 1 }]));
  p.layers = [titleLayer(t), ...(t.layers || []).map(l => ({ ...l, kind: 'text', templateLayer: true, start: 0, textEffect: l.textEffect || 'plain', motion: l.motion || 'still' }))];
  p.title = ''; p.creationMode = 'editor'; p.editor = 1; if (p.effect === 'chrome') p.effect = 'none';
  return p;
}
// Change the look without touching the chosen clips, their order or their timing.
function applyLook(t) {
  remember();
  const keep = post.layers.filter(l => !l.templateLayer);
  const oldTitle = layer('title');
  const title = titleLayer(t); if (oldTitle?.edited) title.text = oldTitle.text, title.edited = true;
  Object.assign(post, { templateId: t.id, name: t.name, layout: t.layout || 'full', category: t.category, font: t.font, ink: t.ink, accent: t.accent, effect: t.effect, motion: t.motion, transition: t.transition, textEffect: t.textEffect, textMotion: t.textMotion, weight: t.weight || 'bold', brightness: t.brightness ?? 1, effectStart: undefined, effectEnd: undefined });
  if (post.effect === 'chrome') post.effect = 'none';
  post.layers = [title, ...(t.layers || []).map(l => ({ ...l, kind: 'text', templateLayer: true, start: 0, textEffect: l.textEffect || 'plain', motion: l.motion || 'still' })), ...keep];
  refresh();
}

// ---------- rendering ----------
function sizeCanvas(c, scale) { const [w, h] = dimensions(post.ratio); c.width = Math.round(w * scale); c.height = Math.round(h * scale); if (c === canvas) fitCanvas(); }
// drawPost uses one transition per post; the editor lets each cut have its own.
function frameView(t, still = !playing && !exporting && tool !== 'animate') {
  const { index } = sceneAt(post, t);
  const tr = settings(post.photoIds[index]).transition;
  const view = tr ? { ...post, transition: tr } : { ...post };
  // While paused, show every word fully so it can be edited; animations play on Play and in exports.
  if (still) view.layers = post.layers.map(l => ({ ...l, motion: 'still' }));
  return view;
}
function syncVideos(t, live) {
  const scene = sceneAt(post, t);
  post.photoIds.forEach((id, i) => {
    const m = media.get(id); if (m?.kind !== 'video') return;
    const s = settings(id), current = i === scene.index, next = i === scene.next && scene.progress > .8;
    if (current || next) {
      const target = (s.trim || 0) + (current ? scene.time * (s.speed || 1) : 0);
      m.element.playbackRate = s.speed || 1;
      if (Math.abs(m.element.currentTime - target) > (live ? .25 : .04)) m.element.currentTime = clamp(target, 0, Math.max(0, m.duration - .05));
      if (live && current) m.element.play().catch(() => {}); else m.element.pause();
    } else m.element.pause();
  });
}
function draw(c = canvas, t = time, still) { const x = c.getContext('2d'); drawPost(x, frameView(t, still), media, Math.min(t, total() - .001)); }

let last = 0;
function loop(now) {
  const dt = last ? Math.min(.1, (now - last) / 1000) : 0; last = now;
  if (post && !exporting) {
    if (playing) { time += dt; if (time >= total()) { time = 0; setPlaying(false); } followPlayhead(); }
    syncVideos(time, playing);
    try { draw(); } catch (e) { console.error(e); }
    $('timecode').textContent = `${fmt(time)} / ${fmt(total())}`;
    placeSelection();
  }
  requestAnimationFrame(loop);
}
function setPlaying(on) {
  playing = on; $('play').innerHTML = icon(on ? 'pause' : 'play'); $('play').setAttribute('aria-label', on ? 'Pause' : 'Play');
  if (!on) for (const m of media.values()) if (m.kind === 'video') m.element.pause();
}
$('play').onclick = () => { if (time >= total() - .05) time = 0; setPlaying(!playing); };

// ---------- timeline ----------
const scroller = $('tlScroll'), inner = $('tlInner');
const pad = () => scroller.clientWidth / 2;
const X = t => pad() + t * pps;
let programmaticScroll = false;
function followPlayhead() { programmaticScroll = true; scroller.scrollLeft = time * pps; requestAnimationFrame(() => { programmaticScroll = false; }); }
scroller.addEventListener('scroll', () => {
  if (programmaticScroll || dragging) return;
  if (playing) setPlaying(false);
  time = clamp(scroller.scrollLeft / pps, 0, Math.max(0, total() - .01));
}, { passive: true });

function lanes(items) {
  const ends = []; return items.map(it => { let lane = ends.findIndex(e => e <= it.start + .01); if (lane < 0) { lane = ends.length; ends.push(0); } ends[lane] = it.end; return { ...it, lane }; });
}
function renderTimeline() {
  const T = total(), W = pad() * 2 + T * pps;
  const durs = clipDurations(post), st = starts();
  const span = l => ({ start: clamp(l.start || 0, 0, T), end: clamp(l.end ?? T, 0, T) });
  const texts = lanes(post.layers.filter(l => l.kind !== 'sticker').map(l => ({ l, ...span(l) })).sort((a, b) => a.start - b.start));
  const stickers = lanes(post.layers.filter(l => l.kind === 'sticker').map(l => ({ l, ...span(l) })).sort((a, b) => a.start - b.start));
  const textRows = Math.max(1, ...texts.map(x => x.lane + 1)), stickerRows = Math.max(1, ...stickers.map(x => x.lane + 1));
  const yFx = 26, yClip = 58, yText = 128, yStk = yText + textRows * 30 + 6, H = yStk + stickerRows * 30 + 10;
  let html = `<div class="ruler" style="width:${W}px">`;
  const step = pps < 30 ? 5 : pps < 70 ? 2 : 1;
  for (let s = 0; s <= T + .001; s += step / 2) html += Number.isInteger(s / step) ? `<span style="left:${X(s)}px">${s}s</span>` : `<i style="left:${X(s)}px"></i>`;
  html += '</div>';
  // effect track
  if (post.effect && post.effect !== 'none') { const a = clamp(post.effectStart ?? 0, 0, T), b = clamp(post.effectEnd ?? T, 0, T); html += `<div class="bar-item effect ${sel?.type === 'effect' ? 'sel' : ''}" data-bar="effect" style="top:${yFx}px;left:${X(a)}px;width:${Math.max(24, (b - a) * pps)}px">✦ ${esc((EFFECTS.find(e => e[0] === post.effect) || [, post.effect])[1])}<span class="handle l" data-h="l"></span><span class="handle r" data-h="r"></span></div>`; }
  // clips
  post.photoIds.forEach((id, i) => {
    const m = media.get(id), s = settings(id), on = sel?.type === 'clip' && sel.id === id;
    html += `<div class="clip ${on ? 'sel' : ''}" data-clip="${esc(id)}" style="top:${yClip}px;left:${X(st[i])}px;width:${Math.max(8, durs[i] * pps - 2)}px;background-image:url('${m?.thumb || ''}')"><b>${durs[i].toFixed(1)}s</b>${(s.speed || 1) !== 1 ? `<em>${s.speed}x</em>` : ''}${s.filter ? '<em style="top:auto;bottom:4px;background:#b9a3ff">FX</em>' : ''}<span class="handle l" data-h="l"></span><span class="handle r" data-h="r"></span></div>`;
    if (i < post.photoIds.length - 1) { const tr = s.transition || post.transition || 'cut'; html += `<button class="tbtn ${tr === 'cut' ? 'cut' : ''}" data-trans="${esc(id)}" style="top:${yClip + 19}px;left:${X(st[i] + durs[i])}px" aria-label="Transition after clip ${i + 1}: ${tr}">${icon('trans')}</button>`; }
  });
  html += `<button class="add-clip" id="addClip" style="top:${yClip + 10}px;left:${X(T) + 14}px" aria-label="Add photos or videos">${icon('plus')}</button>`;
  for (const { l, start, end, lane } of texts) html += `<div class="bar-item text ${sel?.id === l.id ? 'sel' : ''}" data-bar="${esc(l.id)}" style="top:${yText + lane * 30}px;left:${X(start)}px;width:${Math.max(24, (end - start) * pps)}px">T&nbsp; ${esc(l.text.replace(/\n/g, ' '))}<span class="handle l" data-h="l"></span><span class="handle r" data-h="r"></span></div>`;
  for (const { l, start, end, lane } of stickers) html += `<div class="bar-item sticker ${sel?.id === l.id ? 'sel' : ''}" data-bar="${esc(l.id)}" style="top:${yStk + lane * 30}px;left:${X(start)}px;width:${Math.max(24, (end - start) * pps)}px">${esc(l.text)}<span class="handle l" data-h="l"></span><span class="handle r" data-h="r"></span></div>`;
  inner.style.width = W + 'px'; inner.style.height = H + 'px'; inner.innerHTML = html;
  $('addClip').onclick = () => pickFiles();
}

// Drag clips' edges, and move/resize text, sticker and effect bars.
let dragging = null;
inner.addEventListener('pointerdown', e => {
  const tb = e.target.closest('[data-trans]'); if (tb) { select({ type: 'clip', id: tb.dataset.trans }); openSheet('transition'); return; }
  const clipEl = e.target.closest('[data-clip]'), barEl = e.target.closest('[data-bar]');
  const handle = e.target.closest('[data-h]')?.dataset.h;
  if (clipEl) {
    const id = clipEl.dataset.clip;
    if (!handle) { if (!(sel?.type === 'clip' && sel.id === id)) select({ type: 'clip', id }); return; }
    const s = settings(id), m = media.get(id);
    dragging = { kind: 'clip', id, handle, x: e.clientX, dur: clipDurations(post)[post.photoIds.indexOf(id)], trim: s.trim || 0, speed: s.speed || 1, video: m?.kind === 'video', srcDur: m?.duration || 30 };
  } else if (barEl) {
    const id = barEl.dataset.bar, T = total();
    if (id === 'effect') { if (sel?.type !== 'effect') select({ type: 'effect', id: 'effect' }); dragging = { kind: 'effect', handle: handle || 'move', x: e.clientX, a: post.effectStart ?? 0, b: post.effectEnd ?? T }; }
    else { if (sel?.id !== id) select({ type: 'layer', id }); const l = layer(id); dragging = { kind: 'layer', id, handle: handle || 'move', x: e.clientX, a: l.start || 0, b: l.end ?? T }; }
  } else return;
  e.preventDefault(); remember(); inner.setPointerCapture(e.pointerId); dragging.pointer = e.pointerId; setPlaying(false);
});
inner.addEventListener('pointermove', e => {
  if (!dragging || e.pointerId !== dragging.pointer) return;
  const d = (e.clientX - dragging.x) / pps, T = total();
  if (dragging.kind === 'clip') {
    const s = settings(dragging.id), g = dragging;
    if (g.handle === 'r') s.duration = round1(clamp(g.dur + d, .5, g.video ? Math.max(.5, (g.srcDur - g.trim) / g.speed) : 30));
    else if (g.video) { const trim = clamp(g.trim + d * g.speed, 0, g.trim + (g.dur - .5) * g.speed); s.trim = Math.round(trim * 100) / 100; s.duration = round1(g.dur - (trim - g.trim) / g.speed); }
    else s.duration = round1(clamp(g.dur - d, .5, 30));
  } else {
    const g = dragging, len = g.b - g.a;
    let a = g.a, b = g.b;
    if (g.handle === 'move') { a = clamp(g.a + d, 0, Math.max(0, T - len)); b = a + len; }
    else if (g.handle === 'l') a = clamp(g.a + d, 0, g.b - .3); else b = clamp(g.b + d, g.a + .3, T);
    if (g.kind === 'effect') { post.effectStart = round1(a); post.effectEnd = round1(b); }
    else { const l = layer(g.id); l.start = round1(a); l.end = round1(b) >= T - .05 ? undefined : round1(b); }
  }
  renderTimeline();
});
const endDrag = () => { if (dragging) { dragging = null; refresh(); } };
inner.addEventListener('pointerup', endDrag); inner.addEventListener('pointercancel', endDrag);
function zoomTimeline(f) { const t = time; pps = clamp(pps * f, 14, 220); renderTimeline(); time = t; followPlayhead(); }
$('tlIn').onclick = () => zoomTimeline(1.35); $('tlOut').onclick = () => zoomTimeline(1 / 1.35);
scroller.addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); zoomTimeline(e.deltaY < 0 ? 1.1 : 1 / 1.1); } }, { passive: false });
// Two-finger pinch on the timeline zooms it, like phone editors.
const tlTouches = new Map(); let tlPinch = 0;
scroller.addEventListener('touchstart', e => { if (e.touches.length === 2) tlPinch = Math.abs(e.touches[0].clientX - e.touches[1].clientX); }, { passive: true });
scroller.addEventListener('touchmove', e => { if (e.touches.length === 2 && tlPinch) { const d = Math.abs(e.touches[0].clientX - e.touches[1].clientX); if (Math.abs(d - tlPinch) > 12) { zoomTimeline(d / tlPinch); tlPinch = d; } } }, { passive: true });
void tlTouches;

// ---------- selection & toolbars ----------
function select(next) { sel = next; if (next?.type === 'clip') { const i = post.photoIds.indexOf(next.id), st = starts()[i]; if (time < st || time >= st + clipDurations(post)[i]) { time = st + .01; followPlayhead(); } } closeSheet(); refresh(); }
const T_ROOT = [['edit', 'Edit', 'edit'], ['media', 'Add media', 'plus'], ['text', 'Text', 'text'], ['stickers', 'Stickers', 'sticker'], ['effects', 'Effects', 'effects'], ['filters', 'Filters', 'filter'], ['looks', 'Looks', 'looks'], ['adjust', 'Adjust', 'adjust'], ['ratio', 'Format', 'ratio'], ['transition', 'Transitions', 'trans'], ['caption', 'Caption', 'caption'], ['projects', 'Projects', 'folder']];
const T_CLIP = [['split', 'Split', 'split'], ['speed', 'Speed', 'speed'], ['crop', 'Frame', 'crop'], ['filters', 'Filters', 'filter'], ['adjust', 'Adjust', 'adjust'], ['transition', 'Transition', 'trans'], ['duplicate', 'Duplicate', 'copy'], ['replace', 'Replace', 'replace'], ['moveL', 'Move left', 'left'], ['moveR', 'Move right', 'right'], ['delete', 'Delete', 'trash']];
const T_TEXT = [['textEdit', 'Edit', 'pencil'], ['font', 'Font', 'font'], ['style', 'Style', 'style'], ['animate', 'Animate', 'anim'], ['splitLayer', 'Split', 'split'], ['duplicate', 'Duplicate', 'copy'], ['front', 'To front', 'front'], ['delete', 'Delete', 'trash']];
const T_STICKER = [['stickerSize', 'Size', 'adjust'], ['animate', 'Animate', 'anim'], ['duplicate', 'Duplicate', 'copy'], ['front', 'To front', 'front'], ['delete', 'Delete', 'trash']];
const T_EFFECT = [['effects', 'Change', 'effects'], ['delete', 'Remove', 'trash']];
function renderToolbar() {
  const set = !sel ? T_ROOT : sel.type === 'clip' ? T_CLIP : sel.type === 'effect' ? T_EFFECT : layer(sel.id)?.kind === 'sticker' ? T_STICKER : T_TEXT;
  $('toolbar').innerHTML = (sel ? `<button class="tool back" data-tool="back">${icon('left')}<span>Back</span></button>` : '') + set.map(([id, name, ic]) => `<button class="tool ${id === 'delete' ? 'danger' : ''}" data-tool="${id}">${icon(ic)}<span>${name}</span></button>`).join('');
}
$('toolbar').onclick = e => { const b = e.target.closest('[data-tool]'); if (b) runTool(b.dataset.tool); };
function runTool(id) {
  const c = sel?.type === 'clip' ? sel.id : null;
  switch (id) {
    case 'back': sel = null; closeSheet(); refresh(); break;
    case 'edit': select({ type: 'clip', id: clipAt().id }); break;
    case 'media': pickFiles(); break;
    case 'text': addText(); break;
    case 'split': c ? splitClip() : null; break;
    case 'splitLayer': splitLayer(); break;
    case 'duplicate': sel.type === 'clip' ? duplicateClip() : duplicateLayer(); break;
    case 'replace': $('fileReplace').value = ''; $('fileReplace').click(); break;
    case 'moveL': case 'moveR': moveClip(id === 'moveL' ? -1 : 1); break;
    case 'delete': deleteSelected(); break;
    case 'front': { remember(); const l = layer(sel.id); post.layers = [...post.layers.filter(x => x !== l), l]; refresh(); break; }
    default: openSheet(id);
  }
}

// ---------- clip operations ----------
function cloneMedia(id) { const m = media.get(id), nid = uid(m.kind === 'video' ? 'clip' : 'photo'); media.set(nid, { ...m, id: nid }); return nid; }
function splitClip() {
  const i = post.photoIds.indexOf(sel.id), st = starts()[i], d = clipDurations(post)[i], o = round1(time - st);
  if (o < .3 || o > d - .3) { toast('Move the playhead inside the clip to split it.'); return; }
  remember();
  const s = settings(sel.id), nid = cloneMedia(sel.id);
  post.clipSettings[nid] = { ...s, duration: round1(d - o), trim: (s.trim || 0) + (media.get(sel.id).kind === 'video' ? o * (s.speed || 1) : 0) };
  s.duration = o; delete s.transition;
  post.photoIds.splice(i + 1, 0, nid); sel = { type: 'clip', id: nid }; refresh(); toast('Split.');
}
function duplicateClip() { remember(); const i = post.photoIds.indexOf(sel.id), nid = cloneMedia(sel.id); post.clipSettings[nid] = { ...settings(sel.id) }; post.photoIds.splice(i + 1, 0, nid); sel = { type: 'clip', id: nid }; refresh(); }
function moveClip(dir) { const i = post.photoIds.indexOf(sel.id), j = i + dir; if (j < 0 || j >= post.photoIds.length) return; remember(); [post.photoIds[i], post.photoIds[j]] = [post.photoIds[j], post.photoIds[i]]; time = starts()[j] + .01; followPlayhead(); refresh(); }
function deleteSelected() {
  if (!sel) return;
  if (sel.type === 'clip') { if (post.photoIds.length === 1) { toast('A post needs at least one clip. Use Replace instead.'); return; } remember(); const i = post.photoIds.indexOf(sel.id); post.photoIds.splice(i, 1); delete post.clipSettings[sel.id]; }
  else if (sel.type === 'effect') { remember(); post.effect = 'none'; }
  else { remember(); post.layers = post.layers.filter(l => l.id !== sel.id); }
  sel = null; time = clamp(time, 0, Math.max(0, total() - .01)); closeSheet(); refresh();
}
$('fileReplace').onchange = async e => {
  const f = selectionSnapshot(e.target.files)[0]; if (!f || sel?.type !== 'clip') return;
  try { const item = await importFile(f); remember(); const i = post.photoIds.indexOf(sel.id), old = settings(sel.id); post.photoIds[i] = item.id; post.clipSettings[item.id] = { duration: item.kind === 'video' ? Math.min(old.duration || 3, item.duration) : old.duration || 3, trim: 0, speed: 1, filter: old.filter, transition: old.transition }; delete post.clipSettings[sel.id]; sel = { type: 'clip', id: item.id }; refresh(); }
  catch (err) { toast(err.message); }
};

// ---------- layers ----------
function addText(text = 'Your words here') {
  remember();
  const T = total(), start = round1(clamp(time, 0, Math.max(0, T - 1)));
  const l = { id: uid('text'), kind: 'text', text, x: .5, y: .5, size: 92, font: 'sans', ink: '#ffffff', weight: 'bold', italic: false, textEffect: 'shadow', motion: 'pop', rotation: 0, opacity: 1, spacing: 0, start, end: Math.min(T, start + 3) >= T - .05 ? undefined : round1(start + 3) };
  post.layers.push(l); sel = { type: 'layer', id: l.id }; refresh(); openSheet('textEdit');
}
function addSticker(emoji) {
  remember();
  const T = total(), start = round1(clamp(time, 0, Math.max(0, T - 1)));
  const l = { id: uid('sticker'), kind: 'sticker', text: emoji, x: .5 + (Math.random() - .5) * .3, y: .35 + Math.random() * .2, size: 170, font: 'sans', ink: '#ffffff', weight: 'regular', textEffect: 'plain', motion: 'pop', rotation: Math.round((Math.random() - .5) * 20), opacity: 1, start, end: undefined };
  post.layers.push(l); sel = { type: 'layer', id: l.id }; closeSheet(); refresh();
}
function duplicateLayer() { remember(); const l = layer(sel.id), c = { ...structuredClone(l), id: uid(l.kind), templateLayer: false, x: clamp(l.x + .05, .05, .95), y: clamp(l.y + .05, .05, .95) }; post.layers.push(c); sel = { type: 'layer', id: c.id }; refresh(); }
function splitLayer() {
  const l = layer(sel.id), T = total(), a = l.start || 0, b = l.end ?? T, t = round1(time);
  if (t <= a + .2 || t >= b - .2) { toast('Move the playhead inside the text bar to split it.'); return; }
  remember(); const c = { ...structuredClone(l), id: uid(l.kind), templateLayer: false, start: t, end: l.end }; l.end = t; post.layers.push(c); sel = { type: 'layer', id: c.id }; refresh();
}

// ---------- canvas: select, drag, pinch, rotate text & stickers; pan/zoom clips ----------
const measureCtx = document.createElement('canvas').getContext('2d');
function layerBox(l) {
  const w = canvas.width, h = canvas.height, size = (l.size || 60) * w / 1080;
  const weight = l.weight === 'light' ? 300 : l.weight === 'regular' ? 400 : 700;
  measureCtx.font = `${l.italic ? 'italic ' : ''}${weight} ${size}px ${FAMILIES[l.font] || FAMILIES.sans}`;
  const lines = []; for (const p of String(l.text).split('\n')) { let line = ''; for (const word of p.split(' ')) { const c = line ? line + ' ' + word : word; if (measureCtx.measureText(c).width > w * .84 && line) { lines.push(line); line = word; } else line = c; } lines.push(line); }
  const bw = Math.min(w * .86, Math.max(...lines.map(s => measureCtx.measureText(s).width))) + size * .6;
  const bh = lines.length * size * (l.lineHeight || 1.04) + size * .2;
  return { cx: l.x * w, cy: l.y * h, w: bw, h: bh };
}
const visibleAt = (l, t) => t >= (l.start || 0) && t <= (l.end ?? Infinity);
function canvasPoint(e) { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * canvas.width / r.width, y: (e.clientY - r.top) * canvas.height / r.height, k: canvas.width / r.width }; }
function hitLayer(p) {
  for (const l of [...post.layers].reverse()) {
    if (!visibleAt(l, time)) continue; const b = layerBox(l), a = -(l.rotation || 0) * Math.PI / 180;
    const dx = p.x - b.cx, dy = p.y - b.cy, rx = dx * Math.cos(a) - dy * Math.sin(a), ry = dx * Math.sin(a) + dy * Math.cos(a);
    if (Math.abs(rx) <= b.w / 2 + 12 && Math.abs(ry) <= b.h / 2 + 12) return l;
  }
  return null;
}
function placeSelection() {
  const box = $('selbox'), l = sel?.type === 'layer' ? layer(sel.id) : null;
  if (!l || !visibleAt(l, time) || exporting) { box.hidden = true; return; }
  const r = canvas.getBoundingClientRect(), wr = $('canvasWrap').getBoundingClientRect(), k = r.width / canvas.width, b = layerBox(l);
  box.hidden = false;
  box.style.width = b.w * k + 'px'; box.style.height = b.h * k + 'px';
  box.style.transform = `translate(${r.left - wr.left + (b.cx - b.w / 2) * k}px, ${r.top - wr.top + (b.cy - b.h / 2) * k}px) rotate(${l.rotation || 0}deg)`;
  box.querySelector('.sel-edit').hidden = l.kind === 'sticker';
}
const pointers = new Map(); let gesture = null, tapInfo = null;
$('canvasWrap').addEventListener('pointerdown', e => {
  if (e.target.closest('.sel-h')) return;
  const p = canvasPoint(e); pointers.set(e.pointerId, p); $('canvasWrap').setPointerCapture(e.pointerId);
  if (pointers.size === 1) {
    const hit = hitLayer(p);
    if (hit) { if (sel?.id !== hit.id) { sel = { type: 'layer', id: hit.id }; refresh(); } remember('drag-' + hit.id + Date.now()); gesture = { type: 'move', id: hit.id, start: p, x: hit.x, y: hit.y }; }
    else if (sel?.type === 'clip') { remember('pan-' + Date.now()); const s = settings(sel.id); gesture = { type: 'pan', start: p, px: s.panX || 0, py: s.panY || 0 }; }
    else gesture = { type: 'tap', start: p };
    tapInfo = { at: performance.now(), p, hit };
  } else if (pointers.size === 2) {
    const [a, b] = [...pointers.values()], dist = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
    const l = sel?.type === 'layer' ? layer(sel.id) : null;
    if (l) gesture = { type: 'pinchLayer', id: l.id, dist, ang, size: l.size, rot: l.rotation || 0 };
    else if (sel?.type === 'clip') gesture = { type: 'pinchClip', dist, zoom: settings(sel.id).zoom || 1 };
  }
});
$('canvasWrap').addEventListener('pointermove', e => {
  if (!pointers.has(e.pointerId)) return; const p = canvasPoint(e); pointers.set(e.pointerId, p); if (!gesture) return;
  if (gesture.type === 'move') { const l = layer(gesture.id); l.x = clamp(gesture.x + (p.x - gesture.start.x) / canvas.width, .03, .97); l.y = clamp(gesture.y + (p.y - gesture.start.y) / canvas.height, .03, .97); }
  else if (gesture.type === 'pan') { const s = settings(sel.id); s.panX = clamp(gesture.px + (p.x - gesture.start.x) / canvas.width * 2.2, -1, 1); s.panY = clamp(gesture.py + (p.y - gesture.start.y) / canvas.height * 2.2, -1, 1); }
  else if (gesture.type === 'pinchLayer' && pointers.size === 2) { const [a, b] = [...pointers.values()], l = layer(gesture.id); l.size = Math.round(clamp(gesture.size * Math.hypot(a.x - b.x, a.y - b.y) / gesture.dist, 20, 420)); l.rotation = Math.round(gesture.rot + (Math.atan2(b.y - a.y, b.x - a.x) - gesture.ang) * 180 / Math.PI); }
  else if (gesture.type === 'pinchClip' && pointers.size === 2) { const [a, b] = [...pointers.values()]; settings(sel.id).zoom = clamp(gesture.zoom * Math.hypot(a.x - b.x, a.y - b.y) / gesture.dist, 1, 3); }
});
function endCanvas(e) {
  pointers.delete(e.pointerId);
  if (tapInfo && pointers.size === 0) {
    const moved = gesture?.start ? Math.hypot(canvasPoint(e).x - gesture.start.x, canvasPoint(e).y - gesture.start.y) : 0;
    if (moved < 8 && performance.now() - tapInfo.at < 350) {
      if (!tapInfo.hit && gesture?.type === 'tap') { sel = null; closeSheet(); refresh(); }
      else if (tapInfo.hit && tapInfo.hit.kind !== 'sticker' && performance.now() - (endCanvas.lastTap || 0) < 380) openSheet('textEdit');
      endCanvas.lastTap = performance.now();
    }
    if (gesture && gesture.type !== 'tap') { undoStack.length && undoStack[undoStack.length - 1] === snapshot() && undoStack.pop(); paintHistory(); renderTimeline(); }
    gesture = null; tapInfo = null;
  }
  if (pointers.size < 2 && gesture?.type?.startsWith('pinch')) gesture = null;
}
$('canvasWrap').addEventListener('pointerup', endCanvas); $('canvasWrap').addEventListener('pointercancel', endCanvas);
$('canvasWrap').addEventListener('wheel', e => { const l = sel?.type === 'layer' ? layer(sel.id) : null; if (!l) return; e.preventDefault(); remember('wheel-' + l.id); l.size = Math.round(clamp(l.size * (e.deltaY < 0 ? 1.06 : 1 / 1.06), 20, 420)); }, { passive: false });
// Selection box buttons: delete, edit, duplicate, and the corner rotate/resize handle.
$('selbox').addEventListener('click', e => { const a = e.target.closest('[data-sel]')?.dataset.sel; if (a === 'delete') deleteSelected(); if (a === 'edit') openSheet('textEdit'); if (a === 'copy') duplicateLayer(); });
$('selbox').querySelector('.sel-rot').addEventListener('pointerdown', e => {
  e.stopPropagation(); e.preventDefault(); const l = layer(sel.id), b = layerBox(l), r = canvas.getBoundingClientRect(), k = r.width / canvas.width;
  const cx = r.left + b.cx * k, cy = r.top + b.cy * k, d0 = Math.hypot(e.clientX - cx, e.clientY - cy), a0 = Math.atan2(e.clientY - cy, e.clientX - cx), s0 = l.size, r0 = l.rotation || 0;
  remember(); const el = e.currentTarget; el.setPointerCapture(e.pointerId);
  const move = ev => { l.size = Math.round(clamp(s0 * Math.hypot(ev.clientX - cx, ev.clientY - cy) / d0, 20, 420)); l.rotation = Math.round(r0 + (Math.atan2(ev.clientY - cy, ev.clientX - cx) - a0) * 180 / Math.PI); };
  const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); };
  el.addEventListener('pointermove', move); el.addEventListener('pointerup', up);
});

// ---------- sheets ----------
const range = (id, label, value, min, max, step, unit = '') => `<div><div class="label"><span>${label}</span><output id="${id}Out">${value}${unit}</output></div><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}"></div>`;
const chips = (name, list, current, cls = '') => `<div class="row">${list.map(([v, l]) => `<button class="chip ${cls} ${v === current ? 'on' : ''}" data-${name}="${esc(v)}">${l}</button>`).join('')}</div>`;
function bindRange(id, apply, unit = '', key = id) { const el = $(id); if (!el) return; el.oninput = () => { remember(key); const v = Number(el.value); apply(v); $(id + 'Out').textContent = v + unit; renderTimeline(); }; }
function bindChips(name, apply) { $('sheetBody').querySelectorAll(`[data-${name}]`).forEach(b => b.onclick = () => { remember(); apply(b.dataset[name]); $('sheetBody').querySelectorAll(`[data-${name}]`).forEach(x => x.classList.toggle('on', x === b)); refresh(false); }); }
function closeSheet() { tool = null; $('sheet').hidden = true; }
$('sheetDone').onclick = () => { closeSheet(); refresh(); };

function openSheet(name) {
  tool = name; setPlaying(false);
  const body = $('sheetBody'), l = sel?.type === 'layer' ? layer(sel.id) : null, cid = sel?.type === 'clip' ? sel.id : clipAt().id, s = settings(cid), m = media.get(cid);
  const titles = { textEdit: 'Text', font: 'Font', style: 'Style', animate: 'Animation', stickerSize: 'Size', stickers: 'Stickers', effects: 'Effects', filters: 'Filters', looks: 'Looks', adjust: 'Adjust', ratio: 'Format', transition: 'Transition', caption: 'Caption', projects: 'Projects', speed: 'Speed', crop: 'Frame', export: 'Export' };
  $('sheetTitle').textContent = titles[name] || name;
  let html = '';
  if (name === 'textEdit' && l) html = `<textarea class="field" id="textValue" rows="3" aria-label="Text">${esc(l.text)}</textarea>${chips('font', FONTS.map(([v, n]) => [v, `<b style="font-family:${FAMILIES[v]}">Aa</b>${n}`]), l.font, 'font')}<div class="row wrap">${INKS.map(c => `<button class="swatch ${c === l.ink ? 'on' : ''}" data-ink="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('')}<input type="color" id="inkPick" value="${l.ink}" aria-label="Custom color"></div>`;
  if (name === 'font' && l) html = chips('font', FONTS.map(([v, n]) => [v, `<b style="font-family:${FAMILIES[v]}">Aa</b>${n}`]), l.font, 'font') + chips('weight', [['light', 'Slim'], ['regular', 'Regular'], ['bold', 'Bold']], l.weight) + chips('italic', [['no', 'Upright'], ['yes', '<i>Italic</i>']], l.italic ? 'yes' : 'no');
  if (name === 'style' && l) html = `<div class="row wrap">${INKS.map(c => `<button class="swatch ${c === l.ink ? 'on' : ''}" data-ink="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('')}<input type="color" id="inkPick" value="${l.ink}" aria-label="Custom color"></div>${chips('fx', TEXT_EFFECTS, l.textEffect || 'shadow')}${range('lsize', 'Size', l.size, 20, 420, 1)}${range('lspace', 'Letter spacing', l.spacing || 0, -4, 30, 1)}${range('lline', 'Line height', l.lineHeight || 1.04, .7, 2, .02)}${range('lop', 'Opacity', Math.round((l.opacity ?? 1) * 100), 10, 100, 1, '%')}${range('lrot', 'Rotation', l.rotation || 0, -180, 180, 1, '°')}`;
  if (name === 'stickerSize' && l) html = range('lsize', 'Size', l.size, 40, 420, 1) + range('lrot', 'Rotation', l.rotation || 0, -180, 180, 1, '°') + range('lop', 'Opacity', Math.round((l.opacity ?? 1) * 100), 10, 100, 1, '%');
  if (name === 'animate' && l) html = `<p class="note">How it enters when it appears. Drag its bar on the timeline to change when.</p>${chips('motion', MOTIONS, l.motion || 'still')}`;
  if (name === 'stickers') html = `<div class="stickers">${STICKERS.map(s => `<button data-sticker="${s}" aria-label="Add ${s}">${s}</button>`).join('')}</div>`;
  if (name === 'effects') html = `<p class="note">Effects play over your whole post. Drag the effect bar on the timeline to set when.</p>${chips('effect', EFFECTS, post.effect || 'none')}${range('fxs', 'Strength', Math.round((post.effectStrength ?? 1) * 100), 0, 100, 1, '%')}`;
  if (name === 'filters') html = `<p class="note">${m?.sample ? 'Sample clip. ' : ''}Filter for clip ${post.photoIds.indexOf(cid) + 1}.</p><div class="row" id="filterRow">${FILTERS.map(([v, n, css]) => `<button class="thumbbtn ${(s.filter || '') === css ? 'on' : ''}" data-filter="${v}"><canvas width="144" height="144" data-fprev="${css}"></canvas>${n}</button>`).join('')}</div><div class="btn-row"><button class="btn ghost" id="filterAll">Apply to all clips</button></div>`;
  if (name === 'adjust') html = range('bright', 'Brightness (whole post)', Math.round((post.brightness ?? 1) * 100), 50, 150, 1, '%') + `<p class="note">Clip ${post.photoIds.indexOf(cid) + 1}</p>` + range('czoom', 'Zoom', (s.zoom || 1).toFixed(2), 1, 3, .01) + range('crot', 'Rotate', s.rotation || 0, -180, 180, 1, '°') + chips('pmotion', MOTION_PHOTO, post.motion || 'still');
  if (name === 'crop') html = `<p class="note">Drag the photo in the preview to move it. Pinch to zoom.</p>` + range('czoom', 'Zoom', (s.zoom || 1).toFixed(2), 1, 3, .01) + range('cpx', 'Left / right', (s.panX || 0).toFixed(2), -1, 1, .01) + range('cpy', 'Up / down', (s.panY || 0).toFixed(2), -1, 1, .01) + range('crot', 'Rotate', s.rotation || 0, -180, 180, 1, '°') + `<div class="btn-row"><button class="btn ghost" id="flip">Mirror</button><button class="btn ghost" id="resetFrame">Reset</button></div>`;
  if (name === 'speed') html = m?.kind === 'video' ? chips('speed', SPEEDS.map(v => [String(v), v + 'x']), String(s.speed || 1)) + `<p class="note">Speed changes how long the clip plays on your timeline. Exports are silent.</p>` : `<p class="note">Photos don't have speed. Drag the clip's edge on the timeline to make it longer or shorter.</p>` + range('pdur', 'Length (seconds)', clipDurations(post)[post.photoIds.indexOf(cid)], .5, 30, .1, 's');
  if (name === 'transition') html = `<p class="note">${sel?.type === 'clip' ? `Between clip ${post.photoIds.indexOf(cid) + 1} and the next.` : 'For every cut in your post.'}</p>${chips('trans', TRANSITIONS, sel?.type === 'clip' ? (s.transition || post.transition) : post.transition)}${sel?.type === 'clip' ? '<div class="btn-row"><button class="btn ghost" id="transAll">Use for every cut</button></div>' : ''}`;
  if (name === 'ratio') html = chips('ratio', RATIOS, post.ratio || 'story') + '<p class="note">Story for Reels, TikTok and Stories. 4:5 for the feed. 1:1 for square posts.</p>';
  if (name === 'caption') html = `<textarea class="field" id="captionValue" rows="4" placeholder="Write your caption">${esc(post.caption || '')}</textarea><div class="btn-row"><button class="btn ghost" id="copyCaption">Copy caption</button></div><p class="note">Copy it, then paste when you upload. Nothing posts automatically.</p>`;
  if (name === 'looks') html = `<p class="note">Change the whole look. Your clips, their order and timing stay the same.</p><div class="grid">${templates.map(t => `<button class="look ${post.templateId === t.id ? 'on' : ''}" data-look="${t.id}"><canvas width="108" height="192" data-lprev="${t.id}"></canvas>${esc(t.name)}</button>`).join('')}</div>`;
  if (name === 'projects') html = `<div class="btn-row"><button class="btn primary" id="saveDraft">Save draft</button><button class="btn ghost" id="newProject">New from samples</button></div><div class="drafts" id="draftList"><p class="note">Loading your drafts…</p></div>`;
  if (name === 'export') html = exportHTML();
  body.innerHTML = html; $('sheet').hidden = false;
  wireSheet(name, l, cid, s);
}
function wireSheet(name, l, cid, s) {
  const re = () => refresh(false);
  if (l) {
    const t = $('textValue'); if (t) { t.focus(); t.select(); t.oninput = () => { remember('text-' + l.id); l.text = t.value || ' '; l.edited = true; re(); }; }
    bindChips('font', v => { l.font = v; }); bindChips('weight', v => { l.weight = v; }); bindChips('italic', v => { l.italic = v === 'yes'; });
    $('sheetBody').querySelectorAll('[data-ink]').forEach(b => b.onclick = () => { remember(); l.ink = b.dataset.ink; $('sheetBody').querySelectorAll('[data-ink]').forEach(x => x.classList.toggle('on', x === b)); });
    if ($('inkPick')) $('inkPick').oninput = e => { remember('ink'); l.ink = e.target.value; };
    bindChips('fx', v => { l.textEffect = v; }); bindChips('motion', v => { l.motion = v; time = l.start || 0; followPlayhead(); setPlaying(true); });
    bindRange('lsize', v => { l.size = v; }); bindRange('lspace', v => { l.spacing = v; }); bindRange('lline', v => { l.lineHeight = v; });
    bindRange('lop', v => { l.opacity = v / 100; }, '%'); bindRange('lrot', v => { l.rotation = v; }, '°');
  }
  $('sheetBody').querySelectorAll('[data-sticker]').forEach(b => b.onclick = () => addSticker(b.dataset.sticker));
  bindChips('effect', v => { post.effect = v; if (v !== 'none' && post.effectStart == null) { post.effectStart = 0; post.effectEnd = undefined; } });
  bindRange('fxs', v => { post.effectStrength = v / 100; }, '%');
  if (name === 'filters') {
    const thumb = media.get(cid)?.element;
    $('sheetBody').querySelectorAll('[data-fprev]').forEach(c => { const x = c.getContext('2d'); x.filter = c.dataset.fprev || 'none'; if (thumb) { const iw = thumb.videoWidth || thumb.width, ih = thumb.videoHeight || thumb.height, k = Math.max(144 / iw, 144 / ih); x.drawImage(thumb, (144 - iw * k) / 2, (144 - ih * k) / 2, iw * k, ih * k); } });
    bindChips('filter', v => { s.filter = FILTERS.find(f => f[0] === v)[2] || undefined; });
    $('filterAll').onclick = () => { remember(); for (const id of post.photoIds) settings(id).filter = s.filter; toast('Filter applied to every clip.'); re(); };
  }
  bindRange('bright', v => { post.brightness = v / 100; }, '%');
  bindRange('czoom', v => { s.zoom = v; }); bindRange('cpx', v => { s.panX = v; }); bindRange('cpy', v => { s.panY = v; }); bindRange('crot', v => { s.rotation = v; }, '°');
  bindChips('pmotion', v => { post.motion = v; });
  if ($('flip')) $('flip').onclick = () => { remember(); s.flip = !s.flip; };
  if ($('resetFrame')) $('resetFrame').onclick = () => { remember(); Object.assign(s, { zoom: 1, panX: 0, panY: 0, rotation: 0, flip: false }); openSheet('crop'); };
  bindChips('speed', v => { const old = s.speed || 1, nv = Number(v), m = media.get(cid); s.speed = nv; s.duration = round1(clamp((s.duration || 3) * old / nv, .3, Math.max(.3, (m.duration - (s.trim || 0)) / nv))); renderTimeline(); });
  bindRange('pdur', v => { s.duration = v; }, 's');
  bindChips('trans', v => { if (sel?.type === 'clip') s.transition = v; else { post.transition = v; for (const id of post.photoIds) delete settings(id).transition; } });
  if ($('transAll')) $('transAll').onclick = () => { remember(); post.transition = s.transition || post.transition; for (const id of post.photoIds) delete settings(id).transition; toast('Every cut uses this transition.'); re(); };
  bindChips('ratio', v => { post.ratio = v; sizeCanvas(canvas, previewScale()); $('ratioBtn').textContent = RATIOS.find(r => r[0] === v)[1]; });
  if ($('captionValue')) $('captionValue').oninput = e => { remember('caption'); post.caption = e.target.value; };
  if ($('copyCaption')) $('copyCaption').onclick = () => navigator.clipboard?.writeText(post.caption || '').then(() => toast('Caption copied.'), () => { $('captionValue').select(); toast('Select and copy your caption.'); });
  if (name === 'looks') {
    const lp = { ...post };
    $('sheetBody').querySelectorAll('[data-lprev]').forEach((c, i) => setTimeout(() => { const t = templates.find(x => x.id === c.dataset.lprev); try { const pv = fromTemplate(t, post.photoIds.slice(0, Math.max(1, t.slots))); pv.ratio = 'story'; drawPost(c.getContext('2d'), pv, media, Math.min(1.2, total() - .01)); } catch {} }, i * 16));
    void lp;
    $('sheetBody').querySelectorAll('[data-look]').forEach(b => b.onclick = () => { applyLook(templates.find(t => t.id === b.dataset.look)); $('sheetBody').querySelectorAll('[data-look]').forEach(x => x.classList.toggle('on', x === b)); });
  }
  if (name === 'projects') wireProjects();
  if (name === 'export') wireExport();
}

// ---------- files ----------
function pickFiles() { const f = $('filePick'); f.value = ''; f.click(); }
$('filePick').onchange = async e => {
  const files = selectionSnapshot(e.target.files); if (!files.length) return;
  toast(`Adding ${files.length} item${files.length > 1 ? 's' : ''}…`);
  const added = []; let failed = 0;
  for (const f of files) { try { added.push(await importFile(f)); } catch { failed++; } }
  if (!added.length) { toast('Those files could not open. Try JPEG, PNG, MP4 or MOV.'); return; }
  remember();
  // Replace the samples the first time real media arrives.
  if (post.photoIds.every(id => media.get(id)?.sample)) { post.photoIds = []; post.clipSettings = {}; time = 0; }
  const at = post.photoIds.length ? post.photoIds.indexOf(clipAt().id) + 1 : 0;
  post.photoIds.splice(at, 0, ...added.map(a => a.id));
  for (const a of added) post.clipSettings[a.id] = { duration: a.kind === 'video' ? round1(Math.min(6, Math.max(.5, a.duration))) : 3, trim: 0, speed: 1 };
  refresh(); toast(`${added.length} added${failed ? `, ${failed} could not open` : ''}.`);
};

// ---------- drafts ----------
async function saveDraft() {
  if (post.photoIds.some(id => media.get(id)?.sample)) { toast('Add your own photos or videos before saving.'); return; }
  try {
    for (const id of post.photoIds) { const { element, url, ...saved } = media.get(id); await store.put('media', saved); }
    const small = document.createElement('canvas'); small.width = 240; small.height = Math.round(240 * canvas.height / canvas.width);
    small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height);
    post.updatedAt = Date.now();
    await store.put('drafts', { ...JSON.parse(snapshot()), thumb: small.toDataURL('image/jpeg', .78), updatedAt: post.updatedAt });
    toast('Draft saved on this device.');
  } catch { toast('This browser won’t save drafts here. Export your post before closing.'); }
}
async function openDraft(id) {
  try {
    const d = (await store.list('drafts')).find(x => x.id === id); if (!d) throw new Error();
    const items = await store.list('media');
    for (const pid of d.photoIds) if (!media.has(pid)) { const it = items.find(x => x.id === pid); if (!it) throw new Error('missing'); await hydrate(it); }
    post = normalize(d); undoStack = []; redoStack = []; sel = null; time = 0; paintHistory(); closeSheet(); sizeCanvas(canvas, previewScale()); refresh(); toast('Draft opened.');
  } catch { toast('A photo in this draft is missing on this device.'); }
}
// Drafts made in the main studio use a separate headline; bring it onto the timeline.
function normalize(d) {
  const p = structuredClone(d); p.layers = (p.layers || []).map(l => ({ kind: 'text', textEffect: 'shadow', ...l }));
  if (p.title) { p.layers.unshift({ ...titleLayer({ ...p, textSize: p.textSize }), text: p.title, edited: true }); p.title = ''; }
  for (const id of p.photoIds) p.clipSettings[id] ||= {};
  p.clipSettings = Object.fromEntries(p.photoIds.map((id, i) => [id, { duration: clipDurations(d)[i], trim: 0, speed: 1, ...p.clipSettings[id] }]));
  return p;
}
async function wireProjects() {
  $('saveDraft').onclick = saveDraft;
  $('newProject').onclick = () => { start(); closeSheet(); };
  try {
    const drafts = (await store.list('drafts')).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    $('draftList').innerHTML = drafts.length ? drafts.map(d => `<button data-open="${esc(d.id)}"><img src="${esc(d.thumb || '')}" alt="">${esc(d.name || 'Draft')}</button>`).join('') : '<p class="note">No drafts yet. Saved posts appear here, including ones from the main studio.</p>';
    $('draftList').querySelectorAll('[data-open]').forEach(b => b.onclick = () => openDraft(b.dataset.open));
  } catch { $('draftList').innerHTML = '<p class="note">Device storage isn’t available in this browser. You can still edit and export.</p>'; }
}

// ---------- export ----------
function videoMime() { if (!('MediaRecorder' in window) || !HTMLCanvasElement.prototype.captureStream) return null; return ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m)) || null; }
function exportHTML() {
  const mime = videoMime(), [w, h] = dimensions(post.ratio);
  return `<p class="note">${w} × ${h} · ${total().toFixed(1)} seconds · ${mime ? (mime.includes('mp4') ? 'MP4' : 'WebM') : 'video recording isn’t available in this browser'} · no music</p>
  <div class="btn-row"><button class="btn primary" id="exVideo" ${mime ? '' : 'disabled'}>Export video</button><button class="btn ghost" id="exPhoto">Save this frame</button></div>
  <div class="progress" id="exProg" hidden><i></i></div><p class="note" id="exStatus"></p>
  <video class="export-video" id="exPreview" controls playsinline hidden></video>
  <div class="btn-row" id="exDone" hidden><a class="btn primary" id="exDownload" download>Download</a><button class="btn ghost" id="exShare">Share</button></div>
  <p class="note">Posting stays in your hands: download or share, then upload with your caption.</p>`;
}
let exportUrl = null;
function showResult(blob, name) {
  if (exportUrl) URL.revokeObjectURL(exportUrl); exportUrl = URL.createObjectURL(blob);
  $('exDownload').href = exportUrl; $('exDownload').download = name; $('exDone').hidden = false;
  const v = $('exPreview'); if (blob.type.startsWith('video/')) { v.src = exportUrl; v.hidden = false; } else v.hidden = true;
  const file = new File([blob], name, { type: blob.type });
  $('exShare').hidden = !(navigator.canShare && navigator.canShare({ files: [file] }));
  $('exShare').onclick = () => navigator.share({ files: [file], title: 'Post Roulette' }).catch(() => {});
}
function wireExport() {
  $('exPhoto').onclick = async () => { const c = document.createElement('canvas'); sizeCanvas(c, 1); syncVideos(time, false); draw(c); const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .95)); if (blob) { showResult(blob, `Post-Roulette-${Date.now()}.jpg`); $('exStatus').textContent = 'Your frame is ready.'; } };
  $('exVideo').onclick = async () => {
    const mime = videoMime(); if (!mime || exporting) return;
    exporting = true; setPlaying(false); $('exVideo').disabled = true; $('exProg').hidden = false; $('exDone').hidden = true;
    const c = document.createElement('canvas'); sizeCanvas(c, 1);
    const length = total(), stream = c.captureStream(30), rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 }), chunks = [];
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    const done = new Promise(r => { rec.onstop = r; });
    const wake = await navigator.wakeLock?.request('screen').catch(() => null);
    rec.start(250); const t0 = performance.now();
    await new Promise(resolve => {
      const tick = () => {
        const t = Math.min((performance.now() - t0) / 1000, length - .001);
        syncVideos(t, true); draw(c, t, false); draw(canvas, t, false);
        $('exProg').firstElementChild.style.width = Math.round(t / length * 100) + '%'; $('exStatus').textContent = `Creating your video… ${Math.round(t / length * 100)}% · keep this screen open`;
        if ((performance.now() - t0) / 1000 >= length) resolve(); else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    rec.stop(); await done; stream.getTracks().forEach(t => t.stop()); await wake?.release().catch(() => {});
    for (const m of media.values()) if (m.kind === 'video') m.element.pause();
    exporting = false; $('exVideo').disabled = false;
    const blob = new Blob(chunks, { type: mime.split(';')[0] });
    showResult(blob, `Post-Roulette-${Date.now()}.${mime.includes('mp4') ? 'mp4' : 'webm'}`);
    $('exStatus').textContent = 'Your video is ready. Download it or share it.';
  };
}
$('exportBtn').onclick = () => openSheet('export');
$('ratioBtn').onclick = () => openSheet('ratio');
$('fullBtn').onclick = () => { $('app').classList.toggle('full'); if ($('app').classList.contains('full')) setPlaying(true); };
$('preview').addEventListener('dblclick', e => { if ($('app').classList.contains('full') && !e.target.closest('.selbox')) $('app').classList.remove('full'); });

// ---------- keyboard ----------
document.addEventListener('keydown', e => {
  if (e.target.closest('input,textarea')) return;
  const mod = e.metaKey || e.ctrlKey;
  if (e.key === ' ') { e.preventDefault(); $('play').click(); }
  else if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); (e.shiftKey ? $('redo') : $('undo')).click(); }
  else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); deleteSelected(); }
  else if (e.key.toLowerCase() === 's' && !mod && sel?.type === 'clip') splitClip();
  else if (e.key === 'Escape') { if (!$('sheet').hidden) closeSheet(); else if ($('app').classList.contains('full')) $('app').classList.remove('full'); else { sel = null; refresh(); } }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { setPlaying(false); time = clamp(time + (e.key === 'ArrowLeft' ? -.1 : .1) * (e.shiftKey ? 10 : 1), 0, total() - .01); followPlayhead(); }
});

// ---------- refresh / start ----------
const previewScale = () => .5;
// Fit the preview inside the space between the top bar and the timeline.
function fitCanvas() { const box = $('canvasWrap').getBoundingClientRect(), k = Math.min(box.width / canvas.width, box.height / canvas.height); canvas.style.width = Math.floor(canvas.width * k) + 'px'; canvas.style.height = Math.floor(canvas.height * k) + 'px'; }
new ResizeObserver(fitCanvas).observe($('canvasWrap'));
function refresh(rebuildToolbar = true) {
  fitCanvas();
  time = clamp(time, 0, Math.max(0, total() - .01));
  renderTimeline(); if (rebuildToolbar) renderToolbar(); followPlayhead();
  $('sampleNote').hidden = !post.photoIds.some(id => media.get(id)?.sample);
}
function start() {
  const ids = SAMPLES.map(s => s[0]).filter(id => media.has(id));
  post = fromTemplate(templates.find(t => t.id === 'next-chapter') || templates[0], ids.length ? ids : []);
  undoStack = []; redoStack = []; sel = null; time = 0; paintHistory();
  sizeCanvas(canvas, previewScale()); $('ratioBtn').textContent = '9:16'; refresh();
}
addEventListener('resize', () => refresh(false));
document.addEventListener('visibilitychange', () => { if (document.hidden) setPlaying(false); });
renderToolbar();
await loadSamples();
const draftId = new URLSearchParams(location.search).get('draft');
start();
if (draftId) openDraft(draftId);
requestAnimationFrame(loop);
window.__editor = { get post() { return post; }, get time() { return time; }, set time(v) { time = v; followPlayhead(); }, select, runTool, openSheet, get sel() { return sel; }, media };
