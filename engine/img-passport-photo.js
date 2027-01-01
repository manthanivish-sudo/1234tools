(function(){
function optimiseSVGRef(src, opts) {
  const fn = (typeof window !== 'undefined' && window.MVRImage && window.MVRImage.optimiseSVG)
    || (typeof require !== 'undefined' ? require('./imagecore.js').optimiseSVG : null);
  if (!fn) throw new Error('imagecore not loaded');
  return fn(src, opts);
}

/* The documents, with the size, head height and background each one's
   issuer publishes, and the page each was read from: engine/img-passport-presets.js */
const P = (typeof window !== 'undefined' && window.MVRPassportPresets) || [];
const byId = (id) => P.find((p) => p.id === id) || P[0];
const DPI = 300;
const mmToPx = (mm) => Math.round(mm / 25.4 * DPI);
const pxToMm = (px) => px / DPI * 25.4;
/* ICAO 9303: the head (chin to crown) is 70–80% of the photo's height where
   an issuer gives no figure of its own */
const headRange = (p) => p.head || [p.h * 0.7, p.h * 0.8];

/* where the guide puts the chin: low enough that the tallest head allowed
   still leaves 2 mm above the crown, and no lower than 90% of the height */
function guideOf(p) {
  const H = p.h, [hmin, hmax] = headRange(p);
  const chin = Math.min(H * 0.9, Math.max(hmax + 2, H * 0.78));
  const eyes = p.eyes ? [H - p.eyes[1], H - p.eyes[0]] : [chin - hmax * 0.6, chin - hmin * 0.5];
  return { chin, crownMin: chin - hmax, crownMax: chin - hmin, eyes, cx: p.w / 2, hmin, hmax };
}

/* what each photo has been given, kept across settings changes:
   source url → { turn, flip, zoom, cx, cy, tilt, head, auto, adj, check } */
const frames = new Map();
const noAdjust = () => ({ bright: 0, contrast: 0, warm: 0, sat: 0, sharp: 0 });

/* The crown is not one of the face mesh's points. On 15 heads marked by eye
   it sat 1.22 (bald) to 1.45 (full hair) times as far above the chin as the
   mesh's top-of-forehead point, 1.32 in the middle, so the page calls the
   head height it reports an estimate. */
const CROWN = 1.32;

/* the rules nearly every issuer shares that no measurement here can judge */
const BY_EYE = [
  'Nothing covers your face, and no hair falls across your eyes',
  'No hat, cap or headband, unless you wear it for religious or medical reasons',
  'No shadow on the wall behind you, and no red eye',
  'A recent photo: the UK asks for one from the last month, many others for the last six months'
];

/* ---- light and colour, worked on the pixels so every browser agrees ---- */
const adjusted = (A) => !!A && Object.keys(A).some((k) => A[k] !== 0);
function adjust(ctx, w, h, A) {
  if (!adjusted(A)) return;
  const d = ctx.getImageData(0, 0, w, h), p = d.data;
  const g = Math.pow(2, -A.bright / 50), c = 1 + A.contrast / 100, sat = 1 + A.sat / 100;
  const lut = (gain) => { const t = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) t[i] = (Math.pow(Math.min(1, i / 255 * gain), g) * 255 - 128) * c + 128; return t; };
  const R = lut(1 + A.warm * 0.004), G = lut(1), B = lut(1 - A.warm * 0.004);
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const r = R[p[i]], gr = G[p[i + 1]], b = B[p[i + 2]], l = 0.2126 * r + 0.7152 * gr + 0.0722 * b;
    p[i] = l + (r - l) * sat; p[i + 1] = l + (gr - l) * sat; p[i + 2] = l + (b - l) * sat;
  }
  if (A.sharp > 0) {
    const q = new Uint8ClampedArray(p), k = A.sharp / 100, row = w * 4;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4;
      for (let j = i; j < i + 3; j++) p[j] = q[j] + k * (q[j] - (q[j - 4] + q[j + 4] + q[j - row] + q[j + row]) / 4);
    }
  }
  ctx.putImageData(d, 0, 0);
}

/* Where the file was made, in its own details (EXIF; a PNG gets XMP as well).
   The notice covers the tool: the photograph stays its owner's. */
