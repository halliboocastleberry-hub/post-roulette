// Templates you swipe through full screen, one at a time, each playing a live preview.
export function createFeed(root, { catalog, media, drawPost, makePost, sceneDuration, onUse, onEdit }) {
  const list = root.querySelector('.reel-list');
  let slides = [], active = null, raf = 0, t0 = 0;
  const favourites = new Set((() => { try { return JSON.parse(localStorage.getItem('pr-favourite-templates') || '[]'); } catch { return []; } })());
  const saveFavs = () => { try { localStorage.setItem('pr-favourite-templates', JSON.stringify([...favourites])); } catch {} };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const samples = () => [...media.values()].filter(m => m.sample);
  const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.round(s % 60)).padStart(2, '0')}`;

  // Each preview starts from its own sample photo and framing so the feed doesn't repeat itself.
  function previewPost(t) {
    const pool = samples(); if (!pool.length) return null;
    const names = ['neon', 'arcade', 'city'], first = Math.max(0, names.indexOf(t.preview?.sample || 'neon')) % pool.length;
    const count = Math.max(1, t.slots || 1), ids = Array.from({ length: count }, (_, k) => pool[(first + k) % pool.length].id);
    const p = makePost({ ...t, slots: count }, ids.map(id => ({ id })), ids[0], () => .5);
    p.photoIds = ids; p.clipSettings = Object.fromEntries(ids.map(id => [id, { duration: (t.duration || 6) / count, zoom: t.preview?.zoom || 1, panX: t.preview?.panX || 0, panY: t.preview?.panY || 0 }]));
    // duplicate pockets share one sample, so give each its own key
    p.photoIds = ids.map((id, k) => { const key = `${id}#${k}`; if (!media.has(key)) media.set(key, { ...media.get(id), id: key, sample: false, preview: true }); p.clipSettings[key] = p.clipSettings[id]; return key; });
    return p;
  }

  function render() {
    const templates = catalog();
    list.innerHTML = templates.map(t => `<section class="reel" data-id="${esc(t.id)}" aria-label="${esc(t.name)} template">
      <canvas width="${t.ratio === 'wide' ? 960 : 540}" height="${t.ratio === 'wide' ? 540 : 960}" aria-hidden="true"></canvas>
      <div class="reel-shade" aria-hidden="true"></div>
      <div class="reel-rail">
        <button class="reel-fav ${favourites.has(t.id) ? 'on' : ''}" data-fav aria-pressed="${favourites.has(t.id)}" aria-label="Save ${esc(t.name)} to favourites"><span aria-hidden="true">♥</span><small>${favourites.has(t.id) ? 'Saved' : 'Save'}</small></button>
        <button data-edit aria-label="Open ${esc(t.name)} in the editor"><span aria-hidden="true">✂</span><small>Editor</small></button>
      </div>
      <div class="reel-info">
        <p class="reel-cat">${esc(t.category || 'Template')}${t.category === 'Creator' ? ' · NEW' : ''}</p>
        <h3>${esc(t.name)}</h3><p class="reel-tag">${esc(t.tag || '')}</p>
        <p class="reel-meta"><span>⏱ ${fmt(sceneDuration(t))}</span><span>▦ ${t.slots || 1} in the example</span><span>Any number of photos &amp; videos</span></p>
      </div>
      <button class="reel-use" data-use>Use template</button>
    </section>`).join('');
    slides = [...list.querySelectorAll('.reel')].map(el => ({ el, t: templates.find(x => x.id === el.dataset.id), canvas: el.querySelector('canvas'), post: null }));
    slides.forEach(s => {
      s.el.querySelector('[data-use]').onclick = () => onUse(s.t);
      s.el.querySelector('[data-edit]').onclick = () => onEdit(s.t);
      s.el.querySelector('[data-fav]').onclick = e => { const b = e.currentTarget; favourites.has(s.t.id) ? favourites.delete(s.t.id) : favourites.add(s.t.id); saveFavs(); const on = favourites.has(s.t.id); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.querySelector('small').textContent = on ? 'Saved' : 'Save'; };
    });
    observer.disconnect(); slides.forEach(s => observer.observe(s.el));
    paintStill(slides[0]); paintStill(slides[1]);
  }
  function paintStill(s) { if (!s) return; s.post ||= previewPost(s.t); if (s.post) try { drawPost(s.canvas.getContext('2d'), { ...s.post, layers: s.post.layers.map(l => ({ ...l, motion: 'still' })), textMotion: 'still' }, media, 1.2); } catch {} }
  const observer = new IntersectionObserver(entries => {
    for (const e of entries) {
      const s = slides.find(x => x.el === e.target); if (!s) continue;
      if (e.isIntersecting && e.intersectionRatio > .6) { active = s; t0 = performance.now(); const i = slides.indexOf(s); paintStill(slides[i + 1]); }
      else if (e.isIntersecting) paintStill(s);
    }
  }, { root: list, threshold: [0, .6] });
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (!active || root.hidden || document.hidden) return;
    active.post ||= previewPost(active.t); if (!active.post) return;
    const len = sceneDuration(active.t), time = ((now - t0) / 1000) % Math.max(1, len);
    try { drawPost(active.canvas.getContext('2d'), active.post, media, time); } catch {}
  }
  return {
    show() { if (!slides.length) render(); if (!raf) raf = requestAnimationFrame(loop); },
    hide() { cancelAnimationFrame(raf); raf = 0; },
    refresh: render,
  };
}
