/* Browser test of the Animated Diagram Studio, with real mouse, keyboard and touch.
   node build/tests/arch/diagram-studio.js --base http://127.0.0.1:8801/arch-dev/   (or a site root holding /architecture/) */
'use strict';
const path = require('path');
const puppeteer = require(path.join(__dirname, '..', '..', '..', 'node_modules', 'puppeteer-core'));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = arg('--base', 'http://127.0.0.1:8801/arch-dev/'), URL1 = BASE.replace(/\/?$/, '/') + 'diagram-studio/';
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
let passed = 0, failed = 0;
const ok = (name, v, more) => { if (v) passed++; else { failed++; console.log('FAIL ' + name + (more !== undefined ? '  ' + JSON.stringify(more) : '')); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
  const errors = [], outside = [];
  async function open(o) {
    o = o || {}; const ctx = await browser.createBrowserContext(), p = await ctx.newPage(); await p.setViewport(Object.assign({ width: 1440, height: 900 }, o.vp));
    if (o.still) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text())); p.on('request', (r) => { const u = r.url(); if (/^https?:/.test(u) && new URL(u).host !== new URL(URL1).host) outside.push(u); });
    if (o.store) await p.evaluateOnNewDocument((s) => { for (const k in s) if (!sessionStorage.getItem('set' + k)) { sessionStorage.setItem('set' + k, 1); localStorage.setItem(k, JSON.stringify(s[k])); } }, o.store);
    await p.goto(URL1 + (o.hash || ''), { waitUntil: 'load' }); await go(p);
    if (o.full !== false) { await p.evaluate(() => { for (const b of document.querySelectorAll('button')) if (/No thanks/.test(b.textContent)) b.click(); }); await p.evaluate(() => ArchKit.studio.ui.full.click()); await wait(300); }
    return p;
  }
  const go = (p) => p.waitForFunction(() => window.ArchKit && ArchKit.studio && ArchKit.studio.state.ready, { timeout: 20000 }).then(() => wait(250));
  const T = (p, fn, ...a) => p.evaluate(fn, ...a);
  const doc = (p) => T(p, () => JSON.parse(JSON.stringify(ArchKit.studio.state.doc)));
  const sel = (p) => T(p, () => Array.from(ArchKit.studio.state.sel));
  const put = async (p, d) => { await T(p, (x) => ArchKit.studio.load(x), d); await wait(120); };
  const rest = (p) => p.waitForFunction(() => !ArchKit.studio.state.tw && !ArchKit.studio.state.slide);
  const spot = async (p, id, fx, fy) => (await rest(p), T(p, (id, fx, fy) => { const s = ArchKit.studio, o = s.state.doc.nodes.find((n) => n.id === id || n.text === id), r = s.ui.canvas.getBoundingClientRect(), q = s.toScreen(o.x + o.w * fx, o.y + o.h * fy); return [q[0] + r.left, q[1] + r.top]; }, id, fx === undefined ? 0.5 : fx, fy === undefined ? 0.5 : fy));
  const at = async (p, x, y) => (await rest(p), T(p, (x, y) => { const s = ArchKit.studio, r = s.ui.canvas.getBoundingClientRect(), q = s.toScreen(x, y); return [q[0] + r.left, q[1] + r.top]; }, x, y));
  const drag = async (p, a, b, o) => { await p.mouse.move(a[0], a[1]); await wait(40); await p.mouse.down(o); await p.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 4 }); await p.mouse.move(b[0], b[1], { steps: 4 }); await wait(60); await p.mouse.up(o); await wait(80); };
  const click = async (p, a, o) => { await wait(420); await p.mouse.click(a[0], a[1], o); await wait(90); };
  const press = async (p, mods, k) => { for (const m of mods) await p.keyboard.down(m); await p.keyboard.press(k); for (const m of mods.slice().reverse()) await p.keyboard.up(m); await wait(70); };
  const button = (p, text, scope) => T(p, (t, s) => { const b = Array.from(document.querySelectorAll((s || '.ad') + ' button')).find((x) => (x.textContent.trim() === t || x.getAttribute('aria-label') === t) && (x.offsetParent || x.closest('dialog,.ad-menu'))); if (!b) throw new Error('no button ' + t); b.click(); }, text, scope).then(() => wait(120));
  const two = { title: 'T', dir: 'LR', nodes: [{ id: 'a', x: 0, y: 0, text: 'Alpha' }, { id: 'b', x: 300, y: 0, text: 'Beta' }, { id: 'c', x: 300, y: 200, text: 'Gamma' }], edges: [{ id: 'e', from: 'a', to: 'b', text: 'calls' }] };

  /* first view */
  let p = await open({ full: false });
  ok('opens with a drawing', (await doc(p)).nodes.length > 3); ok('the drawing moves', await T(p, async () => { const a = ArchKit.studio.state.ft; await new Promise((r) => setTimeout(r, 300)); return ArchKit.studio.state.ft > a; }));
  ok('nothing to undo at the start', await T(p, () => ArchKit.studio.ui.undo.disabled)); ok('no sideways scroll', await T(p, () => document.documentElement.scrollWidth <= innerWidth));
  ok('the wheel leaves the page alone until the canvas is used', await T(p, () => { const e = new WheelEvent('wheel', { deltaY: 50, cancelable: true, bubbles: true }); ArchKit.studio.ui.canvas.dispatchEvent(e); return !e.defaultPrevented; }));
  await p.close();

  /* mouse */
  p = await open(); await put(p, two);
  await click(p, await spot(p, 'a')); ok('click selects', (await sel(p)).join() === 'a');
  await drag(p, await spot(p, 'a'), await at(p, 80 + 3, 36 + 102)); let d = await doc(p); ok('drag moves, on the grid', d.nodes[0].x === 0 && d.nodes[0].y === 100, d.nodes[0]);
  await press(p, ['Control'], 'z'); ok('undo', (await doc(p)).nodes[0].y === 0); await press(p, ['Control', 'Shift'], 'z'); ok('redo', (await doc(p)).nodes[0].y === 100); await press(p, ['Control'], 'z');
  await drag(p, await spot(p, 'c'), await at(p, 380 + 4, 36 + 263)); d = await doc(p); ok('snaps to a centre in line', d.nodes[2].x === 300, d.nodes[2]); await press(p, ['Control'], 'z');
  await click(p, await spot(p, 'a')); let q = await spot(p, 'a', 1, 0.5); const s0 = await T(p, () => ArchKit.studio.state.s);
  await drag(p, [q[0] + 21, q[1]], await spot(p, 'c', 0.5, 0.62)); d = await doc(p); ok('dot to a box connects', d.edges.length === 2 && d.edges[1].from === 'a' && d.edges[1].to === 'c', d.edges);
  await click(p, await spot(p, 'b')); q = await spot(p, 'b', 0.5, 0); await drag(p, [q[0], q[1] - 21], await at(p, 700, -160)); ok('dot to empty canvas starts a new box', await T(p, () => !ArchKit.studio.ui.ta.hidden)); await p.keyboard.type('Delta'); await p.keyboard.press('Enter'); await wait(80);
  d = await doc(p); ok('and names it', d.nodes.length === 4 && d.nodes[3].text === 'Delta' && d.edges[2].to === d.nodes[3].id, d.nodes[3]);
  await click(p, await spot(p, 'c')); q = await spot(p, 'c', 0.5, 1); await click(p, [q[0], q[1] + 21]); await p.keyboard.type('Below'); await p.keyboard.press('Enter'); await wait(80); d = await doc(p); const below = d.nodes[4]; ok('a click on a dot adds the next box on that side', below && below.text === 'Below' && below.y > 270, below);
  await put(p, two); await click(p, await spot(p, 'c')); q = await spot(p, 'c', 1, 1); await drag(p, [q[0] + 4, q[1] + 4], [q[0] + 4 + 60 * s0, q[1] + 4 + 40 * s0]); d = await doc(p); ok('a corner resizes', d.nodes[2].w > 200 && d.nodes[2].h > 95 && d.nodes[2].x === 300, d.nodes[2]);
  await put(p, two); const m1 = await at(p, 230, 0); await click(p, await T(p, () => { const s = ArchKit.studio, g = s.state.geo.get('e').mid, r = s.ui.canvas.getBoundingClientRect(), t = s.toScreen(g.x, g.y); return [t[0] + r.left, t[1] + r.top]; })); ok('a connector can be selected', (await sel(p)).join() === 'e', m1);
  const end = await T(p, () => { const s = ArchKit.studio, g = s.state.geo.get('e'), z = g.pts[g.pts.length - 1], r = s.ui.canvas.getBoundingClientRect(), t = s.toScreen(z[0], z[1]); return [t[0] + r.left, t[1] + r.top]; });
  await drag(p, end, await spot(p, 'c', 0.5, 0.5)); d = await doc(p); ok('its end can be moved to another box', d.edges[0].to === 'c', d.edges[0]);
  await drag(p, await at(p, -30, -14), await at(p, 480, 290)); ok('a marquee selects', (await sel(p)).length === 4, await sel(p));
  await click(p, await at(p, 120, 200)); ok('a click beside lets go', !(await sel(p)).length);
  await click(p, await spot(p, 'a')); await p.keyboard.down('Shift'); await click(p, await spot(p, 'b')); await p.keyboard.up('Shift'); ok('shift adds', (await sel(p)).join() === 'a,b');
  await p.keyboard.down('Alt'); await drag(p, await spot(p, 'a'), await at(p, 80, 300)); await p.keyboard.up('Alt'); d = await doc(p); ok('alt drags a copy', d.nodes.length === 5 && d.edges.length === 1, d.nodes.length);
  const v0 = await T(p, () => ({ x: ArchKit.studio.state.x, s: ArchKit.studio.state.s })); const mid = await at(p, 150, 150); await p.mouse.move(mid[0], mid[1]); await p.mouse.wheel({ deltaY: 60, deltaX: 30 }); await wait(80); const v1 = await T(p, () => ({ x: ArchKit.studio.state.x, s: ArchKit.studio.state.s })); ok('the wheel pans', v1.x === v0.x - 30 && v1.s === v0.s, [v0, v1]);
  await p.keyboard.down('Control'); await p.mouse.wheel({ deltaY: -200 }); await p.keyboard.up('Control'); await wait(80); ok('ctrl and wheel zooms', (await T(p, () => ArchKit.studio.state.s)) > v1.s * 1.1);
  await press(p, ['Control'], '0'); await wait(400);

  /* containers */
  await put(p, { nodes: [{ id: 'g', type: 'group', shape: 'area', x: 0, y: 0, w: 420, h: 280, text: 'VPC' }, { id: 'a', x: 40, y: 80, text: 'Inside', parent: 'g' }, { id: 'o', x: 520, y: 100, text: 'Outside' }], edges: [] });
  await drag(p, await spot(p, 'o'), await at(p, 300, 200)); d = await doc(p); ok('dropping in a container joins it', d.nodes.find((n) => n.id === 'o').parent === 'g');
  await drag(p, await at(p, 200, 260), await at(p, 260, 320)); d = await doc(p); ok('a container carries its contents', d.nodes.find((n) => n.id === 'a').x === 100 && d.nodes.find((n) => n.id === 'a').y === 140, d.nodes);
  await drag(p, await spot(p, 'a'), await at(p, 700, 100)); d = await doc(p); ok('dragging out leaves it', !d.nodes.find((n) => n.id === 'a').parent);
  await click(p, await at(p, 200, 330)); await p.keyboard.press('Delete'); await wait(80); d = await doc(p); ok('deleting a container keeps what was in it', d.nodes.length === 2 && !d.nodes.some((n) => n.parent), d.nodes);

  /* keyboard */
  await put(p, two); await click(p, await spot(p, 'b')); await p.keyboard.press('Tab'); await wait(60); await p.keyboard.type('Next'); await p.keyboard.press('Tab'); await wait(60); await p.keyboard.type('After'); await p.keyboard.press('Enter'); await wait(80); d = await doc(p);
  ok('Tab, type, Tab, type', d.nodes.length === 5 && d.nodes[3].text === 'Next' && d.nodes[4].text === 'After' && d.edges.length === 3, d.nodes.map((n) => n.text));
  await press(p, ['Control'], 'z'); await press(p, ['Control'], 'z'); ok('two undos take both away', (await doc(p)).nodes.length === 3);
  await click(p, await spot(p, 'a')); await press(p, [], 'ArrowRight'); await press(p, ['Shift'], 'ArrowDown'); d = await doc(p); ok('arrows nudge', d.nodes[0].x === 1 && d.nodes[0].y === 10, d.nodes[0]); await press(p, ['Control'], 'z'); ok('nudges are one undo', (await doc(p)).nodes[0].x === 0);
  await p.keyboard.press('Enter'); await wait(60); await p.keyboard.type('Two'); await press(p, ['Shift'], 'Enter'); await p.keyboard.type('lines'); await p.keyboard.press('Enter'); await wait(60); ok('Enter edits, Shift + Enter breaks', (await doc(p)).nodes[0].text === 'Two\nlines');
  await p.keyboard.press('F2'); await p.keyboard.type('zzz'); await p.keyboard.press('Escape'); await wait(60); ok('Escape cancels typing', (await doc(p)).nodes[0].text === 'Two\nlines');
  await press(p, ['Control'], 'd'); d = await doc(p); ok('duplicate', d.nodes.length === 4 && d.nodes[3].x === 30); await p.keyboard.press('Delete'); await wait(60); ok('delete', (await doc(p)).nodes.length === 3);
  await press(p, ['Control'], 'a'); ok('select all', (await sel(p)).length === 4); await press(p, ['Control'], 'g'); await p.keyboard.type('All'); await p.keyboard.press('Enter'); await wait(60); d = await doc(p); ok('Ctrl + G puts a container round it', d.nodes[0].type === 'group' && d.nodes[0].text === 'All' && d.nodes.slice(1).every((n) => n.parent === d.nodes[0].id), d.nodes[0]);
  await T(p, () => { const c = ArchKit.studio.ui.canvas; c.focus(); const t = new DataTransfer(), e = new ClipboardEvent('copy', { clipboardData: t, bubbles: true, cancelable: true }); c.dispatchEvent(e); const f = new ClipboardEvent('paste', { clipboardData: t, bubbles: true, cancelable: true }); c.dispatchEvent(f); }); d = await doc(p); ok('copy and paste', d.nodes.length === 8 && d.edges.length === 2, d.nodes.length);
  const grow = await T(p, () => { const h = ArchKit.studio.state.hist.length; return h; }); ok('many undo steps are kept', grow > 15); 

  /* double-click */
  await put(p, two); q = await spot(p, 'b'); await wait(420); await p.mouse.click(q[0], q[1], { count: 2 }); await wait(80); await p.keyboard.type('Renamed'); await p.keyboard.press('Enter'); await wait(60); ok('double-click edits in place', (await doc(p)).nodes[1].text === 'Renamed');
  q = await at(p, 120, 300); await wait(420); await p.mouse.click(q[0], q[1], { count: 2 }); await wait(80); await p.keyboard.type('Fresh'); await p.keyboard.press('Enter'); await wait(60); d = await doc(p); ok('double-click on empty canvas adds a box', d.nodes.length === 4 && d.nodes[3].text === 'Fresh' && !d.edges.some((e) => e.to === d.nodes[3].id));

  /* palette and inspector */
  await put(p, two); await click(p, await spot(p, 'b')); await p.click('.ad-tile[title="Database"]'); await wait(80); d = await doc(p); ok('a palette click joins the selection', d.nodes[3].shape === 'cylinder' && d.edges[1].from === 'b' && d.nodes[3].x > 460, d.nodes[3]);
  q = await T(p, () => { const r = document.querySelector('.ad-tile[title="Cloud"]').getBoundingClientRect(); return [r.left + 20, r.top + 20]; }); await drag(p, q, await at(p, 80, 300)); d = await doc(p); ok('a palette drag drops where it is let go', d.nodes[4] && d.nodes[4].shape === 'cloud' && Math.abs(d.nodes[4].x + 90 - 80) < 12 && d.edges.length === 2, d.nodes[4]);
  await p.type('.ad-find1 input', 'redis'); await wait(80); ok('search finds an icon by another word', (await T(p, () => Array.from(document.querySelectorAll('.ad-palb .ad-tile')).map((b) => b.title))).includes('Cache')); await T(p, () => { const i = ArchKit.studio.ui.find; i.value = ''; i.dispatchEvent(new Event('input')); });
  await click(p, await spot(p, 'a')); await button(p, 'Solid', '.ad-insp'); await button(p, 'At risk', '.ad-insp'); await button(p, 'Teal', '.ad-insp'); d = await doc(p); ok('fill, badge and colour', d.nodes[0].fill === 'solid' && d.nodes[0].badge === 'At risk' && d.nodes[0].badgeColor === 6 || d.nodes[0].color === 2, d.nodes[0]);
  await click(p, await spot(p, 'c')); await T(p, () => { const i = document.querySelector('.ad-insp textarea'); i.value = 'Orders database'; i.dispatchEvent(new Event('input')); ArchKit.studio.ui.canvas.focus(); }); await click(p, await at(p, 120, 180)); await click(p, await spot(p, 'c')); ok('an icon is offered, not forced', (await T(p, () => (document.querySelector('.ad-sug') || {}).textContent || '')).includes('Database') && !(await doc(p)).nodes[2].icon); await p.click('.ad-sug'); await wait(60); ok('and taken on a click', (await doc(p)).nodes[2].icon === 'database');
  await T(p, () => { const s = Array.from(document.querySelectorAll('.ad-insp select')).find((x) => x.dataset.k === 'Connect to…'); s.value = 'a'; s.dispatchEvent(new Event('change')); }); await wait(60); d = await doc(p); ok('connect through the list', d.edges[2].from === 'c' && d.edges[2].to === 'a');
  await button(p, 'Curved', '.ad-insp'); await button(p, 'Both', '.ad-insp'); await button(p, 'Swap direction', '.ad-insp'); d = await doc(p); ok('connector settings', d.edges[2].route === 'curve' && d.edges[2].rev === 2 && d.edges[2].from === 'a', d.edges[2]);
  await press(p, ['Control'], 'a'); await button(p, 'Align left', '.ad-insp'); d = await doc(p); ok('align', d.nodes.every((n) => n.x === d.nodes[0].x), d.nodes.map((n) => n.x)); await button(p, 'Space out evenly, down', '.ad-insp');
  await button(p, 'Outline'); ok('the outline lists everything', (await T(p, () => document.querySelectorAll('.ad-oi').length)) === d.nodes.length + d.edges.length); await T(p, () => document.querySelector('.ad-oi').click()); await wait(400); ok('and selects', (await sel(p)).length === 1); await button(p, 'Boxes');

  /* story */
  await put(p, two); await button(p, 'Walkthrough'); d = await doc(p); ok('a story writes its own steps', d.anim.mode === 'walk' && d.steps.length === 3, d.steps.length);
  await p.click('.ad-step:nth-child(2) .ad-stepb'); await wait(150); ok('a step card jumps and selects', await T(p, () => { const s = ArchKit.studio.state; return s.preview && s.t > 1 && s.sel.has('e'); }));
  await T(p, () => { const i = document.querySelector('.ad-insp input[type=text]'); i.value = 'My step'; i.dispatchEvent(new Event('input')); }); ok('its title can be changed', (await doc(p)).steps[1].title === 'My step');
  await T(p, () => document.querySelector('.ad-step:nth-child(2) .ad-stepm .ad-b').click()); await wait(80); ok('moved earlier by a button', (await doc(p)).steps[0].title === 'My step');
  q = await T(p, () => Array.from(document.querySelectorAll('.ad-stepb')).map((b) => { const r = b.getBoundingClientRect(); return [r.left + 30, r.top + 15]; })); await drag(p, q[0], [q[2][0] + 150, q[2][1]]); ok('moved last by dragging', (await doc(p)).steps[2].title === 'My step', (await doc(p)).steps.map((s) => s.title));
  await click(p, await spot(p, 'c')); await click(p, await spot(p, 'c')); await button(p, 'Add a step from the selection', '.ad-story'); d = await doc(p); ok('a step from the selection', d.steps.length === 4 && d.steps.some((s) => s.items.join() === 'c'), d.steps.map((s) => s.items));
  await T(p, () => ArchKit.studio.showAll()); await p.click('.ad-play'); await wait(700); ok('plays', await T(p, () => ArchKit.studio.state.playing && ArchKit.studio.state.t > 0.3)); await p.mouse.click((await at(p, 200, 330))[0], (await at(p, 200, 330))[1]); await wait(80); ok('a press on the canvas pauses', await T(p, () => !ArchKit.studio.state.playing && ArchKit.studio.state.preview)); await p.keyboard.press('Escape'); await wait(60); ok('Escape shows everything again', await T(p, () => !ArchKit.studio.state.preview));

  /* review, files, sharing */
  const F = await T(p, () => { ArchKit.studio.load({ title: '', nodes: [{ id: 'z', type: 'group', shape: 'zone', x: 0, y: 0, w: 300, h: 200, text: 'Z' }, { id: 'a', x: 20, y: 60, text: 'Box', parent: 'z' }, { id: 'b', x: 400, y: 60, text: 'Bank', sub: 'x' }, { id: 'c', x: 400, y: 260, text: 'Bank' }], edges: [{ from: 'a', to: 'b' }] }); return ArchKit.studio.findings().map((f) => f.title); }); ok('the review finds what it should', ['Boundary crossed without a word', 'Boxes nothing connects to', 'Boxes still called what they were born as', 'The same name twice', 'No technology or role given', 'No title'].every((t) => F.includes(t)), F);
  await put(p, two); await button(p, 'Open'); await T(p, () => { document.querySelector('.ad-imp textarea').value = 'flowchart LR\n A[Shop] -->|orders| B[(Orders DB)]\n B --> C{Paid?}'; }); await button(p, 'Draw it', '.ad-imp'); await wait(200); d = await doc(p); ok('Mermaid text is drawn', d.nodes.length === 3 && d.edges[0].text === 'orders', d.nodes.map((n) => n.text)); if (await T(p, () => ArchKit.studio.ui.dlg.open)) await p.keyboard.press('Escape');
  await button(p, 'Undo'); ok('and can be undone', (await doc(p)).nodes[0].text === 'Alpha');
  const io = await T(p, async () => { const K = ArchKit, x = K.toDrawio(K.studio.state.doc), r = K.normalise(await K.fromDrawio(x)); return [r.nodes.length, r.edges.length]; }); ok('draw.io there and back', io[0] === 3 && io[1] === 1, io);
  await T(p, () => { const t = new DataTransfer(); t.items.add(new File([JSON.stringify({ nodes: [{ id: 'q', text: 'Dropped', x: 0, y: 0 }] })], 'a.json', { type: 'application/json' })); document.querySelector('.ad-stage').dispatchEvent(new DragEvent('drop', { dataTransfer: t, bubbles: true, cancelable: true })); }); await wait(200); ok('a dropped file opens', (await doc(p)).nodes[0].text === 'Dropped');
  await T(p, async () => { const c = document.createElement('canvas'); c.width = 900; c.height = 300; c.getContext('2d').fillRect(0, 0, 900, 300); const b = await new Promise((r) => c.toBlob(r)); const t = new DataTransfer(); t.items.add(new File([b], 'logo.png', { type: 'image/png' })); document.querySelector('.ad-stage').dispatchEvent(new DragEvent('drop', { dataTransfer: t, bubbles: true, cancelable: true })); }); await wait(400); d = await doc(p); ok('a dropped picture becomes a box', d.nodes.length === 2 && /^data:image/.test(d.nodes[1].img || ''), d.nodes.length);
  await button(p, 'Share'); await wait(300); const link = await T(p, () => document.querySelector('.ad-share input').value), warn = await T(p, () => document.querySelector('.ad-share').textContent); ok('a link is made, and says pictures are left out', /#/.test(link) && /1 picture of your own is left out/.test(warn)); await p.keyboard.press('Escape');
  await button(p, 'Templates'); await wait(500); const nT = await T(p, () => document.querySelectorAll('.ad-tpl').length); ok('templates', nT >= 1, nT); await T(p, () => document.querySelectorAll('.ad-tpl')[Math.min(1, document.querySelectorAll('.ad-tpl').length - 1)].click()); await wait(200); ok('a template opens', (await doc(p)).nodes.length > 2);
  if (await T(p, () => !!ArchKit.layout)) { await button(p, 'Tidy up', '.ad-top'); await button(p, 'Top to bottom', '.ad-menu'); await wait(600); ok('tidy up', (await doc(p)).dir === 'TB'); }
  if (await T(p, () => !!ArchKit.exportPanel)) { await button(p, 'Export'); ok('the export panel opens', await T(p, () => ArchKit.studio.ui.dlg.open && ArchKit.studio.ui.dlg.querySelectorAll('button').length > 1)); await p.keyboard.press('Escape'); }
  await p.keyboard.press('Escape'); await wait(80);

  /* kept, linked, handed over */
  await put(p, two); await wait(700); await p.reload({ waitUntil: 'load' }); await go(p); ok('kept in the browser', (await doc(p)).nodes[0].text === 'Alpha'); await p.close();
  p = await open({ hash: link.slice(link.indexOf('#')), store: { '1234tools-arch-studio-v1': two } }); ok('a share link opens', (await doc(p)).nodes[0].text === 'Dropped'); await button(p, 'Undo'); ok('with your own drawing one undo away', (await doc(p)).nodes[0].text === 'Alpha'); await p.close();
  p = await open({ store: { '1234tools-arch-studio-v1': two, '1234tools-arch-handoff-v1': { nodes: [{ id: 'h', text: 'Handed', x: 0, y: 0 }] } } }); ok('a handed-over diagram opens', (await doc(p)).nodes[0].text === 'Handed' && await T(p, () => localStorage.getItem('1234tools-arch-handoff-v1') === null));
  await button(p, 'New'); ok('New is empty and says what to do', (await doc(p)).nodes.length === 0 && await T(p, () => !document.querySelector('.ad-empty').hidden)); await p.keyboard.press('Escape'); await wait(80); ok('Escape leaves the full screen', await T(p, () => !ArchKit.studio.state.full)); await p.close();

  /* calm */
  p = await open({ still: true }); ok('reduced motion starts still', await T(p, async () => { const a = ArchKit.studio.state.ft; await new Promise((r) => setTimeout(r, 200)); return ArchKit.studio.state.ft === a; })); await p.click('.ad-play'); await wait(200); ok('until Play', await T(p, () => ArchKit.studio.state.ft > 0)); await p.close();

  /* touch */
  p = await open({ vp: { width: 390, height: 844, isMobile: true, hasTouch: true } }); await put(p, two); const swipe = async (a, b) => { const t = await p.touchscreen.touchStart(a[0], a[1]); for (let i = 1; i <= 6; i++) await t.move(a[0] + (b[0] - a[0]) * i / 6, a[1] + (b[1] - a[1]) * i / 6); await t.end(); await wait(100); };
  let x0 = await T(p, () => ArchKit.studio.state.x); await swipe([60, 200], [120, 220]); ok('one finger on empty canvas pans', (await T(p, () => ArchKit.studio.state.x)) - x0 > 40 && (await doc(p)).nodes[0].x === 0);
  q = await spot(p, 'a'); await swipe(q, [q[0] + 60, q[1] + 60]); ok('one finger on a box moves it', (await doc(p)).nodes[0].x > 20); q = await spot(p, 'b'); await p.touchscreen.tap(q[0], q[1]); await wait(150); ok('a tap selects and offers actions', (await sel(p)).join() === 'b' && await T(p, () => !document.querySelector('.ad-ctx').hidden));
  const z0 = await T(p, () => ArchKit.studio.state.s), t1 = await p.touchscreen.touchStart(150, 500), t2 = await p.touchscreen.touchStart(230, 500); for (let i = 1; i <= 5; i++) { await t1.move(150 - i * 10, 500); await t2.move(230 + i * 10, 500); } await t1.end(); await t2.end(); await wait(100); ok('a pinch zooms', (await T(p, () => ArchKit.studio.state.s)) > z0 * 1.5);
  await button(p, 'Story', '.ad-tabs'); ok('sheets open', await T(p, () => document.querySelector('.ad-story').offsetHeight > 100)); ok('no sideways scroll on a phone', await T(p, () => document.documentElement.scrollWidth <= innerWidth)); await p.close();

  ok('no errors in the console', !errors.length, errors.slice(0, 4)); ok('no request leaves the site', !outside.length, outside.slice(0, 3));
  console.log(passed + ' passed, ' + failed + ' failed'); await browser.close(); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