function madeHere(type) {
  const year = new Date().getFullYear();
  const about = 'Generated on 1234Tools.com by MVR IT Services Ltd (MANTHANI)';
  const rights = 'Software (c) ' + year + ' MVR IT Services Ltd, MANTHANI. All rights reserved. The photograph belongs to its owner.';
  const meta = { exif: window.MVRImage.buildExif({ ImageDescription: about, Software: '1234Tools.com Passport & ID Photo Maker', Copyright: rights }) };
  if (type === 'image/png') {
    meta.xmp = '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmp:CreatorTool="1234Tools.com Passport &amp; ID Photo Maker"><dc:description><rdf:Alt><rdf:li xml:lang="x-default">' + about + '</rdf:li></rdf:Alt></dc:description><dc:rights><rdf:Alt><rdf:li xml:lang="x-default">' + rights + '</rdf:li></rdf:Alt></dc:rights></rdf:Description></rdf:RDF></x:xmpmeta>';
  }
  return meta;
}

window.IMAGE_TOOLS = window.IMAGE_TOOLS || {};
window.IMAGE_TOOLS["passport-photo"] = {
"title": "Passport & ID Photo Maker",
"kind": "editor",
"multiple": false,
"codecs": "wasm",
"description": "Make passport, visa and ID photos for " + (P.length || 'over 40') + " documents, framed to each issuer’s head-size guide, with a KB limit and 6×4 in or A4 print sheets.",
"keywords": ["passport photo maker","passport size photo","visa photo","id photo maker","passport photo online","35x45 photo","2x2 photo","passport photo a4 sheet","630x810 photo"],
"controls": [
  {"key":"preset","label":"Document","type":"select","default":"in-2x2","options":P.map((p) => ({ value: p.id, label: `${p.name} — ${p.px ? `${p.px[0]}×${p.px[1]} px` : `${+p.w.toFixed(1)}×${+p.h.toFixed(1)} mm`}` }))},
  {"key":"bgmode","label":"Background","type":"select","default":"keep","options":[{"value":"keep","label":"Keep the photo’s background"},{"value":"replace","label":"Replace with the colour below (cut out on this device)"}]},
  {"key":"bg","label":"New background colour","type":"color","default":"#ffffff"},
  {"key":"sheet","label":"Output","type":"select","default":"both","options":[{"value":"both","label":"Single photo + 6×4 print sheet"},{"value":"single","label":"Single photo only"},{"value":"sheet","label":"6×4 print sheet only"},{"value":"a4","label":"Single photo + A4 sheet"},{"value":"all","label":"Single photo, 6×4 and A4 sheets"}]},
  {"key":"format","label":"Save as","type":"select","default":"image/jpeg","options":[{"value":"image/jpeg","label":"JPEG — what portals and kiosks ask for"},{"value":"image/png","label":"PNG — lossless"}]},
  {"key":"quality","label":"JPEG quality","type":"range","default":95,"min":60,"max":100,"when":{"format":["image/jpeg"]}},
  {"key":"target","label":"Single photo under","type":"select","default":"0","options":[{"value":"0","label":"No size limit"},{"value":"20","label":"20 KB"},{"value":"50","label":"50 KB"},{"value":"100","label":"100 KB"},{"value":"200","label":"200 KB"},{"value":"240","label":"240 KB"},{"value":"300","label":"300 KB"},{"value":"500","label":"500 KB"},{"value":"custom","label":"Another size…"}],"when":{"format":["image/jpeg"]}},
  {"key":"targetKB","label":"Size limit (KB)","type":"number","default":100,"min":5,"when":{"target":["custom"]}},
  {"key":"details","label":"File details","type":"select","default":"on","options":[{"value":"on","label":"Say “Generated on 1234Tools.com”"},{"value":"off","label":"Leave them empty"}]}
],
"presetsData": P,
"guideOf": guideOf,
"runEditor": async (api, o) => {
  const { el } = api;
  const CORE = window.MVRImage;
  const src = api.sources[0];
  const p = byId(o.preset);
  const [W, H] = p.px || [mmToPx(p.w), mmToPx(p.h)];
  const g = guideOf(p);
  const headAsked = p.px ? `${p.headPct[0]}–${p.headPct[1]}% of the height` : `${+g.hmin.toFixed(1)}–${+g.hmax.toFixed(1)} mm`;
  if (!frames.has(src.url)) frames.set(src.url, { turn: 0, flip: false, zoom: 1, cx: src.img.naturalWidth / 2, cy: src.img.naturalHeight / 2, tilt: 0, head: null, auto: false, adj: noAdjust(), check: null });
  const F = frames.get(src.url);

  /* the photo the way up it was turned to; the cut-out is worked out from this, since the model expects upright people */
  const oriented = () => {
    if (!F.turn && !F.flip) return src;
    const key = F.turn + (F.flip ? 'm' : '');
    if (F.made && F.made.key === key) return F.made;
    const iw = src.img.naturalWidth, ih = src.img.naturalHeight, c = el('canvas');
    c.width = F.turn % 2 ? ih : iw; c.height = F.turn % 2 ? iw : ih;
    const x = c.getContext('2d');
    x.translate(c.width / 2, c.height / 2);
    if (F.flip) x.scale(-1, 1);
    x.rotate(F.turn * Math.PI / 2);
    x.drawImage(src.img, -iw / 2, -ih / 2);
    c.naturalWidth = c.width; c.naturalHeight = c.height;
    F.made = { key, img: c, file: src.file, url: src.url };
    return F.made;
  };
  const photo = oriented();
  let subject = photo.img;
  if (o.bgmode === 'replace') {
    subject = await api.subjectOnColour(photo, null);
    if (!subject) return false;
  }
  const nw = photo.img.naturalWidth, nh = photo.img.naturalHeight;
  const cover = Math.max(W / nw, H / nh);

  /* draw the photo into a W×H frame (or a view of it) */
  const layer = el('canvas');
  const drawFrame = (ctx, w, h) => {
    const k = w / W, cut = o.bgmode === 'replace';
    layer.width = w; layer.height = h;
    const x = layer.getContext('2d', { willReadFrequently: true });
    if (!cut) { x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h); }
    x.save();
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.translate(w / 2, h / 2);
    x.rotate(F.tilt * Math.PI / 180);
    const s = cover * F.zoom * k;
    x.scale(s, s);
    x.translate(-F.cx, -F.cy);
    x.drawImage(subject, 0, 0);
    x.restore();
    adjust(x, w, h, F.adj);                       // before the new background goes in, so that stays the colour chosen
    ctx.fillStyle = cut ? (o.bg || '#ffffff') : '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(layer, 0, 0);
  };
  /* does the photo reach all four corners of the frame? */
  const covered = () => {
    const a = -F.tilt * Math.PI / 180, s = cover * F.zoom, e = 1.5 / s;
    return [[-W, -H], [W, -H], [-W, H], [W, H]].every(([x, y]) => {
      const u = F.cx + (x * Math.cos(a) - y * Math.sin(a)) / 2 / s, v = F.cy + (x * Math.sin(a) + y * Math.cos(a)) / 2 / s;
      return u >= -e && v >= -e && u <= nw + e && v <= nh + e;
    });
  };

  /* ---- the framing view ---- */
  const wrap = el('div', 'select-wrap pp-wrap');
  wrap.appendChild(el('p', 'select-hint', 'Drag the photo, or use the arrow keys, until the chin sits on the gold line and the top of the head falls between the two dashed lines; zoom to fit. Or let the page turn, level, frame and check it for you.'));
  const tools = el('div', 'crop-tools');
  const autoBtn = el('button', 'btn-primary pp-auto', 'Check and frame my photo'); autoBtn.type = 'button';
  autoBtn.title = 'Runs on this device: 5 MB of face models and a 14 MB runtime are fetched from this site the first time';
  tools.appendChild(autoBtn);
  const button = (label, title, go) => { const b = el('button', 'btn-ghost', label); b.type = 'button'; b.title = title; b.addEventListener('click', go); tools.appendChild(b); return b; };
  const recentre = () => { const t = F.turn % 2; Object.assign(F, { zoom: 1, cx: (t ? src.img.naturalHeight : src.img.naturalWidth) / 2, cy: (t ? src.img.naturalWidth : src.img.naturalHeight) / 2, tilt: 0, head: null, auto: false }); };
  /* a mirrored photo turns the other way */
  const turnBy = (q) => { F.turn = (F.turn + (F.flip ? -q : q) + 4) % 4; recentre(); F.check = null; api.rerun(); };
  button('⟲ 90°', 'Turn the photo left', () => turnBy(-1));
  button('⟳ 90°', 'Turn the photo right', () => turnBy(1));
  button('Mirror', 'Selfie cameras often save a mirror image. A passport photo must not be one: use this to turn it back', () => { F.flip = !F.flip; F.cx = nw - F.cx; F.tilt = -F.tilt; api.rerun(); });
  const mk = (label, min, max, step, val, fmt, into) => {
    const l = el('label', 'crop-straighten'); l.appendChild(el('span', null, label));
    const r = el('input', 'range'); r.type = 'range'; r.min = min; r.max = max; r.step = step; r.value = val; r.setAttribute('aria-label', label);
    const out = el('span', 'range-val', fmt(val));
    r.addEventListener('input', () => { out.textContent = fmt(Number(r.value)); });
    l.appendChild(r); l.appendChild(out); (into || tools).appendChild(l);
    return r;
  };
  const zoomR = mk('Zoom', 50, 400, 1, Math.round(F.zoom * 100), (v) => v + '%');
  const tiltR = mk('Tilt', -45, 45, 0.5, F.tilt, (v) => +v.toFixed(1) + '°');
  const resetBtn = el('button', 'btn-ghost', 'Reset framing'); resetBtn.type = 'button'; tools.appendChild(resetBtn);
  wrap.appendChild(tools);
  const view = el('canvas', 'select-canvas pp-view');
  const VH = 460, vk = VH / H;
  view.width = Math.round(W * vk); view.height = VH;
  view.tabIndex = 0;
  view.setAttribute('aria-label', 'Framing. Drag or use the arrow keys to move the photo; plus and minus zoom.');
  wrap.appendChild(view);
  const legend = el('p', 'pp-legend', '');
  wrap.appendChild(legend);
  const note = el('p', 'pp-legend pp-note', '');
  if (p.note) wrap.appendChild(note);

  /* ---- light and colour ---- */
  const box = el('details', 'pp-adjust');
  box.appendChild(el('summary', null, 'Light and colour'));
  box.open = !!F.adjOpen;
  box.addEventListener('toggle', () => { F.adjOpen = box.open; });
  box.appendChild(el('p', 'pp-warn', p.noEdit
    ? p.name + ': the issuer refuses photos altered by software. Turning and cropping aside, retake the photo in better light instead of correcting it here.'
    : 'Many issuers refuse photos altered by software. Use these for ID cards and forms that allow it; for a passport, a new photo in better light is safer.'));
  const sliders = el('div', 'crop-tools');
  const knobs = [['bright', 'Brightness', -50, 50], ['contrast', 'Contrast', -50, 50], ['warm', 'Warmth', -50, 50], ['sat', 'Colour', -100, 100], ['sharp', 'Sharpness', 0, 100]].map(([k, label, min, max]) => {
    const r = mk(label, min, max, 1, F.adj[k], (v) => (v > 0 && min < 0 ? '+' : '') + v, sliders);
    r.addEventListener('input', () => { F.adj[k] = Number(r.value); paintView(); });
    r.addEventListener('change', () => update());
    return [k, r];
  });
  const plain = el('button', 'btn-ghost', 'Undo these'); plain.type = 'button';
  plain.addEventListener('click', () => { F.adj = noAdjust(); knobs.forEach(([, r]) => { r.value = 0; r.dispatchEvent(new Event('input')); }); update(); });
  sliders.appendChild(plain);
  box.appendChild(sliders);
  wrap.appendChild(box);

  /* ---- the photo check ---- */
  const list = el('div', 'pp-check');
  wrap.appendChild(list);
  function paintCheck() {
    list.innerHTML = '';
    list.appendChild(el('h3', null, 'Photo check'));
    const ul = el('ul', 'pp-rows');
    const row = (cls, mark, text) => { const li = el('li', cls); const i = el('span', 'pp-mark', mark); i.setAttribute('aria-hidden', 'true'); li.appendChild(i); li.appendChild(el('span', null, text)); ul.appendChild(li); };
    if (F.check) {
      F.check.forEach((r) => row(r.ok ? 'is-ok' : 'is-bad', r.ok ? '✓' : '!', r.text));
    } else row('is-todo', '?', 'Press “Check and frame my photo” to look for glasses, a smile, closed eyes, a turned head, shadows and blur.');
    BY_EYE.forEach((t) => row('is-eye', '👁', t));
    list.appendChild(ul);
    list.appendChild(el('p', 'pp-legend', F.check ? 'The check can be wrong both ways, and the issuer decides. Look at the 👁 lines yourself: this page cannot judge them.' : 'The 👁 lines are for you to check: this page cannot judge them.'));
  }
  paintCheck();
  api.stage.appendChild(wrap);
  const vctx = view.getContext('2d');
  const mmY = (mm) => mm / p.h * view.height, mmX = (mm) => mm / p.w * view.width;
  function paintView() {
    drawFrame(vctx, view.width, view.height);
    vctx.save();
    vctx.lineWidth = 1.5;
    /* the crown band: two dashed lines; the chin line in gold; the eye band */
    vctx.setLineDash([6, 4]); vctx.strokeStyle = 'rgba(255,255,255,.9)';
    [g.crownMin, g.crownMax].forEach((y) => { vctx.beginPath(); vctx.moveTo(0, mmY(y)); vctx.lineTo(view.width, mmY(y)); vctx.stroke(); });
    vctx.fillStyle = 'rgba(45,212,255,.18)';
    vctx.fillRect(0, mmY(g.eyes[0]), view.width, mmY(g.eyes[1]) - mmY(g.eyes[0]));
    vctx.setLineDash([]); vctx.strokeStyle = '#f7c948'; vctx.lineWidth = 2;
    vctx.beginPath(); vctx.moveTo(0, mmY(g.chin)); vctx.lineTo(view.width, mmY(g.chin)); vctx.stroke();
    vctx.strokeStyle = 'rgba(255,255,255,.5)'; vctx.lineWidth = 1; vctx.setLineDash([2, 4]);
    vctx.beginPath(); vctx.moveTo(view.width / 2, 0); vctx.lineTo(view.width / 2, view.height); vctx.stroke();
    /* the head oval at the middle of the allowed height */
    const hm = (g.hmin + g.hmax) / 2;
    vctx.setLineDash([]); vctx.strokeStyle = 'rgba(247,201,72,.75)';
    vctx.beginPath(); vctx.ellipse(view.width / 2, mmY(g.chin - hm / 2), mmX(hm * 0.37), mmY(hm / 2), 0, 0, Math.PI * 2); vctx.stroke();
    vctx.restore();
    legend.textContent = `Head (chin to crown) ${headAsked}${p.head ? '' : ' (70–80% of the height, the ICAO figure; this issuer gives none)'}${p.eyes ? `; eyes ${p.eyes[0]}–${p.eyes[1]} mm above the bottom (blue band)` : ''}. Background: ${p.bg || 'plain and light'}.`;
    if (p.note) note.textContent = p.note;
  }
  /* drag to pan, wheel or slider to zoom */
  let drag = null;
  view.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, cx: F.cx, cy: F.cy }; view.setPointerCapture(e.pointerId); e.preventDefault(); });
  view.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const k = view.getBoundingClientRect().width / view.width;
    const s = cover * F.zoom * vk * k;
    const dx = (e.clientX - drag.x) / s, dy = (e.clientY - drag.y) / s;
    const a = -F.tilt * Math.PI / 180;
    F.cx = drag.cx - (dx * Math.cos(a) - dy * Math.sin(a));
    F.cy = drag.cy - (dx * Math.sin(a) + dy * Math.cos(a));
    F.auto = false;
    paintView();
  });
  const endDrag = () => { if (drag) { drag = null; update(); } };
  view.addEventListener('pointerup', endDrag); view.addEventListener('pointercancel', endDrag);
  view.addEventListener('wheel', (e) => { e.preventDefault(); F.zoom = Math.max(0.5, Math.min(4, F.zoom * (e.deltaY < 0 ? 1.05 : 1 / 1.05))); zoomR.value = Math.round(F.zoom * 100); zoomR.dispatchEvent(new Event('input')); paintView(); update(); }, { passive: false });
  view.addEventListener('keydown', (e) => {
    const step = (e.shiftKey ? 20 : 4) / (cover * F.zoom);
    const m = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
    if (m) { F.cx += m[0]; F.cy += m[1]; }
    else if (e.key === '+' || e.key === '=') F.zoom = Math.min(4, F.zoom * 1.05);
    else if (e.key === '-') F.zoom = Math.max(0.5, F.zoom / 1.05);
    else return;
    e.preventDefault(); zoomR.value = Math.round(F.zoom * 100); zoomR.dispatchEvent(new Event('input')); F.auto = false; paintView(); update();
  });
  zoomR.addEventListener('input', () => { F.zoom = Number(zoomR.value) / 100; paintView(); });
  zoomR.addEventListener('change', () => update());
  tiltR.addEventListener('input', () => { F.tilt = Number(tiltR.value); paintView(); });
  tiltR.addEventListener('change', () => update());
  resetBtn.addEventListener('click', () => { if (F.turn || F.flip) { F.turn = 0; F.flip = false; F.check = null; recentre(); api.rerun(); return; } recentre(); zoomR.value = 100; tiltR.value = 0; [zoomR, tiltR].forEach((r) => r.dispatchEvent(new Event('input'))); paintView(); update(); });
  autoBtn.addEventListener('click', async () => {
    autoBtn.disabled = true;
    try {
      api.say('Checking the photo on this device…', 'note');
      if (!window.AIImg || !window.AIImg.loadSession) await api.loadScriptOnce('/engine/aiimg-core.js');
      if (!window.MVRPassportChecks) await api.loadScriptOnce('/engine/img-passport-checks.js');
      const C = window.MVRPassportChecks;
      const m = await C.measure(window.AIImg.loadSession, photo.img, { onProgress: (q) => { if (q.stage === 'download') api.say(`Downloading the face models: ${Math.round((q.fraction || 0) * 100)}% (from this site, once)`, 'note'); } });
      if (!m) { api.say('No face was found. Frame the photo by hand with the guide.', 'warn'); return; }
      F.check = C.verdicts(m);
      const quarter = m.turn;
      if (quarter) F.turn = (F.turn + (F.flip ? -quarter : quarter) + 4) % 4;
      const pw = quarter % 2 ? nh : nw, ph = quarter % 2 ? nw : nh, fit = Math.max(W / pw, H / ph);
      /* level the eyes, then work in the levelled picture's own axes */
      let ca, sa, P, headPx, mid;
      const lean = (deg) => {
        F.tilt = Math.max(-45, Math.min(45, deg));
        const t = F.tilt * Math.PI / 180; ca = Math.cos(t); sa = Math.sin(t);
        P = {}; for (const k in m.points) { const q = m.points[k]; P[k] = { x: q.x * ca - q.y * sa, y: q.x * sa + q.y * ca }; }
        headPx = Math.hypot(m.points.chin.x - m.points.top.x, m.points.chin.y - m.points.top.y) * CROWN; mid = (P.sideA.x + P.sideB.x + P.eyeA.x + P.eyeB.x) / 4;
      };
      const place = (mm) => {                     // a head this many mm high, with the chin on the line
        F.zoom = Math.max(0.5, Math.min(4, mm / p.h * H / headPx / fit));
        const s = fit * F.zoom, qy = P.chin.y - (mmToPx(g.chin) - H / 2) / s;
        F.cx = mid * ca + qy * sa; F.cy = -mid * sa + qy * ca;
        const e = 1.5 / s;
        return [[-W, -H], [W, -H], [-W, H], [W, H]].every(([x, y]) => { const u = F.cx + (x * ca + y * sa) / 2 / s, v = F.cy + (-x * sa + y * ca) / 2 / s; return u >= -e && v >= -e && u <= pw + e && v <= ph + e; });
      };
      /* the middle of the allowed height. If the photo would not fill the frame: a little larger, never near the limit,
         then less levelling (to 2°, which still looks straight), and after that a gap the page reports */
      const middle = (g.hmin + g.hmax) / 2, gentle = Math.sign(-m.roll) * Math.max(0, Math.abs(m.roll) - 2);
      let filled = false;
      for (const deg of [-m.roll, gentle]) {
        lean(deg);
        for (let k = 0; k <= 4 && !filled; k++) filled = place(middle + (g.hmax - middle) * k / 8);
        if (filled) break;
      }
      if (!filled) { lean(-m.roll); place(middle); }
      F.head = { crown: 0, chin: headPx };
      F.auto = true;
      if (quarter) { api.rerun(); return; }
      zoomR.value = Math.round(F.zoom * 100); tiltR.value = F.tilt;
      [zoomR, tiltR].forEach((r) => { r.nextSibling.textContent = r === zoomR ? Math.round(F.zoom * 100) + '%' : +F.tilt.toFixed(1) + '°'; });
      api.say('');
      paintCheck(); paintView(); update();
    } catch (e) {
      api.say('The photo check could not run' + (e && e.message ? ' (' + e.message + ')' : '') + '. Frame the photo by hand with the guide.', 'error');
    } finally { autoBtn.disabled = false; }
  });

  /* ---- the files ---- */
  let chain = Promise.resolve();
  const update = () => { chain = chain.then(make, make); return chain; };
  const resultHost = el('div', 'pp-results');
  api.stage.appendChild(resultHost);
  async function make() {
    const oo = api.readOpts();
    const single = el('canvas'); single.width = W; single.height = H;
    drawFrame(single.getContext('2d'), W, H);
    const meta = oo.details === 'off' ? null : madeHere(oo.format || 'image/jpeg');
    const metaBytes = meta ? meta.exif.length + 40 : 0;       // counted inside a portal's KB limit
    const jobs = [];
    const mode = p.px ? 'single' : oo.sheet || 'both';      // an upload has no print sheet
    if (mode !== 'sheet') jobs.push({ name: p.px ? `${W}x${H}px` : `${p.w}x${p.h}mm`, label: p.name, canvas: single, target: api.targetOf(oo) });
    const sheet = (Wmm, Hmm, label, suffix, margin) => {
      const SW = mmToPx(Wmm), SH = mmToPx(Hmm);
      const gap = Math.round(DPI * 0.04);
      const m = mmToPx(margin);
      const cols = Math.max(1, Math.floor((SW - 2 * m + gap) / (W + gap)));
      const rows = Math.max(1, Math.floor((SH - 2 * m + gap) / (H + gap)));
      const c = el('canvas'); c.width = SW; c.height = SH;
      const x = c.getContext('2d');
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, SW, SH);
      const offX = Math.round((SW - (cols * W + (cols - 1) * gap)) / 2), offY = Math.round((SH - (rows * H + (rows - 1) * gap)) / 2);
      for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
        const px = offX + k * (W + gap), py = offY + r * (H + gap);
        x.drawImage(single, px, py);
        x.strokeStyle = '#d0d0d0'; x.lineWidth = 1; x.strokeRect(px + 0.5, py + 0.5, W - 1, H - 1);
      }
      jobs.push({ name: suffix, label: `${label} — ${cols * rows} copies`, canvas: c, copies: cols * rows });
    };
    if (mode === 'both' || mode === 'sheet' || mode === 'all') sheet(152.4, 101.6, 'Print sheet on 6×4in', 'print-sheet-6x4', 0);
    if (mode === 'a4' || mode === 'all') sheet(210, 297, 'A4 sheet', 'print-sheet-a4', 5);

    api.revokePreviews();
    resultHost.innerHTML = ''; api.actions.innerHTML = '';
    const outs = [];
    let singleInfo = null;
    for (const j of jobs) {
      const res = await api.encodeOut(j.canvas, oo.format || 'image/jpeg', oo, src.file.name + ' (' + j.label + ')', { dpi: DPI, targetBytes: j.target ? Math.max(1000, j.target - metaBytes) : 0, defaultQuality: 95, meta });
      if (!res) continue;
      const name = `${api.baseName(src)}-${j.name}.${api.extOfType(res.type)}`;
      outs.push({ name, blob: res.blob });
      if (j.target !== undefined) singleInfo = res.info;
      const card = el('div', 'image-card');
      const prev = el('img', 'image-preview'); prev.src = api.previewUrl(res.blob); prev.alt = j.label;
      card.appendChild(prev);
      const cap = el('div', 'image-cap');
      cap.appendChild(el('span', null, j.label));
      cap.appendChild(el('span', 'file-size', `${j.canvas.width}×${j.canvas.height} · ${api.fmtBytes(res.blob.size)}` + (j.target && res.info.quality !== undefined ? ` · quality ${res.info.quality}` : '')));
      card.appendChild(cap);
      const dl = el('button', 'btn-ghost', 'Save'); dl.type = 'button';
      dl.addEventListener('click', () => api.downloadBlob(res.blob, name));
      card.appendChild(dl);
      resultHost.appendChild(card);
    }
    api.setOutputs(outs);
    api.addBatchActions();

    /* ---- the checks the page can make ---- */
    const hints = [];
    const zoomPx = cover * F.zoom;                 // output px per source px
    if (zoomPx > 1.05) hints.push(`The photo is enlarged ${zoomPx.toFixed(2)}× to fill the frame, so it may print soft. Use a sharper or closer photo.`);
    if (!covered() && oo.bgmode !== 'replace') hints.push('The photo does not reach every edge of the frame, so the gap is filled with white. Zoom in, move it, or use a photo with more wall around you.');
    if (oo.bgmode === 'replace' || adjusted(F.adj)) hints.push(p.noEdit ? `${p.name}: the issuer refuses photos altered by software, and that includes a changed background, light or colour.` : 'You changed the background, light or colour. Many passport offices refuse altered photos, so check that yours allows it.');
    if (F.auto && F.head) {
      const headMm = pxToMm((F.head.chin - F.head.crown) * zoomPx);
      const ok = headMm >= g.hmin - 0.5 && headMm <= g.hmax + 0.5;
      hints.push(`Head height about ${p.px ? Math.round(headMm / p.h * 100) + '% of the photo' : headMm.toFixed(1) + ' mm'}, estimated from the face the detector found; ${p.name} asks for ${headAsked}${ok ? '.' : ' — adjust the zoom.'}`);
    }
    /* the background: the top corners of the photo, where the head is not */
    const x = single.getContext('2d', { willReadFrequently: true });
    const band = x.getImageData(0, 0, W, Math.max(1, Math.round(H * 0.12))).data;
    let sum = 0, sum2 = 0, n = 0;
    for (let yy = 0; yy < band.length / 4 / W; yy++) for (const xx of [[0, 0.18], [0.82, 1]]) {
      for (let i = Math.round(xx[0] * W); i < Math.round(xx[1] * W); i++) {
        const j = (yy * W + i) * 4; const l = 0.2126 * band[j] + 0.7152 * band[j + 1] + 0.0722 * band[j + 2];
        sum += l; sum2 += l * l; n++;
      }
    }
    const mean = sum / n, sd = Math.sqrt(Math.max(0, sum2 / n - mean * mean));
    if (sd > 18) hints.push(`The background is uneven (its brightness varies by ${sd.toFixed(0)} levels at the top corners). ${p.name} asks for ${p.bg || 'a plain background'}; ${p.noEdit ? 'retake it in front of a plain wall' : '“Replace with the colour below” cuts the person out'}.`);
    else if (mean < 150) hints.push(`The background is dark (brightness ${mean.toFixed(0)} of 255 at the top corners). ${p.name} asks for ${p.bg || 'a light, plain background'}.`);
    api.renderStats([
      ...(p.px ? [['Upload size', `${W}×${H} px`]] : [['Print size', `${W}×${H} px at ${DPI} DPI = ${pxToMm(W).toFixed(2)} × ${pxToMm(H).toFixed(2)} mm`],
      ['Rounding', `${p.w}×${p.h} mm is ${(p.w / 25.4 * DPI).toFixed(2)} × ${(p.h / 25.4 * DPI).toFixed(2)} px; pixels are whole, so each side is rounded to the nearest one`]]),
      ['Resolution in the file', `${DPI} DPI`],
      ['Background', o.bgmode === 'replace' ? 'replaced with ' + String(o.bg || '#ffffff').toUpperCase() + ' — cut out on this device' : 'as photographed'],
      ['Light and colour', adjusted(F.adj) ? 'changed with the sliders' : 'as photographed'],
      ['File details', meta ? 'Generated on 1234Tools.com, MVR IT Services Ltd (MANTHANI)' : 'left empty'],
      ['Head height asked for', headAsked + (p.head ? '' : ' (ICAO 70–80%)')],
      ['Files produced', String(outs.length)],
      ...(singleInfo && singleInfo.quality !== undefined && api.targetOf(oo) ? [['Single photo', `quality ${singleInfo.quality}${singleInfo.missed ? ', still over the limit' : ''}`]] : []),
      ['Source of these sizes', p.source ? p.source.replace(/^https?:\/\//, '') : 'see the page']
    ]);
    if (hints.length) api.say(hints.join(' '), 'warn'); else api.say('');
  }
  paintView();
  await update();
},
"tips": ["Press “Check and frame my photo”. The page turns a sideways photo upright, levels the eyes, puts the head inside the guide and looks for glasses, a smile, closed eyes, a turned head, uneven light and blur. Or drag it yourself until the chin sits on the gold line and the top of the head falls between the dashed lines.","Turn the photo with ⟲ 90° and ⟳ 90°, straighten it up to 45° with Tilt, and use Mirror if your selfie camera saved a mirror image: a passport photo must show you the right way round.","Take the photo in even daylight, facing a window, half a metre or more in front of a plain light wall, with the lens at eye height. Ask someone else to take it, or use a timer: an arm’s-length selfie distorts the face.","Brightness, contrast, warmth, colour and sharpness are under “Light and colour”. The UK, the US and India refuse passport photos altered by software, so leave them alone for those and retake the photo instead.","Check the issuing authority’s own specification before printing: each document in the list, except the generic stamp size, names the page its size came from, and requirements change.","Every file is 300 DPI and says so inside it (the JPEG’s JFIF header, the PNG’s pHYs chunk), so it prints at its size when printed at 100%. Pixels are whole, so sizes are rounded to the nearest pixel: 51 mm is 602.36 px at 300 DPI and comes out as 602 px, 50.97 mm.","The print sheets lay out as many copies as fit on a 6×4 inch photo print or an A4 page at 300 DPI, with thin grey cutting lines.","“Single photo under” finds the highest JPEG quality that fits a portal’s KB limit (a KB there is 1,000 bytes).","“Replace with the colour below” cuts the person out with MODNet, the portrait model the AI Background Remover uses, on your device: a 25 MB model and the runtime are fetched from this site the first time, then kept by your browser. Check the hair edge before you print; a plain, evenly lit wall still gives the cleanest result.","The guide uses each issuer’s own head-size figure where it publishes one, and the ICAO 70–80% where it does not.","Each file says in its own details that it was generated on 1234Tools.com by MVR IT Services Ltd. Nothing is printed on the picture, the photograph stays yours, and “File details” leaves the note out."],
"faq": [{"q":"Will this photo definitely be accepted?","a":"No tool can promise that. The page measures the size, the head height against the guide, the background and the sharpness, and looks for glasses, a smile, closed eyes, a turned head and uneven light. It can be wrong both ways, and it cannot judge hats, hair across the eyes or shadows on the wall. A person or an automated checker decides when you apply."},{"q":"Is my photo uploaded to find my face?","a":"No. The face models (5 MB) run in your browser and are fetched from this site only when you press the button; the photo never leaves your device."},{"q":"Can I wear glasses or smile in a passport photo?","a":"Plan on neither. The UK says not to wear glasses unless you have to, and asks for a plain expression with your mouth closed. India asks for glasses to be taken off, and the US does not accept them without a medical reason. Babies and young children are judged less strictly."},{"q":"Can I edit a passport photo or change its background?","a":"Turning and cropping are fine, but the UK, the US and India refuse photos altered by software, and a replaced background counts. Use the background and light controls for ID cards and forms that allow them, and check your issuer’s rules first."}]
};
})();
