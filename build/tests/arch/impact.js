/* The key to impacts, in all three tools: statuses on boxes and lines, one key for every diagram.
   node build/tests/arch/impact.js --base http://127.0.0.1:8801/arch-dev/   (or a site root holding /architecture/) */
'use strict';
const path = require('path');
const puppeteer = require(path.join(__dirname, '..', '..', '..', 'node_modules', 'puppeteer-core'));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = arg('--base', 'http://127.0.0.1:8801/arch-dev/').replace(/\/?$/, '/'), SHOTS = arg('--shots', '');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
let passed = 0, failed = 0;
const ok = (name, v, more) => { if (v) passed++; else { failed++; console.log('FAIL ' + name + (more !== undefined ? '  ' + JSON.stringify(more) : '')); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' }), errors = [];
  const ctx = await browser.createBrowserContext();
  async function open(tool, vp) {
    const p = await ctx.newPage(); await p.setViewport(Object.assign({ width: 1440, height: 950 }, vp)); p.on('pageerror', (e) => errors.push(tool + ': ' + e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(tool + ': ' + m.text()));
    await p.goto(BASE + tool + '/', { waitUntil: 'load' }); await p.waitForFunction((t) => window.ArchKit && (t === 'diagram-studio' ? ArchKit.studio && ArchKit.studio.state.ready : document.querySelector('.at-tool') && document.querySelector('.tool, .architecture-tool')), { timeout: 20000 }, tool); await wait(400);
    await p.evaluate(() => { for (const b of document.querySelectorAll('button')) if (/No thanks/.test(b.textContent)) b.click(); }); return p;
  }
  const press = (p, text, scope) => p.evaluate((t, s) => { const b = Array.from(document.querySelectorAll((s || 'body') + ' button')).find((x) => x.textContent.trim() === t && x.offsetParent); if (!b) throw new Error('no button ' + t); b.click(); }, text, scope);
  const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.png') }); };

  /* ---- the rules ---- */
  let p = await open('diagram-studio');
  const R = await p.evaluate(async () => {
    const K = ArchKit, out = {}, th = K.theme('boardroom'), dark = K.theme('midnight'), std = K.impactKey();
    out.std = std.items.map((i) => i.name); out.words = ['modifying', 'Modified', 'no-change', 'config-change', 'new', 'nonsense'].map((w) => (K.statusNamed(std, w) || {}).id);
    out.bad = K.impactKey({ items: [{ id: 'x', name: ' A  b ', fill: 'red', line: '#ABCDEF' }, { id: 'x', name: 'twice' }, null, { id: 'y' }], title: 5 });
    const raw = { nodes: [{ id: 'a', text: 'A', impact: 'modifying' }, { id: 'b', x: 300, text: 'B', impact: 'wrong' }, { id: 't', type: 'text', text: 'T', impact: 'modifying' }], edges: [{ id: 'e', from: 'a', to: 'b', impact: 'introducing' }] }, d = K.normalise(raw);
    out.kept = [d.nodes[0].impact, d.nodes[1].impact, d.nodes[2].impact, d.edges[0].impact, !!d.key]; out.none = K.normalise({ nodes: [{ id: 'a', text: 'A' }] }).key === undefined;
    const w = K.wear(d.nodes[0], d.key, th); out.box = [w.color, w.fill, w.tag]; out.line = K.wear(d.edges[0], d.key, th).color;
    out.seen = [th, dark].map((t) => std.items.every((i) => K.contrast(K.seen(i.line, t), t.bg) >= 1.6)); out.ink = std.items.every((i) => K.contrast(K.inkOn(i.fill), i.fill) >= 4.5);
    const svg = (sc, still) => { const f = K.frameSize(sc, 'auto'), q = K.svgPainter({ W: f.LW, H: f.LH }); return q; }; void svg;
    const sc = K.diagramScene(d); out.key = sc.key && [sc.key.boxes, sc.key.lines, sc.key.items.length]; const f = K.frameSize(sc, 'auto');
    const bare = K.normalise(raw); bare.key.legend = false; const f2 = K.frameSize(K.diagramScene(bare), 'auto'); out.room = f.LH - f2.LH; out.off = K.diagramScene(bare).key;
    const some = K.normalise(raw); some.key.used = true; out.used = K.diagramScene(some).key.items.map((i) => i.id);
    out.tagOff = (() => { const q = K.normalise(raw); q.key.tags = false; return K.dressed(q, th).nodes[0].tag; })();
    /* the pixels of an export: the box in its colour, and every colour of the key */
    const c = document.createElement('canvas'); c.width = Math.round(f.LW); c.height = Math.round(f.LH); const x = c.getContext('2d'); K.drawFrame(K.canvasPainter(x), sc, 0, f.LW, f.LH, {}); const px = x.getImageData(0, 0, c.width, c.height).data, n = {}; for (let i = 0; i < px.length; i += 4) { const h = '#' + [px[i], px[i + 1], px[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join(''); n[h] = (n[h] || 0) + 1; } out.px = std.items.map((i) => n[i.fill] || 0);
    const xml = K.toDrawio(d), back = K.normalise(await K.fromDrawio(xml)), mer = K.toMermaid(d), again = K.parseFlow(mer, { key: std }); out.dio = [/fillColor=#ffd966/.test(xml), /strokeColor=#d9483b/.test(xml), /«modifying»/.test(xml), back.nodes.length]; out.mer = [/classDef impact-modifying fill:#ffd966/.test(mer), /linkStyle 0 stroke:#d9483b/.test(mer), again.doc.nodes[0].impact, again.notes.length];
    const tp = K.normalise(K.TEMPLATES.find((t) => t.id === 'release-impact').doc()); out.tpl = [tp.nodes.every((q) => q.impact), tp.edges.every((q) => q.impact), tp.steps.length]; out.steps = K.impactSteps(tp).map((s) => s.title);
    const small = tp.nodes.map((q) => [q.text, q.h, K.nodeText(q).need]).filter((q) => q[2] > q[1]); out.small = small; return out;
  });
  ok('the standard key', R.std.join() === 'removing,modifying,introducing,config change,no change', R.std); ok('statuses by the words people write', R.words.join() === 'modifying,modifying,same,config,introducing,', R.words);
  ok('a damaged key is cleaned', R.bad.items.length === 1 && R.bad.items[0].name === 'A b' && R.bad.items[0].fill === '#ffffff' && R.bad.items[0].line === '#abcdef' && R.bad.title === 'Key to impacts', R.bad);
  ok('normalise keeps known statuses only', R.kept.join() === 'modifying,,,introducing,true', R.kept); ok('a diagram without them has no key', R.none);
  ok('a box wears its colour and tag', R.box.join() === '#ffd966,solid,«modifying»', R.box); ok('a line wears its own', R.line === '#d9483b', R.line); ok('lines are seen on light and dark', R.seen.every(Boolean)); ok('words are readable on every colour', R.ink);
  ok('the legend knows its rows', R.key && R.key.join() === 'true,true,5', R.key); ok('and makes room for itself', R.room > 60 && R.off === null, R.room); ok('only the ones in use, if asked', R.used.join() === 'modifying,introducing', R.used); ok('the tag can be left out', R.tagOff === '');
  ok('an export holds every colour', R.px.every((v) => v > 150), R.px); ok('draw.io gets the colours', R.dio.slice(0, 3).every(Boolean) && R.dio[3] === 3, R.dio); ok('Mermaid there and back', R.mer[0] && R.mer[1] && R.mer[2] === 'modifying' && !R.mer[3], R.mer);
  ok('the template is complete', R.tpl[0] && R.tpl[1] && R.tpl[2] === 4, R.tpl); ok('its words fit their boxes', !R.small.length, R.small); ok('a step for each status', R.steps.length === 5 && /^Removing: 1 box, 1 line$/.test(R.steps[0]), R.steps);

  /* ---- out and in again ---- */
  const X = await p.evaluate(async () => {
    const K = ArchKit, d = K.normalise(K.TEMPLATES.find((t) => t.id === 'release-impact').doc()), out = {}; d.key = K.impactKey({ title: 'Clé', items: d.key.items.map((i) => Object.assign({}, i, i.id === 'modifying' ? { name: 'modifié', fill: '#ffcc11' } : {})) });
    const b = K.normalise(await K.fromDrawio(K.toDrawio(d))), im = (q) => q.nodes.map((n) => n.text + ':' + n.impact).sort().join('|'), ie = (q) => q.edges.map((e) => e.text + ':' + e.impact).sort().join('|');
    out.dio = [im(b) === im(d), ie(b) === ie(d), JSON.stringify(b.key.items) === JSON.stringify(d.key.items), b.nodes.length === d.nodes.length]; out.sub = b.nodes.find((n) => n.text === 'Payments API').sub;
    const c = document.createElement('canvas'); c.width = c.height = 40; const png = await new Promise((r) => c.toBlob(r)), svg = new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><rect width="9" height="9"/></svg>'], { type: 'image/svg+xml' });
    out.in = []; for (const f of [png, svg]) { const q = await K.putInside(f, d), r = await K.takeInside(q), i = new Image(); i.src = URL.createObjectURL(q); await i.decode(); out.in.push(JSON.stringify(r) === JSON.stringify(d), i.naturalWidth > 0, (await K.takeInside(f)) === null, q.type === f.type); } return out;
  });
  ok('draw.io and back keeps statuses, names and colours', X.dio.every(Boolean) && X.sub === 'REST, OAuth 2.1', X); ok('a PNG and an SVG carry the diagram, and still open as pictures', X.in.every(Boolean), X.in);

  /* ---- the studio ---- */
  const doc = () => p.evaluate(() => JSON.parse(JSON.stringify(ArchKit.studio.state.doc)));
  await p.evaluate(() => { ArchKit.studio.ui.full.click(); ArchKit.studio.load({ title: 'T', nodes: [{ id: 'a', text: 'Alpha' }, { id: 'b', x: 300, text: 'Beta' }], edges: [{ id: 'e', from: 'a', to: 'b', text: 'calls' }] }); }); await wait(300);
  await p.keyboard.down('Control'); await p.evaluate(() => ArchKit.studio.ui.canvas.focus()); await p.keyboard.press('a'); await p.keyboard.up('Control'); await wait(100); await press(p, 'modifying', '.ad-insp'); let d = await doc();
  ok('a status for the whole selection', d.nodes.every((n) => n.impact === 'modifying') && d.edges[0].impact === 'modifying' && d.key.items.length === 5, d.nodes); await press(p, 'None', '.ad-insp'); ok('None takes it away', (await doc()).nodes.every((n) => !n.impact)); await press(p, 'introducing', '.ad-insp');
  await press(p, 'Edit the statuses and colours', '.ad-insp'); await p.evaluate(() => { const c = document.querySelectorAll('.ak-row')[3].querySelector('.ak-c'); c.value = '#00cc88'; c.dispatchEvent(new Event('input')); }); await shot(p, 'key-form'); await press(p, 'Add a status', '.ak'); await p.keyboard.type('retired'); await wait(80);
  d = await doc(); ok('a colour changed in the form', d.key.items[2].fill === '#00cc88'); ok('a status of your own', d.key.items[5].name === 'retired', d.key.items); ok('kept in the browser', await p.evaluate(() => ArchKit.loadKey().items[2].fill === '#00cc88' && ArchKit.loadKey().items.length === 6));
  await p.evaluate(() => document.querySelectorAll('.ak-x')[2].click()); d = await doc(); ok('a deleted status leaves the boxes', d.key.items.length === 5 && d.nodes.every((n) => !n.impact)); await press(p, 'Standard colours', '.ak'); ok('back to the standard', (await doc()).key.items[2].fill === '#f28b82');
  await p.evaluate(() => { const c = document.querySelectorAll('.ak-row')[2].querySelector('.ak-c'); c.value = '#ffee00'; c.dispatchEvent(new Event('input')); }); await p.keyboard.press('Escape'); await wait(80); await press(p, 'New', '.ad'); await wait(80);
  await p.evaluate(() => ArchKit.studio.load({ nodes: [{ id: 'z', text: 'Zed' }] })); await wait(80); await p.evaluate(() => ArchKit.studio.ui.canvas.focus()); await p.keyboard.down('Control'); await p.keyboard.press('a'); await p.keyboard.up('Control'); await wait(80); await press(p, 'modifying', '.ad-insp'); ok('the next diagram uses the same key', (await doc()).key.items[1].fill === '#ffee00', (await doc()).key);
  await p.evaluate(() => { ArchKit.saveKey({}); ArchKit.studio.load(ArchKit.TEMPLATES.find((t) => t.id === 'release-impact').doc()); }); await wait(400); await shot(p, 'studio-impact'); const see = await p.evaluate(() => { const s = ArchKit.studio.state, r = ArchKit.studio.ui.canvas.getBoundingClientRect(), b = ArchKit.legend(s.scene, 1300), q = ArchKit.studio.toScreen(0, s.scene.bounds.y + s.scene.bounds.h + 28 + b.h); return q[1] <= r.height; }); ok('the key is in view with the drawing', see);
  await p.evaluate(async () => { const K = ArchKit, c = document.createElement('canvas'); c.width = c.height = 30; const b = await K.putInside(await new Promise((r) => c.toBlob(r)), { title: 'From a picture', nodes: [{ id: 'q', text: 'Kept' }] }), t = new DataTransfer(); t.items.add(new File([b], 'kept.png', { type: 'image/png' })); document.querySelector('.ad-stage').dispatchEvent(new DragEvent('drop', { dataTransfer: t, bubbles: true, cancelable: true })); }); await wait(300); d = await doc(); ok('a picture dropped on the canvas opens as a diagram', d.title === 'From a picture' && d.nodes.length === 1, d.title);
  await press(p, 'Undo', '.ad').catch(() => p.evaluate(() => ArchKit.studio.ui.undo.click())); await wait(100); ok('and the last drawing is one Undo away', (await doc()).nodes.length > 5);
  await p.evaluate(() => { ArchKit.studio.state.sel.clear(); }); await p.keyboard.press('Escape'); await wait(80); await p.evaluate(() => { const b = Array.from(document.querySelectorAll('.ad-insp button')).find((x) => x.textContent.trim() === 'Tell it status by status'); b.click(); }); d = await doc(); ok('a story told by status', d.steps.length === 5 && d.anim.mode === 'walk', d.steps.map((s) => s.title));
  await p.evaluate(() => ArchKit.saveKey({ items: [{ id: 'modifying', name: 'touched', fill: '#abcdef', line: '#123456' }] })); await p.close();

  /* ---- the text tools use the same key ---- */
  p = await open('text-to-diagram'); const T = (t) => p.evaluate((x) => { const ta = document.querySelector('.at-text'); ta.value = x; ta.dispatchEvent(new Event('input')); }, t).then(() => wait(450)); const api = (fn) => p.evaluate(fn);
  ok('the key made in the studio is known here', await api(() => ArchKit.loadKey().items[0].name === 'touched')); await api(() => ArchKit.saveKey({}));
  await T('Shop -> Bank: IF01 #introducing\nBank #modifying\nShop #no-change\n[Core] #removing\n  Ledger #config-change\nOrder #12 -> Shop'); const f = await api(() => { const t = document.querySelector('.architecture-tool, .tool').atTool, r = t ? t.read : null; return r && { n: r.doc.nodes.map((q) => [q.text, q.impact]), e: r.doc.edges.map((q) => [q.text, q.impact]), key: !!t.scene.key, notes: r.notes }; });
  ok('statuses typed after #', f && JSON.stringify(f.n) === JSON.stringify([['Shop', 'same'], ['Bank', 'modifying'], ['Core', 'removing'], ['Ledger', 'config'], ['Order #12', undefined === null ? '' : null]]) && f.e[0].join() === 'IF01,introducing' && !f.e[1][1], f); ok('the picture has its key', f && f.key); await shot(p, 'text-impact');
  const m = await api(() => { const r = ArchKit.parseFlow('flowchart LR\n A[Shop]:::modifying --> B[Bank] #introducing\n class B removing\n classDef hot fill:#f00\n C:::hot', { key: ArchKit.impactKey() }); return [r.doc.nodes.map((n) => n.impact || ''), r.doc.edges[0].impact, r.notes.length]; }); ok('Mermaid classes that are statuses', m[0].join() === 'modifying,removing,' && m[1] === 'introducing' && !m[2], m);
  await press(p, 'Status colours', '.at-tool'); ok('the same form', await api(() => document.querySelectorAll('.at-dialog .ak-row').length === 6)); await p.keyboard.press('Escape'); await p.close();

  p = await open('sequence-diagram'); await p.evaluate(() => { const ta = document.querySelector('.at-text'); ta.value = 'participant Shop #modifying\nparticipant Pay #teal\nShop->Pay: charge #introducing\nPay-->Shop: ok'; ta.dispatchEvent(new Event('input')); }); await wait(450); const s = await p.evaluate(() => { const t = document.querySelector('.architecture-tool, .tool').atTool; return { p: t.read.model.participants.map((q) => [q.impact || '', q.color || '']), e: t.read.model.events.map((q) => q.impact || ''), key: t.scene.key && [t.scene.key.boxes, t.scene.key.lines], notes: t.read.notes.length }; });
  ok('participants and messages', s.p[0][0] === 'modifying' && !s.p[1][0] && s.p[1][1] && s.e.join() === 'introducing,' && s.key && s.key.join() === 'true,true' && !s.notes, s); ok('a tag stays on one line in a narrow box', await p.evaluate(() => { const t = ArchKit.nodeText({ shape: 'round', x: 0, y: 0, w: 120, h: 60, text: 'Shop', icon: 'cart', tag: '«modifying»' }); return t.tags.length === 1 && ArchKit.measure(t.tags[0], t.tagSize, 400) <= t.w + 1; })); await shot(p, 'sequence-impact'); await p.close();

  p = await open('diagram-studio', { width: 390, height: 844, isMobile: true, hasTouch: true }); await p.evaluate(() => ArchKit.studio.load(ArchKit.TEMPLATES.find((t) => t.id === 'release-impact').doc())); await wait(300); ok('no sideways scroll on a phone', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await shot(p, 'phone-impact'); await p.close();
  ok('no errors in the console', !errors.length, errors.slice(0, 4));
  console.log(passed + ' passed, ' + failed + ' failed'); await browser.close(); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
