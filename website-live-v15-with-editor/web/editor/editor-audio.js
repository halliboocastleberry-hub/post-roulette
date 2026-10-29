// Sound for the editor: original clip audio, music and voiceover, mixed with Web Audio.
// The same mix plays through the speakers while editing and is recorded into exports.
export function createMixer() {
  let ctx = null, master = null, speakers = null, exportDest = null;
  const nodes = new Map();      // <video> element -> GainNode
  let playing = [];             // scheduled AudioBufferSourceNodes

  function ensure() {
    if (!ctx) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return null;
      ctx = new A(); master = ctx.createGain(); speakers = ctx.createGain();
      master.connect(speakers); speakers.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  // Route a video's own sound through the mixer (once per element).
  function attach(element) {
    if (!ensure() || nodes.has(element)) return nodes.get(element);
    try {
      const source = ctx.createMediaElementSource(element), gain = ctx.createGain();
      gain.gain.value = 0; source.connect(gain); gain.connect(master);
      element.muted = false; nodes.set(element, gain); return gain;
    } catch { return null; }
  }
  function setElementVolume(element, value) { const g = nodes.get(element); if (g) g.gain.setTargetAtTime(value, ctx.currentTime, .02); }

  async function decode(blob) {
    const c = ensure(); if (!c) throw new Error('Sound isn’t supported in this browser.');
    const data = await blob.arrayBuffer();
    return await new Promise((resolve, reject) => c.decodeAudioData(data, resolve, () => reject(new Error('This audio file could not open. Try MP3, M4A or WAV.'))));
  }

  function stop() { for (const s of playing) { try { s.stop(); } catch {} } playing = []; }
  // Schedule every music/voice item that overlaps the timeline from `from` seconds.
  function play(items, from, buffers, timelineEnd) {
    if (!ensure()) return; stop();
    const now = ctx.currentTime + .03;
    for (const item of items) {
      const buffer = buffers(item.mediaId); if (!buffer || item.muted) continue;
      const end = Math.min(item.end, timelineEnd); if (end <= from || item.start >= timelineEnd) continue;
      const begin = Math.max(from, item.start), when = now + (begin - from), offset = (item.offset || 0) + (begin - item.start), length = end - begin;
      if (offset >= buffer.duration) continue;
      const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buffer;
      const vol = item.volume ?? 1, fi = item.fadeIn || 0, fo = item.fadeOut || 0;
      const level = t => { let v = vol; if (fi && t - item.start < fi) v *= (t - item.start) / fi; if (fo && end - t < fo) v *= (end - t) / fo; return Math.max(0, v); };
      g.gain.setValueAtTime(level(begin), when);
      if (fi && begin < item.start + fi) g.gain.linearRampToValueAtTime(vol, when + (item.start + fi - begin));
      if (fo) { const fadeAt = Math.max(begin, end - fo); g.gain.setValueAtTime(level(fadeAt), when + (fadeAt - begin)); g.gain.linearRampToValueAtTime(0, when + length); }
      src.connect(g); g.connect(master); src.start(when, offset, length); playing.push(src);
    }
  }
  // Exports record the mix; the speakers stay quiet so the room doesn't echo into a voiceover.
  function exportTracks() { if (!ensure()) return []; exportDest = ctx.createMediaStreamDestination(); master.connect(exportDest); speakers.gain.value = 0; return exportDest.stream.getAudioTracks(); }
  function endExport() { if (exportDest) { try { master.disconnect(exportDest); } catch {} exportDest = null; } if (speakers) speakers.gain.value = 1; }
  function quiet(on) { if (speakers) speakers.gain.value = on ? 0 : 1; }

  // Voiceover recording from the microphone.
  let recorder = null, mic = null, chunks = [];
  async function recordStart() {
    mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    chunks = []; recorder = new MediaRecorder(mic); recorder.ondataavailable = e => e.data.size && chunks.push(e.data); recorder.start(200);
  }
  function recordStop() {
    return new Promise(resolve => {
      if (!recorder) return resolve(null);
      recorder.onstop = () => { mic.getTracks().forEach(t => t.stop()); const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }); recorder = null; resolve(blob); };
      recorder.stop();
    });
  }
  const recording = () => !!recorder;

  return { ensure, attach, setElementVolume, decode, play, stop, exportTracks, endExport, quiet, recordStart, recordStop, recording, get context() { return ctx; } };
}

// A small waveform picture for timeline bars.
export function waveform(buffer, width = 600, height = 40, color = '#ffffffb0') {
  const c = document.createElement('canvas'); c.width = width; c.height = height; const x = c.getContext('2d');
  const data = buffer.getChannelData(0), step = Math.max(1, Math.floor(data.length / width));
  x.fillStyle = color;
  for (let i = 0; i < width; i++) { let peak = 0; for (let j = i * step; j < Math.min(data.length, (i + 1) * step); j += 16) peak = Math.max(peak, Math.abs(data[j])); const h = Math.max(1, peak * height * .95); x.fillRect(i, (height - h) / 2, 1, h); }
  return c.toDataURL('image/png');
}
