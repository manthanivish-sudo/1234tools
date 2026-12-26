/**
 * The GIF encoder behind the Architecture Tools (engine/arch-export.js): a
 * module worker around gifenc 1.0.3 (MIT, engine/vendor/gifenc.esm.js).
 *
 * A diagram is flat colour and most of it stands still, so this differs from
 * engine/social-gif-worker.js (made for filmed frames) in two ways: no
 * dither, and after the first frame only the pixels that changed are
 * written; the rest are marked transparent, which LZW packs to almost
 * nothing. A frame with no change at all just lengthens the one before it.
 *
 * Messages (id echoed back with ok): palette { samples } · start { width,
 * height } · frame { data: ArrayBuffer RGBA, delay ms } · finish {} →
 * { bytes, frames } · cancel {}. Imported on the page (no module workers),
 * call handle() directly.
 */
import { GIFEncoder, quantize, applyPalette } from '/engine/vendor/gifenc.esm.js';

let palette = null, job = null;

function flush() {
  if (!job || !job.held) return;
  const h = job.held; job.held = null;
  job.enc.writeFrame(h.index, job.w, job.h, h.first ? { palette: job.pal, delay: h.delay, repeat: 0 } : { delay: h.delay, transparent: true, transparentIndex: job.clear, dispose: 1 });
  job.n++;
}

export function handle(m) {
  switch (m.type) {
    case 'palette': palette = quantize(new Uint8ClampedArray(m.samples), 255, { format: 'rgb565' }); return { colours: palette.length };
    case 'start': {
      if (!palette) throw new Error('no palette');
      const pal = palette.map((c) => c.slice(0, 3)); const clear = pal.length; pal.push([0, 0, 0]);
      job = { enc: GIFEncoder(), w: m.width, h: m.height, pal, clear, prev: null, held: null, n: 0 }; return {};
    }
    case 'frame': {
      if (!job) throw new Error('no GIF started');
      const d = new Uint8ClampedArray(m.data);
      if (d.length !== job.w * job.h * 4) throw new Error('wrong frame size');
      const now = applyPalette(d, palette, 'rgb565');
      if (!job.prev) { job.held = { index: now, delay: m.delay, first: true }; job.prev = now; return {}; }
      const out = new Uint8Array(now.length); let changed = 0;
      for (let i = 0; i < now.length; i++) { if (now[i] === job.prev[i]) out[i] = job.clear; else { out[i] = now[i]; changed++; } }
      if (!changed) { job.held.delay += m.delay; return {}; }
      flush(); job.held = { index: out, delay: m.delay }; job.prev = now; return {};
    }
    case 'finish': { if (!job) throw new Error('no GIF started'); flush(); job.enc.finish(); const bytes = job.enc.bytes(), frames = job.n; job = null; return { bytes, frames, transfer: [bytes.buffer] }; }
    case 'cancel': job = null; return {};
    default: throw new Error('unknown message ' + m.type);
  }
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = (e) => {
    const m = e.data || {};
    try { const r = handle(m), t = r.transfer || []; delete r.transfer; self.postMessage(Object.assign({ id: m.id, ok: true }, r), t); }
    catch (err) { self.postMessage({ id: m.id, ok: false, error: String((err && err.message) || err) }); }
  };
}
