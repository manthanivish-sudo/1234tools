/**
 * The export side of the Architecture Tools (engine/arch-core.js,
 * arch-templates.js, arch-export.js) in a real browser: every template
 * normalises and paints, GIF and MP4 decode with the right length, the SVGs
 * parse, the PowerPoint and ZIP open, draw.io and share links come back as
 * they went, the presenter steps and closes.
 *
 *   node build/tests/arch/export.js [--base <origin + path of a page that loads the engine>] [--out dir]
 */
'use strict';
const fs = require('fs'), path = require('path');
const pptr = require('puppeteer-core');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = arg('--base', 'http://127.0.0.1:8801/arch-dev/'), OUT = arg('--out', '');
let pass = 0, fail = 0;
const ok = (c, name, extra) => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? ': ' + JSON.stringify(extra) : '')); } };

(async () => {
  const b = await pptr.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--disable-gpu'] });
  const page = await b.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewport({ width: 1280, height: 800 });
  await page.goto(BASE + (/arch-dev/.test(BASE) ? 'core/' : 'diagram-studio/'), { waitUntil: 'load' });
  const save = async (name, bytes) => { if (OUT) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, name), Buffer.from(bytes)); } };
  const r = await page.evaluate(async () => {
    const K = window.ArchKit, out = {}, bytes = async (x) => Array.from(new Uint8Array(await x.arrayBuffer())); await K.ready();
    out.templates = K.TEMPLATES.map((t) => { const raw = t.doc(), d = K.normalise(raw), sc = K.diagramScene(d); let over = 0; const N = d.nodes.filter((n) => n.type === 'node'); N.forEach((a, i) => N.slice(i + 1).forEach((c) => { if (a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h) over++; })); return { id: t.id, nodes: d.nodes.length === raw.nodes.length, edges: d.edges.length === raw.edges.length, items: raw.steps.every((s, i) => s.items.length === d.steps[i].items.length), tall: N.filter((n) => K.nodeText(n).need > n.h + 1).map((n) => n.text), over, dur: sc.dur }; });
    /* routes: ends on the box, no slanted legs, none through another box */
    out.routes = []; for (const t of K.TEMPLATES) { const d = K.normalise(t.doc()), g = K.route(d); for (const e of d.edges) { if (e.route) continue; const c = g.get(e.id).corners; for (let i = 1; i < c.length; i++) if (Math.abs(c[i][0] - c[i - 1][0]) > 0.6 && Math.abs(c[i][1] - c[i - 1][1]) > 0.6) out.routes.push(t.id + ' slant ' + e.from + '>' + e.to); for (const n of d.nodes) if (n.type === 'node' && n.id !== e.from && n.id !== e.to) for (let i = 1; i < c.length; i++) if (Math.max(c[i][0], c[i - 1][0]) > n.x + 1 && Math.min(c[i][0], c[i - 1][0]) < n.x + n.w - 1 && Math.max(c[i][1], c[i - 1][1]) > n.y + 1 && Math.min(c[i][1], c[i - 1][1]) < n.y + n.h - 1) out.routes.push(t.id + ' ' + e.from + '>' + e.to + ' through ' + n.id); } }
    const doc = (id) => K.normalise(K.TEMPLATES.find((t) => t.id === id).doc());
    const web = doc('cloud-web'), sc = K.diagramScene(web), walk = doc('approval'), wsc = K.diagramScene(walk);
    let t0 = performance.now(); const gs = K.frameSize(sc, 'auto', 1000), gif = await K.makeGif(sc, { size: gs, fps: 15 }); out.gifMs = Math.round(performance.now() - t0); out.gif = await bytes(gif.blob); out.gs = gs; out.gdur = sc.dur;
    if (window.ImageDecoder) { const dec = new ImageDecoder({ data: await gif.blob.arrayBuffer(), type: 'image/gif' }); await dec.tracks.ready; await dec.completed; let us = 0; const n = dec.tracks.selectedTrack.frameCount; for (let i = 0; i < n; i++) us += (await dec.decode({ frameIndex: i })).image.duration; out.gifLen = us / 1e6; out.gifFrames = n; out.gifLoop = dec.tracks.selectedTrack.repetitionCount === Infinity;
      /* the last frame, built from patches, must look like the drawing itself */
      const im = (await dec.decode({ frameIndex: n - 1 })).image, c = document.createElement('canvas'); c.width = gs.W; c.height = gs.H; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const a = x.getImageData(0, 0, gs.W, gs.H).data; const tN = Math.round(sc.dur * 15); x.setTransform(gs.W / gs.LW, 0, 0, gs.H / gs.LH, 0, 0); K.drawFrame(K.canvasPainter(x), sc, sc.dur * (tN - 1) / tN, gs.LW, gs.LH); const q = x.getImageData(0, 0, gs.W, gs.H).data; let bad = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - q[i]) + Math.abs(a[i + 1] - q[i + 1]) + Math.abs(a[i + 2] - q[i + 2]) > 60) bad++; out.gifBad = bad / (a.length / 4); }
    const st = K.svgPainter({ anim: { dur: wsc.dur } }), f = K.frameSize(wsc, 'auto'); K.drawFrame(st, wsc, 0, f.LW, f.LH); out.asvg = st.done(f.LW, f.LH, f.W, f.H, 'A & B'); const px = new DOMParser().parseFromString(out.asvg, 'image/svg+xml'); out.svgOk = !px.querySelector('parsererror'); out.svgAnims = px.querySelectorAll('animate,animateMotion').length;
    const im = new Image(); im.src = URL.createObjectURL(new Blob([out.asvg], { type: 'image/svg+xml' })); out.svgLoads = await im.decode().then(() => im.naturalWidth > 0, () => false);
    t0 = performance.now(); const pp = await K.makePptx(wsc, { onProgress() {} }); out.pptxMs = Math.round(performance.now() - t0); out.pptx = await bytes(pp.blob); out.slides = pp.slides; out.steps = wsc.steps.length;
    const back = K.normalise(await K.fromDrawio(K.toDrawio(web))); out.dio = { n: back.nodes.length === web.nodes.length, e: back.edges.length === web.edges.length, texts: back.nodes.every((n) => web.nodes.some((m) => m.text === n.text)), pos: back.nodes.every((n) => web.nodes.some((m) => m.text === n.text && Math.abs(m.x - n.x) < 1 && Math.abs(m.y - n.y) < 1)), sub: back.nodes.some((n) => n.sub === 'PostgreSQL'), parents: back.nodes.filter((n) => n.parent).length, bad: await K.fromDrawio('<nope').then(() => 'read', (e) => e.message) }; out.drawio = K.toDrawio(web);
    out.mermaid = K.toMermaid(web);
    const link = await K.shareLink('d', web); out.linkLen = link.length; history.replaceState(null, '', new URL(link).hash); const got = await K.readLink('d'); out.link = JSON.stringify(got) === JSON.stringify(web); out.hash = location.hash;
    return out;
  });
  ok(r.templates.length >= 14, 'templates', r.templates.length);
  for (const t of r.templates) ok(t.nodes && t.edges && t.items && !t.tall.length && !t.over, 'template ' + t.id, t);
  ok(!r.routes.length, 'routes', r.routes);
  ok(Math.abs(r.gifLen - r.gdur) < 0.05, 'GIF length', [r.gifLen, r.gdur]); ok(r.gifLoop, 'GIF loops', r.gifLoop); ok(r.gif.length < 3e6, 'GIF size', r.gif.length); ok(r.gifBad < 0.002, 'GIF frame true to the drawing', r.gifBad);
  ok(r.svgOk && r.svgLoads, 'animated SVG parses and loads'); ok(r.svgAnims > 20, 'SVG animations', r.svgAnims);
  ok(r.slides === r.steps + 1, 'slides', r.slides); ok(r.dio.n && r.dio.e && r.dio.texts && r.dio.pos && r.dio.sub && r.dio.parents >= 5 && r.dio.bad !== 'read', 'draw.io round trip', r.dio);
  ok(/^flowchart LR/.test(r.mermaid) && /subgraph/.test(r.mermaid), 'Mermaid text'); ok(r.link && r.hash === '' && r.linkLen < 6000, 'share link', [r.link, r.hash, r.linkLen]);
  await save('t.gif', r.gif); await save('t.pptx', r.pptx); if (OUT) { fs.writeFileSync(path.join(OUT, 't.svg'), r.asvg); fs.writeFileSync(path.join(OUT, 't.drawio'), r.drawio); fs.writeFileSync(path.join(OUT, 't.mmd'), r.mermaid); }
  console.log('  GIF ' + r.gs.W + '×' + r.gs.H + ' ' + r.gifFrames + ' frames ' + Math.round(r.gif.length / 1024) + ' KB in ' + r.gifMs + ' ms; PPTX ' + Math.round(r.pptx.length / 1024) + ' KB in ' + r.pptxMs + ' ms; link ' + r.linkLen);

  /* the panel itself, every format */
  const kinds = await page.evaluate(async () => { const K = window.ArchKit, d = K.normalise(K.TEMPLATES[0].doc()); d.anim.mode = 'build'; document.querySelector('.tool-io').textContent = ''; const p = window.__p = K.exportPanel({ getScene: () => K.diagramScene(d), getDoc: () => d, getName: () => 'Test name', kind: 'diagram' }); document.querySelector('.tool-io').append(p); return Array.from(p.querySelectorAll('input[type=radio]')).map((x) => x.value); });
  ok(kinds.length === 10, 'formats offered', kinds);
  for (const k of kinds) {
    const x = await page.evaluate(async (k) => { const K = window.ArchKit, p = window.__p; K.lastExport = null; p.querySelector('input[value=' + k + ']').click(); const set = (id, v) => { const s = p.querySelector('[id$="-' + id + '"]'); if (s) { s.value = v; s.dispatchEvent(new Event('change')); } }; if (k === 'gif') { set('gifW', '640'); set('gifFps', '10'); } if (k === 'mp4') set('mp4', '1280'); await p.run(); const e = K.lastExport, v = p.querySelector('video'); if (v) await new Promise((r) => { if (v.readyState) r(); else { v.onloadedmetadata = r; v.onerror = r; setTimeout(r, 4000); } }); return { e: e && { name: e.name, bytes: e.bytes, ms: e.ms, note: e.note }, st: p.querySelector('.ax-status').textContent, a: !!p.querySelector('a[download]'), dur: v ? v.duration : null, w: v ? v.videoWidth : null }; }, k);
    ok(x.e && x.e.bytes > 200 && x.a, 'panel ' + k, x); if (k === 'mp4') ok(x.dur > 10 && x.w === 1280, 'MP4 plays', x); if (x.e) console.log('  ' + k.padEnd(8) + x.e.name + ' ' + Math.round(x.e.bytes / 1024) + ' KB ' + x.e.ms + ' ms ' + (x.e.note || ''));
  }
  /* player and presenter */
  const pl = await page.evaluate(async () => { const K = window.ArchKit, d = K.normalise(K.TEMPLATES[1].doc()), io = document.querySelector('.tool-io'); io.textContent = ''; const p = K.player({ getScene: () => K.diagramScene(d) }); io.append(p.el); await new Promise((r) => setTimeout(r, 900)); const a = p.time; p.el.querySelector('[aria-label="Next step"]').click(); await new Promise((r) => setTimeout(r, 100)); const n = d.nodes[2], r = p.canvas.getBoundingClientRect(), mid = p.locate(r.left + r.width / 2, r.top + r.height / 2); const out = { a, playing: p.playing, t: p.time, mid: isFinite(mid.x) }; window.__s = K.diagramScene(d); return out; });
  ok(pl.a > 0.3 && !pl.playing && pl.mid, 'player', pl);
  await page.evaluate(() => { window.ArchKit.present(window.__s, { onClose() { window.__closed = true; } }); }); await new Promise((r) => setTimeout(r, 600));
  for (let i = 0; i < 2; i++) { await page.keyboard.press('ArrowRight'); await new Promise((r) => setTimeout(r, 250)); }
  ok(/^Step 2 of 4/.test(await page.$eval('.ax-say', (e) => e.textContent)), 'presenter steps', await page.$eval('.ax-say', (e) => e.textContent));
  if (OUT) await page.screenshot({ path: path.join(OUT, 'present.png') });
  await page.keyboard.press('Escape'); await new Promise((r) => setTimeout(r, 300)); ok(await page.evaluate(() => window.__closed && !document.querySelector('.ax-present')), 'presenter closes');
  ok(!errors.length, 'no page errors', errors);
  console.log('arch export: ' + pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
