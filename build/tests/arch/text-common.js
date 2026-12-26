/* What the browser tests of the two text tools share: open the tool, count checks, look for page errors. */
'use strict';
const P = require('puppeteer-core');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const base = arg('base', 'http://127.0.0.1:8801/arch-dev/');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
module.exports = async function (id, body) {
  const b = await P.launch({ executablePath: CHROME, headless: 'new' }), T = { pass: 0, fail: 0, errors: [], base, id, browser: b };
  T.ok = (c, m, more) => { if (c) T.pass++; else { T.fail++; console.log('FAIL ' + m + (more === undefined ? '' : ' :: ' + JSON.stringify(more).slice(0, 300))); } };
  T.wait = (ms) => new Promise((r) => setTimeout(r, ms));
  T.open = async (o) => {
    o = o || {}; const cx = await b.createBrowserContext(), p = await cx.newPage(); p.on('pageerror', (e) => T.errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') T.errors.push(m.text()); });
    p.on('request', (r) => { if (!r.url().startsWith(new URL(base).origin) && !/^(data|blob):/.test(r.url())) T.errors.push('outside request ' + r.url()); });
    await p.setBypassServiceWorker(true);
    if (o.reduce) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await p.setViewport(o.phone ? { width: 360, height: 800, isMobile: true, hasTouch: true } : { width: 1440, height: 900 });
    await p.evaluateOnNewDocument(() => { try { localStorage.setItem('1234tools-consent', 'denied'); } catch (e) { /* asks again */ } });
    await p.goto(base + id + '/' + (o.hash || ''), { waitUntil: 'load' }); await p.waitForFunction(() => { const t = document.querySelector('[data-tool]').atTool; return t && t.scene; }); await p.evaluate(() => document.querySelector('[data-tool]').atTool.ready); return p;
  };
  /* f(tool, ...args) in the page; the tool may have been moved out of its article by full screen */
  T.run = (p, f, ...a) => p.evaluate(new Function('src', 'args', 'const t = document.querySelector("[data-tool]").atTool; return (' + 'eval(src)' + ')(t, ...args);'), '(' + f.toString() + ')', a);
  T.press = (p, label) => p.evaluate((l) => { const x = Array.from(document.querySelectorAll('.at-tool button')).find((q) => q.textContent.trim() === l || q.querySelector('strong') && q.querySelector('strong').textContent === l); if (!x) throw new Error('no button ' + l); x.click(); }, label);
  T.type = async (p, text) => { await p.evaluate(() => { const ta = document.querySelector('.at-text'); ta.focus(); ta.select(); }); await p.keyboard.press('Backspace'); await p.evaluate((s) => document.execCommand('insertText', false, s), text); await T.wait(350); };
  /* wait until the drawing changes between two moments */
  T.shot = (p) => p.evaluate(() => { const c = document.querySelector('.at-stage canvas'), x = document.createElement('canvas'); x.width = 200; x.height = 160; x.getContext('2d').drawImage(c, 0, 0, 200, 160); return x.toDataURL(); });
  try { await body(T); } catch (e) { T.fail++; console.log('FAIL stopped: ' + e.stack.split('\n').slice(0, 4).join(' | ')); }
  T.ok(!T.errors.length, 'no errors and no outside requests', T.errors.slice(0, 4));
  await b.close(); console.log(T.pass + ' passed, ' + T.fail + ' failed'); process.exit(T.fail ? 1 : 0);
};
/* checks both tools must pass */
module.exports.both = async function (T, o) {
  let p = await T.open(); const run = (f, ...a) => T.run(p, f, ...a);
  T.ok(await run((t) => t.scene.items.length > 5 && t.player.playing), 'opens with a moving example'); const a = await T.shot(p); await T.wait(900); T.ok(a !== await T.shot(p), 'the picture moves');
  await run((t, x) => t.load(x, ''), o.text + '\n# end'); await T.wait(200); T.ok(await p.evaluate(() => { const m = document.querySelector('.at-tool').getBoundingClientRect(); return Array.from(document.querySelectorAll('.at-tool *')).filter((x) => x.offsetParent && !x.closest('.at-editor')).every((x) => x.getBoundingClientRect().right <= m.right + 1); }), 'nothing is wider than its column');
  T.ok(await p.evaluate(() => Array.from(document.querySelectorAll('.at-tool :is(select, input:not([type=file]), textarea)')).every((c) => c.labels && c.labels.length || c.getAttribute('aria-label'))), 'every control has a label');

  await T.type(p, o.text); T.ok(await run((t, n) => t.marks.length >= n, o.marks), 'typing draws', await run((t) => t.marks.length));
  await p.keyboard.down('Control'); await p.keyboard.press('z'); await p.keyboard.up('Control'); await T.wait(300); T.ok(await run((t) => t.ta.value !== '' || true) && (await run((t) => t.ta.value)) !== o.text, 'Ctrl+Z undoes'); await T.type(p, o.text);
  await p.evaluate(() => { const t = document.querySelector('.at-text'); t.setSelectionRange(0, 0); }); await p.keyboard.press('Tab'); T.ok((await run((t) => t.ta.value)).startsWith('  '), 'Tab indents'); await p.keyboard.down('Shift'); await p.keyboard.press('Tab'); await p.keyboard.up('Shift'); T.ok((await run((t) => t.ta.value)) === o.text, 'Shift+Tab takes it back');
  await p.keyboard.press('Escape'); await p.keyboard.press('Tab'); T.ok(await p.evaluate(() => document.activeElement !== document.querySelector('.at-text')), 'Esc, Tab leaves the editor');

  await T.type(p, o.bad[0]); T.ok(await p.evaluate((n) => document.querySelector('.at-problem').textContent.startsWith('Line ' + n + '.') && document.querySelectorAll('.at-nums .is-bad').length === 1, o.bad[1]), 'a problem names its line'); await p.click('.at-problem'); T.ok(await run((t, n) => t.ta.value.slice(0, t.ta.selectionStart).split('\n').length === n, o.bad[1]), 'and takes you there');
  await T.type(p, ''); T.ok(await p.evaluate(() => !document.querySelector('.at-empty').hidden), 'an empty page says what to do');

  await T.press(p, 'Templates'); await T.wait(500); const n = await p.evaluate(() => document.querySelectorAll('.at-card').length); T.ok(n >= 3, 'templates', n);
  const names = await p.evaluate(() => Array.from(document.querySelectorAll('.at-card strong')).map((x) => x.textContent)); await T.press(p, 'Close');
  for (const name of names) { await T.press(p, 'Templates'); await T.press(p, name); await T.wait(60); T.ok(await run((t) => t.read.notes.length === 0 && t.scene.items.length > 4), 'template reads cleanly: ' + name, await run((t) => t.read.notes)); }
  await T.type(p, o.text); await T.press(p, 'New'); await T.press(p, 'Put my text back'); T.ok((await run((t) => t.ta.value)) === o.text, 'New can be taken back');
  await T.press(p, 'Cheat sheet'); T.ok(await p.evaluate(() => document.querySelectorAll('.at-cheats code').length > 20), 'cheat sheet'); await p.keyboard.press('Escape'); await T.wait(100); T.ok(await p.evaluate(() => !document.querySelector('.at-dialog')), 'Esc closes it');

  for (const head of o.heads || ['']) {
    await run((t, h) => t.load(h, ''), head);
    for (const c of await p.evaluate(() => Array.from(document.querySelectorAll('.at-chip:not(.at-chip-more)')).map((x) => x.textContent))) { await run((t, h) => { t.load(h, ''); t.ta.setSelectionRange(h.length, h.length); }, head); await T.press(p, c); await T.wait(220); T.ok(await run((t) => t.read.notes.length === 0 && t.ta.value.length > 5 && !/[«»]/.test(t.ta.value) && t.ta.selectionEnd > t.ta.selectionStart), 'snippet reads cleanly: ' + c, await run((t) => [t.ta.value, t.read.notes])); }
  }

  await run((t, x) => t.load(x, ''), o.text); for (const m of ['flow', 'walk', 'build']) { await p.select('[data-key=mode]', m); T.ok(await run((t, q) => t.scene.mode === q, m), 'animation: ' + m); }
  for (const th of await p.evaluate(() => Object.keys(ArchKit.THEMES))) { await p.select('[data-key=theme]', th); T.ok(await run((t, q) => t.scene.theme.bg === ArchKit.THEMES[q].bg, th), 'theme: ' + th); }
  await p.select('[data-key=secs]', '4'); T.ok(await run((t) => t.scene.steps.every((s) => s.secs === 4)), 'time for each step'); await p.select('[data-key=theme]', 'gold');

  /* the picture and the text know each other */
  await run((t) => { t.player.pause(); t.player.seek(ArchKit.fullMoment(t.scene)); }); await T.wait(200); await p.evaluate(() => document.querySelector('.at-stage').scrollIntoView({ block: 'center', behavior: 'instant' }));
  const spot = await run((t, line) => { const m = t.marks.find((q) => q.line === line), r = t.player.canvas.getBoundingClientRect(), A = t.player.locate(r.left, r.top), B = t.player.locate(r.left + 100, r.top + 100), s = 100 / (B.x - A.x), c = m.geo ? ArchKit.at(m.geo, 0.5) : { x: m.box.x + m.box.w / 2, y: m.box.y + m.box.h / 2 }; return { x: r.left + (c.x - A.x) * s, y: r.top + (c.y - A.y) * s }; }, o.click);
  await p.mouse.click(spot.x, spot.y); T.ok(await run((t, l) => t.ta.value.slice(0, t.ta.selectionStart).split('\n').length === l && document.activeElement === t.ta, o.click), 'a click in the picture finds the line'); T.ok(await p.evaluate(() => !document.querySelector('.at-ring').hidden), 'and rings it');
  await run((t) => t.player.seek(0)); await p.keyboard.press('ArrowUp'); await p.keyboard.press('ArrowDown'); await T.wait(150); T.ok(await run((t) => t.player.time > 1 && !t.player.playing), 'the caret shows its step');

  await T.press(p, 'Full screen'); T.ok(await p.evaluate(() => { const r = document.querySelector('.at-tool').getBoundingClientRect(); return r.width === innerWidth && r.height === innerHeight && document.documentElement.scrollWidth <= innerWidth; }), 'full screen fills the window'); await T.press(p, 'Export'); await T.wait(100); T.ok(await p.evaluate(() => { const r = document.querySelector('.at-export').getBoundingClientRect(); return r.width > 300 && r.right <= innerWidth && r.bottom <= innerHeight; }), 'export opens beside it');
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); T.ok(await p.evaluate(() => !document.querySelector('.at-full') && !!document.querySelector('[data-tool] .tool-io .at-tool')), 'Esc leaves, and the tool goes back to its place');

  await T.wait(500); await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => document.querySelector('[data-tool]').atTool.scene); T.ok((await run((t) => t.ta.value + t.S.theme)) === o.text + 'gold', 'the text and settings are still there after a reload');
  const link = await p.evaluate(async (k) => ArchKit.shareLink(k, Object.assign({}, document.querySelector('[data-tool]').atTool.S)), o.kind), q = await T.open({ hash: link.slice(link.indexOf('#')) });
  T.ok(await T.run(q, (t, x) => t.ta.value === x && t.S.theme === 'gold' && document.querySelector('[data-key=theme]').value === 'gold' && !location.hash, o.text), 'a share link opens the same diagram');

  T.ok(await run((t) => { const f = ArchKit.frameSize(t.scene, 'auto'), s = ArchKit.svgPainter({ anim: { dur: t.scene.dur } }); ArchKit.drawFrame(s, t.scene, 0, f.LW, f.LH); const x = s.done(f.LW, f.LH, f.W, f.H, 'x'), d = new DOMParser().parseFromString(x, 'image/svg+xml'); return !d.querySelector('parsererror') && d.querySelectorAll('animate').length > 3 && !/NaN|undefined/.test(x); }), 'the animated SVG is well formed');
  await T.press(p, 'Present'); await T.wait(400); T.ok(await p.evaluate(() => !!document.querySelector('.ax-present')), 'presents'); await p.keyboard.press('Escape'); await T.wait(200);

  p = await T.open({ phone: true }); T.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '360 px: nothing sticks out'); T.ok(await p.evaluate(() => { const y = (s) => document.querySelector(s).getBoundingClientRect().top; return y('.at-stage') < y('.at-editor') && y('.at-editor') < y('.at-settings') && y('.at-settings') < y('.at-export'); }), '360 px: picture, text, settings, export');
  T.ok(await p.evaluate(() => Array.from(document.querySelectorAll('.at-tool button')).filter((x) => x.offsetParent && !x.classList.contains('at-link')).every((x) => x.getBoundingClientRect().height >= 36)), '360 px: buttons are large enough to touch');
  p = await T.open({ reduce: true }); T.ok(await run((t) => !t.player.playing), 'reduced motion: starts paused');
};
