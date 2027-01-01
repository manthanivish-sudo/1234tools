/*
 * The Passport Photo Maker's face checks (window.MVRPassportChecks), loaded
 * when someone presses "Check and frame my photo". Four small models run in
 * the site's own ONNX runtime, on the device:
 *
 *   ultraface-rfb-640.onnx      finds the face (1.5 MB)
 *   face-landmarks-478.onnx     478 points on it (2.5 MB)
 *   face-blendshapes-52.onnx    smile, open mouth, closed eyes (1.0 MB)
 *   glasses-strip-96x44.onnx    glasses over the eyes (0.2 MB)
 *
 * The middle two are MediaPipe's Face Landmarker models (Apache-2.0) converted
 * to ONNX: engine/models/README-face-landmarks.txt. MediaPipe's own web
 * runtime is not used: version 1.5.0 carries a Google logging address.
 *
 * measure() turns a photo into numbers and verdicts() turns the numbers into
 * the lines the page shows. The limits were set on one set of FairFace
 * photos and counted on another: build/passport/README.md has the figures.
 */
(function () {
  'use strict';
  const DIR = '/engine/models/';
  const FACE = { url: DIR + 'ultraface-rfb-640.onnx', bytes: 1575192 };
  const MESH = { url: DIR + 'face-landmarks-478.onnx', bytes: 2545611 };
  const BLEND = { url: DIR + 'face-blendshapes-52.onnx', bytes: 987922 };
  const GLASSES = { url: DIR + 'glasses-strip-96x44.onnx', bytes: 200251 };
  /* the 146 mesh points the expression model reads (MediaPipe, face_blendshapes_graph.cc) */
  const SUB = [0, 1, 4, 5, 6, 7, 8, 10, 13, 14, 17, 21, 33, 37, 39, 40, 46, 52, 53, 54, 55, 58, 61, 63, 65, 66, 67, 70, 78, 80, 81, 82, 84, 87, 88, 91, 93, 95, 103, 105, 107, 109, 127, 132, 133, 136, 144, 145, 146, 148, 149, 150, 152, 153, 154, 155, 157, 158, 159, 160, 161, 162, 163, 168, 172, 173, 176, 178, 181, 185, 191, 195, 197, 234, 246, 249, 251, 263, 267, 269, 270, 276, 282, 283, 284, 285, 288, 291, 293, 295, 296, 297, 300, 308, 310, 311, 312, 314, 317, 318, 321, 323, 324, 332, 334, 336, 338, 356, 361, 362, 365, 373, 374, 375, 377, 378, 379, 380, 381, 382, 384, 385, 386, 387, 388, 389, 390, 397, 398, 400, 402, 405, 409, 415, 454, 466, 468, 469, 470, 471, 472, 473, 474, 475, 476, 477];
  /* the scores used, by their place in the model's 52 */
  const B = { blinkL: 9, blinkR: 10, jawOpen: 25, smileL: 44, smileR: 45 };

  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const sizeOf = (img) => ({ w: img.naturalWidth || img.width, h: img.naturalHeight || img.height });
  const median = (a) => { const s = Array.from(a).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };

  /** img turned clockwise by q quarter turns, as a canvas no longer than `max` a side. */
  function turned(img, q, max) {
    const { w, h } = sizeOf(img), k = max ? Math.min(1, max / Math.max(w, h)) : 1;
    const dw = Math.round(w * k), dh = Math.round(h * k);
    const c = q % 2 ? canvas(dh, dw) : canvas(dw, dh);
    const x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high';
    x.translate(c.width / 2, c.height / 2); x.rotate(q * Math.PI / 2);
    x.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    return c;
  }

  /** The faces in a picture, biggest first: { x, y, w, h, score } in its own pixels. */
  async function faces(load, img, onProgress) {
    const R = await load(FACE.url, { bytes: FACE.bytes, onProgress });
    const IW = 640, IH = 480, c = canvas(IW, IH), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, IW, IH);
    const px = x.getImageData(0, 0, IW, IH).data, n = IW * IH, input = new Float32Array(3 * n);
    for (let i = 0, j = 0; i < n; i++, j += 4) { input[i] = (px[j] - 127) / 128; input[n + i] = (px[j + 1] - 127) / 128; input[2 * n + i] = (px[j + 2] - 127) / 128; }
    const out = await R.session.run({ input: new R.ort.Tensor('float32', input, [1, 3, IH, IW]) });
    const sc = out.scores.data, bx = out.boxes.data, N = out.scores.dims[1], { w: W, h: H } = sizeOf(img);
    const all = [];
    for (let i = 0; i < N; i++) {
      if (sc[i * 2 + 1] < 0.7) continue;
      all.push({ x: bx[i * 4] * W, y: bx[i * 4 + 1] * H, w: (bx[i * 4 + 2] - bx[i * 4]) * W, h: (bx[i * 4 + 3] - bx[i * 4 + 1]) * H, score: sc[i * 2 + 1] });
    }
    all.sort((a, b) => b.score - a.score);
    const kept = [];
    for (const f of all) {
      if (!kept.some((k) => {
        const iw = Math.min(f.x + f.w, k.x + k.w) - Math.max(f.x, k.x), ih = Math.min(f.y + f.h, k.y + k.h) - Math.max(f.y, k.y);
        return iw > 0 && ih > 0 && iw * ih > 0.3 * Math.min(f.w * f.h, k.w * k.h);
      })) kept.push(f);
    }
    return kept.sort((a, b) => b.w * b.h - a.w * a.h);
  }

  /** 478 points { x, y, z } in the picture's pixels, from a box around the face. */
  async function mesh(load, img, box, onProgress) {
    const R = await load(MESH.url, { bytes: MESH.bytes, onProgress });
    const S = 256, c = canvas(S, S), x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high';
    let roi = { cx: box.x + box.w / 2, cy: box.y + box.h / 2, size: Math.max(box.w, box.h) * 1.5, a: 0 };
    let pts = null, score = 0;
    /* twice: the second crop is centred on, and levelled by, the first one's points */
    for (let pass = 0; pass < 2; pass++) {
      x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#000'; x.fillRect(0, 0, S, S);
      x.translate(S / 2, S / 2); x.rotate(-roi.a); x.scale(S / roi.size, S / roi.size); x.translate(-roi.cx, -roi.cy);
      x.drawImage(img, 0, 0);
      const px = x.getImageData(0, 0, S, S).data, input = new Float32Array(S * S * 3);
      for (let i = 0, j = 0; j < px.length; j += 4) { input[i++] = px[j] / 255; input[i++] = px[j + 1] / 255; input[i++] = px[j + 2] / 255; }
      const out = await R.session.run({ [R.session.inputNames[0]]: new R.ort.Tensor('float32', input, [1, S, S, 3]) });
      const raw = out[R.session.outputNames[0]].data;
      score = out[R.session.outputNames[1]].data[0];
      const k = roi.size / S, ca = Math.cos(roi.a), sa = Math.sin(roi.a);
      pts = [];
      for (let i = 0; i < 478; i++) {
        const u = (raw[i * 3] - S / 2) * k, v = (raw[i * 3 + 1] - S / 2) * k;
        pts.push({ x: roi.cx + u * ca - v * sa, y: roi.cy + u * sa + v * ca, z: raw[i * 3 + 2] * k, u: raw[i * 3], v: raw[i * 3 + 1] });
      }
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
      roi = { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, size: Math.max(x1 - x0, y1 - y0) * 1.5, a: Math.atan2(pts[263].y - pts[33].y, pts[263].x - pts[33].x) };
    }
    return { pts, score };
  }

  async function expression(load, pts, onProgress) {
    const R = await load(BLEND.url, { bytes: BLEND.bytes, onProgress });
    const input = new Float32Array(SUB.length * 2);
    SUB.forEach((k, i) => { input[i * 2] = pts[k].u; input[i * 2 + 1] = pts[k].v; });
    const out = await R.session.run({ [R.session.inputNames[0]]: new R.ort.Tensor('float32', input, [1, 146, 2]) });
    const s = out[R.session.outputNames[0]].data, r = {};
    for (const k in B) r[k] = s[B[k]];
    return r;
  }

  /* ---- the numbers ---- */
  const G = 240;                                        // the levelled face: outer eye corners at (60,100) and (180,100)
  function level(img, pts) {
    const a = pts[33], b = pts[263], ang = Math.atan2(b.y - a.y, b.x - a.x), d = Math.hypot(b.x - a.x, b.y - a.y);
    const c = canvas(G, G), x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high';
    x.translate(120, 100); x.rotate(-ang); x.scale(120 / d, 120 / d); x.translate(-(a.x + b.x) / 2, -(a.y + b.y) / 2);
    x.drawImage(img, 0, 0);
    const at = (p) => {
      const dx = (p.x - (a.x + b.x) / 2) * 120 / d, dy = (p.y - (a.y + b.y) / 2) * 120 / d;
      return { x: 120 + dx * Math.cos(-ang) - dy * Math.sin(-ang), y: 100 + dx * Math.sin(-ang) + dy * Math.cos(-ang) };
    };
    const px = x.getImageData(0, 0, G, G).data, L = new Float32Array(G * G);
    for (let i = 0, j = 0; i < L.length; i++, j += 4) L[i] = 0.2126 * px[j] + 0.7152 * px[j + 1] + 0.0722 * px[j + 2];
    return { L, at, d, c };
  }
  /* the eyes, levelled: 96×44 greys with their own average and spread taken out, what the glasses model reads */
  const EW = 96, EH = 44;
  function strip(c) {
    const s = canvas(EW, EH), x = s.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high';
    x.drawImage(c, 12, 50, 216, 99, 0, 0, EW, EH);
    const px = x.getImageData(0, 0, EW, EH).data, v = new Float32Array(EW * EH);
    let m = 0, q = 0;
    for (let i = 0, j = 0; i < v.length; i++, j += 4) { v[i] = 0.2126 * px[j] + 0.7152 * px[j + 1] + 0.0722 * px[j + 2]; m += v[i]; }
    m /= v.length;
    for (const k of v) q += (k - m) * (k - m);
    q = Math.sqrt(q / v.length) + 4;
    for (let i = 0; i < v.length; i++) v[i] = (v[i] - m) / q;
    return v;
  }
  const disc = (L, c, r) => {
    const v = [];
    for (let y = Math.max(0, Math.round(c.y - r)); y <= Math.min(G - 1, c.y + r); y++) for (let x = Math.max(0, Math.round(c.x - r)); x <= Math.min(G - 1, c.x + r); x++)
      if ((x - c.x) * (x - c.x) + (y - c.y) * (y - c.y) <= r * r) v.push(L[y * G + x]);
    return v;
  };
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };

  function numbers(img, pts) {
    const { L, at, d, c } = level(img, pts);
    const P = (i) => at(pts[i]);
    const cheekA = median(disc(L, P(50), 11)), cheekB = median(disc(L, P(280), 11));
    const brow = median(disc(L, P(151), 9));
    const skin = median([cheekA, cheekB, brow]), norm = skin + 20;
    const deg = 180 / Math.PI, p = pts;
    const eye = (t, b, o, i) => Math.hypot(p[t].x - p[b].x, p[t].y - p[b].y) / Math.hypot(p[o].x - p[i].x, p[o].y - p[i].y);
    /* how sharp: the mean second difference around the eyes, against the skin's brightness */
    let lap = 0, n = 0;
    for (let y = 82; y < 118; y++) for (let x = 56; x < 184; x++) { const i = y * G + x; lap += Math.abs(4 * L[i] - L[i - 1] - L[i + 1] - L[i - G] - L[i + G]); n++; }
    let hot = 0, all = 0;
    for (const k of [50, 280, 151, 1]) for (const v of disc(L, P(k), 11)) { all++; if (v > 250) hot++; }
    return {
      eyePx: d, strip: strip(c),
      roll: Math.atan2(p[263].y - p[33].y, p[263].x - p[33].x) * deg,
      yaw: Math.atan2(p[454].z - p[234].z, Math.hypot(p[454].x - p[234].x, p[454].y - p[234].y)) * deg,
      pitch: Math.atan2(p[10].z - p[152].z, Math.hypot(p[10].x - p[152].x, p[10].y - p[152].y)) * deg,
      openL: eye(159, 145, 33, 133), openR: eye(386, 374, 263, 362),
      mouth: eye(13, 14, 78, 308),
      side: Math.min(lin(cheekA), lin(cheekB)) / Math.max(lin(cheekA), lin(cheekB), 1e-4),
      hot: hot / all, sharp: lap / n / norm
    };
  }

  /**
   * Everything about one photo. load is AIImg.loadSession. Tries the photo as
   * it is and turned each way, and says which way up it found the face.
   */
  async function measure(load, img, o) {
    o = o || {};
    let best = null;
    for (const q of o.turns || [0, 1, 3, 2]) {
      const c = turned(img, q, 1600), f = await faces(load, c, o.onProgress);
      if (!f.length) continue;
      const m = await mesh(load, c, f[0], o.onProgress);
      const up = Math.cos(Math.atan2(m.pts[263].y - m.pts[33].y, m.pts[263].x - m.pts[33].x));
      const rank = m.score * f[0].score * Math.max(0, up);     // the mesh score is a logit: about 4 on a poor fit, 15 and up on a good one
      if (!best || rank > best.rank) best = { rank, q, c, f, m };
    }
    if (!best) return null;
    const face = best.f[0], k = (best.q % 2 ? sizeOf(img).h : sizeOf(img).w) / best.c.width;
    const r = numbers(best.c, best.m.pts);
    Object.assign(r, await expression(load, best.m.pts, o.onProgress));
    const Q = await load(GLASSES.url, { bytes: GLASSES.bytes, onProgress: o.onProgress });
    r.glasses = (await Q.session.run({ eyes: new Q.ort.Tensor('float32', r.strip, [1, 1, EH, EW]) })).glasses.data[0];
    delete r.strip;
    r.turn = best.q; r.rank = best.rank; r.score = face.score; r.meshScore = best.m.score;
    r.others = best.f.slice(1).filter((f) => f.w * f.h > 0.12 * face.w * face.h).length;
    r.eyePx *= k;
    /* back to the photo's own pixels, turned upright */
    r.face = { x: face.x * k, y: face.y * k, w: face.w * k, h: face.h * k };
    r.points = { top: best.m.pts[10], chin: best.m.pts[152], eyeA: best.m.pts[33], eyeB: best.m.pts[263], sideA: best.m.pts[234], sideB: best.m.pts[454] };
    for (const i in r.points) r.points[i] = { x: r.points[i].x * k, y: r.points[i].y * k };
    return r;
  }

  /* ---- what the page says ---- */
  const LIMITS = { yaw: 14, pitch: 16, blink: 0.5, open: 0.17, smile: 0.6, mouth: 0.19, glasses: 0.88, side: 0.45, hot: 0.05, sharp: 0.012, eyePx: 90 };
  /** The lines for a photo's numbers: [{ id, ok, text }]. */
  function verdicts(m) {
    const T = LIMITS, out = [];
    const say = (id, bad, no, yes) => out.push({ id, ok: !bad, text: bad ? no : yes });
    say('one', m.others > 0, 'Another face is in the picture. Only you may be in it.', 'One face in the picture');
    /* straight-on faces measure about −1° and −5° here, so the limits are taken from there */
    say('straight', Math.abs(m.yaw + 1) > T.yaw || Math.abs(m.pitch + 5) > T.pitch, 'Your head looks turned or tipped. Face the camera squarely, with the lens at eye height.', 'Facing the camera');
    say('eyes', Math.max(m.blinkL, m.blinkR) > T.blink && Math.min(m.openL, m.openR) < T.open, 'Your eyes may be closed or narrowed. Keep both open and look at the lens.', 'Eyes open');
    say('mouth', (m.smileL + m.smileR) / 2 > T.smile || m.mouth > T.mouth, 'This looks like a smile or an open mouth. Use a plain expression with your mouth closed.', 'Plain expression, mouth closed');
    say('glasses', m.glasses > T.glasses, 'You may be wearing glasses. Take them off, unless your issuer allows them for a medical reason.', 'No glasses seen');
    say('light', m.side < T.side || m.hot > T.hot, m.hot > T.hot ? 'Part of your face is washed out by bright light. Move out of direct light or switch the flash off.' : 'One side of your face is much darker. Face a window, so the light is even and leaves no shadow.', 'Even light on your face');
    say('sharp', m.sharp < T.sharp || m.eyePx < T.eyePx, m.eyePx < T.eyePx ? 'Your face is small in this photo, so it will print soft. Use a closer or larger photo.' : 'The photo looks blurred. Hold the camera still, or rest it on something.', 'Sharp enough');
    return out;
  }

  const api = { measure, verdicts, turned, faces, LIMITS };
  if (typeof window !== 'undefined') window.MVRPassportChecks = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
