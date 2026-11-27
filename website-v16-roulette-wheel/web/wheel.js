// The Post Roulette wheel: your photos drop into the pockets of a roulette wheel,
// the wheel whips around, the ball rattles and lands on your next post.
const TAU = Math.PI * 2;
const easeOut = t => 1 - Math.pow(1 - t, 4);

export function createWheel(root) {
  const canvas = root.querySelector('canvas'), ctx = canvas.getContext('2d');
  const winnerImg = root.querySelector('.wheel-winner'), label = root.querySelector('.wheel-label');
  let audio = null;
  const click = (pitch = 1) => {
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
      o.type = 'square'; o.frequency.value = 1800 * pitch; g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.0001, t + .03);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .04);
    } catch {}
  };

  function images(items) {
    return Promise.all(items.map(m => new Promise(resolve => {
      const src = m.thumb || m.url; if (!src) return resolve(null);
      const img = new Image(); img.onload = () => resolve(img); img.onerror = () => resolve(null); img.src = src;
    })));
  }

  // Up to 24 pockets. Small libraries repeat around the wheel; big ones are sampled, always including the winner.
  function pockets(items, winnerId) {
    const winner = items.find(m => m.id === winnerId) || items[0];
    let list = items.length > 24 ? [winner, ...items.filter(m => m !== winner).sort(() => Math.random() - .5).slice(0, 23)] : [...items];
    while (list.length < 12) list = list.concat(items);
    list = list.slice(0, Math.max(12, Math.min(24, list.length))).sort(() => Math.random() - .5);
    const index = list.findIndex(m => m.id === winner.id);
    return { list, index: index < 0 ? 0 : index, winner };
  }

  function draw(state) {
    const { w, h, dpr, list, imgs, rot, ball, ballR, landed, drop, time } = state;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) * .46, n = list.length, slice = TAU / n;
    // outer rim and ball track
    const rim = ctx.createRadialGradient(cx, cy, R * .8, cx, cy, R * 1.04);
    rim.addColorStop(0, '#2a1c0e'); rim.addColorStop(.6, '#5b3a17'); rim.addColorStop(1, '#1a1109');
    ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(cx, cy, R * 1.04, 0, TAU); ctx.fill();
    ctx.fillStyle = '#0d0f0e'; ctx.beginPath(); ctx.arc(cx, cy, R * .93, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#e9c46a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, R * 1.035, 0, TAU); ctx.stroke();
    // pockets with photos
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
    for (let i = 0; i < n; i++) {
      const a0 = -Math.PI / 2 + i * slice - slice / 2, a1 = a0 + slice, r0 = R * .42, r1 = R * .9;
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r1, a0, a1); ctx.arc(0, 0, r0, a1, a0, true); ctx.closePath();
      ctx.fillStyle = i === 0 ? '#1f3a12' : i % 2 ? '#151816' : '#3a0f14'; ctx.fill();
      const p = Math.min(1, Math.max(0, (drop - i * .035) / .3)); // photos drop in one after another
      const img = imgs[i];
      if (img && p > 0) {
        ctx.clip(); const mid = a0 + slice / 2, rr = (r0 + r1) / 2 + (1 - p) * R * .9, s = (r1 - r0) * 1.05;
        ctx.globalAlpha = .55 + .45 * p;
        ctx.translate(Math.cos(mid) * rr, Math.sin(mid) * rr); ctx.rotate(mid + Math.PI / 2);
        const k = Math.max(s / img.width, s / img.height); ctx.drawImage(img, -img.width * k / 2, -img.height * k / 2, img.width * k, img.height * k);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r1, a0, a1); ctx.arc(0, 0, r0, a1, a0, true); ctx.closePath();
      const lit = landed && i === state.index;
      ctx.strokeStyle = lit ? '#c5ff63' : '#d7b25f'; ctx.lineWidth = lit ? 4 : 1.4; if (lit) { ctx.shadowColor = '#c5ff63'; ctx.shadowBlur = 24; } ctx.stroke(); ctx.restore();
      if (!lit) { ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r1, a0, a1); ctx.arc(0, 0, r0, a1, a0, true); ctx.closePath(); ctx.fillStyle = i % 2 ? '#0000002e' : '#5a001425'; ctx.fill(); ctx.restore(); }
    }
    // centre turret
    const hub = ctx.createRadialGradient(0, -R * .1, R * .05, 0, 0, R * .42);
    hub.addColorStop(0, '#f6dfa0'); hub.addColorStop(.5, '#b8862f'); hub.addColorStop(1, '#3d280c');
    ctx.fillStyle = hub; ctx.beginPath(); ctx.arc(0, 0, R * .4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#0d0f0e'; ctx.beginPath(); ctx.arc(0, 0, R * .26, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#e9c46a'; ctx.lineWidth = 3; for (let k = 0; k < 4; k++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(-R * .36, 0); ctx.lineTo(R * .36, 0); ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = '#c5ff63'; ctx.font = `700 ${R * .24}px Studio, Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = '#c5ff63'; ctx.shadowBlur = 18; ctx.fillText('✳', cx, cy + R * .01); ctx.shadowBlur = 0;
    // ball
    if (ball != null) {
      const bx = cx + Math.cos(ball) * R * ballR, by = cy + Math.sin(ball) * R * ballR;
      const g = ctx.createRadialGradient(bx - 3, by - 3, 1, bx, by, R * .045);
      g.addColorStop(0, '#fff'); g.addColorStop(1, '#b9c2be'); ctx.fillStyle = g;
      ctx.shadowColor = '#fff8'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(bx, by, R * .04, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
    }
    // pointer at the top
    ctx.fillStyle = landed ? '#c5ff63' : '#f4f6ef'; ctx.beginPath(); ctx.moveTo(cx, cy - R * .9); ctx.lineTo(cx - R * .06, cy - R * 1.1); ctx.lineTo(cx + R * .06, cy - R * 1.1); ctx.closePath(); ctx.fill();
    void time;
  }

  async function spin({ items, winnerId, reduced = false, onTick }) {
    const { list, index, winner } = pockets(items, winnerId);
    const imgs = await images(list);
    root.hidden = false; root.classList.remove('done'); winnerImg.hidden = true; label.textContent = 'Loading your moments…';
    const box = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    const w = box.width, h = box.height; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const n = list.length, slice = TAU / n;
    // The winning pocket finishes under the pointer at the top after several fast turns.
    const turns = reduced ? 0 : 7 + Math.floor(Math.random() * 3);
    const finalRot = -index * slice - turns * TAU + (Math.random() - .5) * slice * .5;
    const state = { w, h, dpr, list, imgs, index, rot: 0, ball: null, ballR: .97, landed: false, drop: 0, time: 0 };
    const loadMs = reduced ? 0 : 900, spinMs = reduced ? 0 : 4200;
    const t0 = performance.now(); let lastPocket = 0;
    await new Promise(resolve => {
      const frame = now => {
        const t = now - t0;
        if (t < loadMs) { state.drop = (t / loadMs) * (1 + n * .035); if (Math.floor(state.drop / .035) !== lastPocket) { lastPocket = Math.floor(state.drop / .035); if (lastPocket < n) click(.6); } }
        else {
          state.drop = 99; label.textContent = 'Spinning your camera roll…';
          const p = Math.min(1, (t - loadMs) / Math.max(1, spinMs)), e = easeOut(p);
          state.rot = finalRot * e;
          // the ball runs the other way, slows, then drops into the winning pocket at the top
          const ballEnd = -Math.PI / 2, ballStart = ballEnd + (turns + 3) * TAU;
          state.ball = ballStart + (ballEnd - ballStart) * easeOut(Math.min(1, p * 1.05));
          state.ballR = p < .75 ? .97 : .97 - (p - .75) / .25 * .3 + Math.sin(p * 60) * (1 - p) * .03;
          const pocket = Math.floor((-state.rot + slice / 2) / slice);
          if (pocket !== lastPocket) { lastPocket = pocket; click(1 + (1 - p) * .4); onTick?.(); }
          if (p >= 1) { state.landed = true; draw(state); return resolve(); }
        }
        draw(state); requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    navigator.vibrate?.([12, 40, 22]);
    label.textContent = 'It landed on…';
    winnerImg.src = winner.thumb || winner.url || ''; winnerImg.hidden = false; root.classList.add('done');
    await new Promise(r => setTimeout(r, reduced ? 200 : 1100));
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
