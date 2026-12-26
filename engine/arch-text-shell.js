/**
 * Architecture Tools — the page the two text tools share: words on the left,
 * the moving diagram on the right. K.textTool(root, cfg) builds it; what the
 * words mean, the templates and the settings come from cfg.
 *
 * cfg: {
 *   id, kind (share link), key (where the text is kept), templates, sample,
 *   defaults, exportKind, ext, accept, placeholder, inserts, cheats, count,
 *   settings(ui) → controls, read(text, S) → { notes, … }, scene(read, S) → scene,
 *   marks(scene, read) → [{ line, box, step, geo? }], actions?(ui) → buttons,
 *   doc?(scene) → document for the export panel
 * }
 */
(function () {
  'use strict';
  const K = window.ArchKit = window.ArchKit || {};
  const LINE = 22;   /* px, the same number as in the style sheet */

  K.textTool = function (root, cfg) {
    const A = window.AIImg, el = A.el, io = root.querySelector('.tool-io') || root; io.textContent = '';
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const saved = (K.loadLocal && K.loadLocal(cfg.key)) || {}, S = Object.assign({ theme: 'boardroom', brand: '', mode: 'build', secs: '', caption: true, camera: false, statuses: '' }, cfg.defaults, saved && typeof saved === 'object' ? saved : {});
    if (typeof S.text !== 'string') S.text = cfg.templates()[0] ? cfg.templates()[0].text : cfg.sample;
    let read = { notes: [] }, scene = null, marks = [], player = null, panel = null, before = null, timer = 0, keep = 0, caretLine = 0;

    const wrap = el('div', 'at-tool'), bar = el('div', 'at-bar'), main = el('div', 'at-main'), left = el('div', 'at-left'), right = el('div', 'at-right');
    const live = el('p', 'at-status'); live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite');
    const say = (t, act, fn) => { live.textContent = t; if (act) { const b = A.button(act, 'at-link', fn); live.append(' ', b); } };
    const tool = (label, fn, title) => { const b = A.button(label, 'btn-ghost at-btn', fn); if (title) b.title = title; return b; };

    /* ---- the editor ---- */
    const ed = el('div', 'at-editor'), gutter = el('div', 'at-gutter'), nums = el('div', 'at-nums'), layer = el('div', 'at-layer'), shade = el('div', 'at-shade'), ta = el('textarea', 'at-text');
    gutter.setAttribute('aria-hidden', 'true'); layer.setAttribute('aria-hidden', 'true'); gutter.append(nums); layer.append(shade); ed.append(gutter, layer, ta);
    ta.id = 'at-text-' + cfg.id; ta.spellcheck = false; ta.wrap = 'off'; ta.placeholder = cfg.placeholder; ta.setAttribute('autocapitalize', 'off'); ta.setAttribute('autocomplete', 'off'); ta.setAttribute('autocorrect', 'off');
    const lab = el('label', 'at-label', cfg.textLabel); lab.htmlFor = ta.id;
    const hint = el('p', 'field-hint at-hint', 'Tab indents; press Esc and then Tab to leave the box. Click a part of the picture to find its line. The text is kept in this browser.'); hint.id = ta.id + '-h'; ta.setAttribute('aria-describedby', hint.id);
    const probs = el('div', 'at-problems'); probs.setAttribute('role', 'status'); probs.setAttribute('aria-live', 'polite');
    const quick = el('div', 'at-quick'); quick.setAttribute('role', 'toolbar'); quick.setAttribute('aria-label', 'Insert');
    let chips = null;
    function snippets(list) { if (chips === list) return; chips = list; quick.textContent = ''; list.forEach(([name, words, title]) => { const b = A.button(name, 'at-chip', () => insert(words)); b.title = title; quick.append(b); }); quick.append(A.button('Cheat sheet', 'at-chip at-chip-more', () => cheat())); }
    snippets(cfg.inserts);

    /* put words in as if typed, so that Ctrl+Z still works */
    function type(words, a, b) { ta.focus({ preventScroll: true }); if (a !== undefined) ta.setSelectionRange(a, b); let ok = false; try { ok = document.execCommand(words ? 'insertText' : 'delete', false, words); } catch (e) { /* below */ } if (!ok) { ta.setRangeText(words, ta.selectionStart, ta.selectionEnd, 'end'); changed(); } }
    const lineAt = (i) => { let n = 1; for (let k = ta.value.indexOf('\n'); k >= 0 && k < i; k = ta.value.indexOf('\n', k + 1)) n++; return n; };
    const lineRange = (n) => { const l = ta.value.split('\n'); let a = 0; for (let i = 0; i < n - 1 && i < l.length; i++) a += l[i].length + 1; return [a, a + (l[n - 1] || '').length]; };
    /** A snippet goes on lines of its own under the caret; «…» marks what to type over. */
    function insert(words) {
      const n = lineAt(ta.selectionEnd), [a, b] = lineRange(n), cur = ta.value.slice(a, b), pad = /^\s*/.exec(cur)[0], blank = !cur.trim();
      const body = words.split('\n').map((l) => pad + l).join('\n'), m = /«([^»]*)»/.exec(body), clean = body.replace(/[«»]/g, ''), at = blank ? a : b + 1;
      type((blank ? '' : '\n') + clean, blank ? a : b, b);
      if (m) ta.setSelectionRange(at + m.index, at + m.index + m[1].length); show(lineAt(ta.selectionStart)); follow(true);
    }
    let out = false;
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !out) { out = true; if (wrap.classList.contains('at-full')) e.stopPropagation(); return; }
      if (e.key === 'Tab' && !out && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault(); const a = ta.selectionStart, b = ta.selectionEnd, n0 = lineAt(a), n1 = lineAt(b);
        if (n0 === n1 && !e.shiftKey) return type('  ');
        const from = lineRange(n0)[0], to = lineRange(n1)[1], next = ta.value.slice(from, to).split('\n').map((l) => (e.shiftKey ? l.replace(/^ {1,2}|^\t/, '') : '  ' + l)).join('\n'); type(next, from, to); ta.setSelectionRange(n0 === n1 ? from + next.length : from, from + next.length); return;
      }
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { const [a] = lineRange(lineAt(ta.selectionStart)), pad = /^[ \t]*/.exec(ta.value.slice(a, ta.selectionStart))[0]; if (pad) { e.preventDefault(); type('\n' + pad); } }
      if (!/^(Shift|Control|Alt|Meta)$/.test(e.key)) out = false;
    });
    ta.addEventListener('blur', () => { out = false; });
    ta.addEventListener('scroll', slide); function slide() { nums.style.transform = 'translateY(' + -ta.scrollTop + 'px)'; shade.style.transform = 'translateY(' + -ta.scrollTop + 'px)'; }
    ta.addEventListener('input', () => { before = null; changed(); });
    for (const t of ['keyup', 'click']) ta.addEventListener(t, () => { const n = lineAt(ta.selectionStart); if (n !== caretLine) { caretLine = n; paintLines(); follow(false); } });
    function show(n) { const y = (n - 1) * LINE; if (y < ta.scrollTop || y > ta.scrollTop + ta.clientHeight - 3 * LINE) ta.scrollTop = Math.max(0, y - ta.clientHeight / 3); caretLine = n; paintLines(); }
    function goLine(n, touch) { const [a, b] = lineRange(n); if (!touch) ta.focus({ preventScroll: true }); ta.setSelectionRange(a, b); show(n); }

    let playing = 0, shown = '';
    function paintLines() {
      const n = ta.value.split('\n').length, bad = new Set(read.notes.map((x) => x.line)), key = n + '|' + Array.from(bad).join() + '|' + caretLine + '|' + playing; if (key === shown) return; shown = key;
      nums.textContent = ''; shade.textContent = '';
      const f = document.createDocumentFragment(); for (let i = 1; i <= Math.min(n, 5000); i++) { const d = el('div', (bad.has(i) ? 'is-bad' : '') + (i === caretLine ? ' is-here' : '') + (i === playing ? ' is-now' : ''), String(i)); f.append(d); } nums.append(f);
      const band = (i, c) => { if (i < 1 || i > n) return; const d = el('div', c); d.style.top = 10 + (i - 1) * LINE + 'px'; shade.append(d); }; band(caretLine, 'is-here'); bad.forEach((i) => band(i, 'is-bad')); band(playing, 'is-now');
    }

    /* ---- text to scene ---- */
    function changed() { clearTimeout(timer); timer = setTimeout(() => { rebuild(); follow(true); }, 140); }
    function store() { clearTimeout(keep); keep = setTimeout(() => { if (K.saveLocal) K.saveLocal(cfg.key, S); }, 350); }
    function rebuild() {
      S.text = ta.value; read = cfg.read(S.text, S); scene = cfg.scene(read, S); marks = cfg.marks(scene, read);
      problems(); snippets(cfg.altInserts && cfg.isAlt(read) ? cfg.altInserts : cfg.inserts); playing = 0; shown = ''; paintLines(); empty.hidden = scene.items.length > 0; root.classList.toggle('at-is-empty', !scene.items.length);
      count.textContent = cfg.count(read, scene) + (scene.mode === 'flow' ? '' : ', ' + Math.round(scene.dur) + ' s'); const tip = cfg.tip && cfg.tip(scene, read, ui); if (tip) count.append('. ' + tip[0] + ' ', A.button(tip[1], 'at-link', () => { tip[2](); refill(); rebuild(); })); if (player) player.refresh(); if (panel && panel.refresh) panel.refresh(); if (ui.sync) ui.sync(scene, read); store();
    }
    function problems() {
      probs.textContent = ''; const l = read.notes; probs.hidden = !l.length; if (!l.length) return;
      l.slice(0, 4).forEach((n) => { const b = el(n.line ? 'button' : 'p', 'at-problem'); if (n.line) { b.type = 'button'; b.append(el('strong', null, 'Line ' + n.line + '. '), n.message); b.addEventListener('click', () => goLine(n.line)); } else b.textContent = n.message; probs.append(b); });
      if (l.length > 4) probs.append(el('p', 'field-hint', 'And ' + (l.length - 4) + ' more. The rest of the diagram is drawn without them.'));
    }

    /* ---- the picture ---- */
    const empty = el('p', 'at-empty', cfg.emptyText), ring = el('div', 'at-ring'), count = el('p', 'at-count'); empty.hidden = true; ring.hidden = true;
    if (K.player) {
      player = K.player({ getScene: () => scene, onTime: (t, sc) => { if (!ring.hidden) place(); const i = sc.stepAt(t), m = i < 0 ? null : marks.find((q) => q.step === i && q.line), n = m && document.activeElement !== ta ? m.line : 0; if (n !== playing) { playing = n; paintLines(); if (n && player.playing) { const y = (n - 1) * LINE; if (y < ta.scrollTop || y > ta.scrollTop + ta.clientHeight - 2 * LINE) ta.scrollTop = Math.max(0, y - ta.clientHeight / 2); } } } });
      const stage = player.canvas.parentNode; stage.classList.add('at-stage'); stage.append(empty, ring); right.append(player.el);
      player.canvas.addEventListener('click', (e) => { const p = player.locate && player.locate(e.clientX, e.clientY); if (!p) return; const m = find(p); if (m && m.line) { goLine(m.line, e.pointerType === 'touch' || matchMedia('(pointer: coarse)').matches); mark(m); } });
      player.canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; const p = player.locate && player.locate(e.clientX, e.clientY), m = p && find(p); player.canvas.style.cursor = m && m.line ? 'pointer' : ''; });
    } else { const c = el('canvas', 'at-plain'); right.append(c, empty); player = { canvas: c, playing: false, pause() {}, seek() {}, refresh() { const f = K.frameSize(scene, 'auto'); c.width = f.W; c.height = f.H; const x = c.getContext('2d'); x.scale(f.W / f.LW, f.H / f.LH); K.drawFrame(K.canvasPainter(x), scene, K.fullMoment(scene), f.LW, f.LH); } }; }
    right.append(count);
    function find(p) { let best = null, size = 1e12; for (const m of marks) { const b = m.box, hit = m.geo ? K.distTo(m.geo, p.x, p.y) < 9 || (Math.abs(p.x - m.geo.mid.x) < 40 && Math.abs(p.y - m.geo.mid.y) < 11 && m.named) : p.x > b.x - 4 && p.x < b.x + b.w + 4 && p.y > b.y - 3 && p.y < b.y + b.h + 3; if (hit && (m.geo ? 1 : b.w * b.h) < size) { size = m.geo ? 1 : b.w * b.h; best = m; } } return best; }
    let ringed = null, fade = 0;
    function mark(m) { if (!player.locate) return; ringed = m; ring.hidden = false; place(); clearTimeout(fade); fade = setTimeout(() => { ring.hidden = true; ringed = null; }, 1600); }
    function place() {
      if (!ringed) return; const r = player.canvas.getBoundingClientRect(), a = player.locate(r.left, r.top), b = player.locate(r.left + 100, r.top + 100); if (!a || !b) return;
      const s = 100 / (b.x - a.x), m = ringed.box, pad = 5; ring.style.left = (m.x - a.x) * s - pad + 'px'; ring.style.top = (m.y - a.y) * s - pad + 'px'; ring.style.width = m.w * s + 2 * pad + 'px'; ring.style.height = m.h * s + 2 * pad + 'px';
    }
    /** Show the part of the film the caret's line is about. */
    function follow(typed) {
      if (!scene || document.activeElement !== ta) return; const n = lineAt(ta.selectionStart); caretLine = n; paintLines(); const m = marks.find((q) => q.line === n); if (!m) return;
      if (scene.mode !== 'flow' && m.step >= 0 && scene.steps[m.step]) { player.pause(); player.seek(K.stepMoment(scene, m.step)); } if (!typed) mark(m);
    }

    /* ---- settings ---- */
    const set = el('div', 'at-settings'), ids = { n: 0 }, id = () => 'at-' + cfg.id + '-' + (++ids.n);
    const ui = {
      S, el, A, id, ta, wrap, say, rebuild, get scene() { return scene; }, get read() { return read; }, player,
      choose(label, key, list, note) { const s = A.select(id(), list, S[key]); if (s.selectedIndex < 0) s.selectedIndex = 0; s.dataset.key = key; s.addEventListener('change', () => { S[key] = s.value; restart(key); }); const f = A.field(label, s, note); f.control = s; return f; },
      tick(label, key) { const c = A.check(id(), label, S[key]); c.input.dataset.key = key; c.input.addEventListener('change', () => { S[key] = c.input.checked; restart(key); }); return c; },
      words(label, key, ph) { const i = el('input', 'control'); i.type = 'text'; i.id = id(); i.maxLength = 160; i.value = S[key] || ''; i.placeholder = ph || ''; i.dataset.key = key; i.addEventListener('input', () => { S[key] = i.value; rebuild(); }); return A.field(label, i); }
    };
    function restart(key) { rebuild(); if (/^(mode|secs)$/.test(key)) { player.seek(0); if (!calm) player.play && player.play(); } }
    const secs = ui.choose('Time for each step', 'secs', [['', 'Automatic'], ['1', '1 second'], ['1.5', '1.5 seconds'], ['2', '2 seconds'], ['3', '3 seconds'], ['4', '4 seconds'], ['6', '6 seconds']]);
    const mode = ui.choose('Animation', 'mode', K.MODES.map((m) => [m[0], m[1]])), modeHint = el('p', 'field-hint'); mode.append(modeHint);
    const brand = (() => {
      const c = A.colour(id(), S.brand || K.THEMES[S.theme].pal[0]), row = el('div', 'at-brand'), x = A.button('Theme’s own', 'at-link', () => { S.brand = ''; rebuild(); }); row.append(c, x); row.input = c;
      c.addEventListener('input', () => { S.brand = c.value; rebuild(); }); row.show = () => { x.hidden = !S.brand; c.value = S.brand || K.THEMES[S.theme].pal[0]; }; return row;
    })();
    set.append(mode, ui.choose('Theme', 'theme', Object.keys(K.THEMES).map((k) => [k, K.THEMES[k].name])), A.field('Main colour', brand), secs);
    cfg.settings(ui).forEach((x) => set.append(x));
    const camera = ui.tick('Zoom in on each step', 'camera'), caption = ui.tick('Caption under the picture', 'caption'), ticks = el('div', 'at-ticks'); ticks.append(caption, camera); if (cfg.ticks) cfg.ticks(ui).forEach((x) => ticks.append(x)); set.append(ticks);
    const more = ui.sync; ui.sync = (sc, r) => { const f = S.mode === 'flow'; secs.hidden = caption.hidden = camera.hidden = f; modeHint.textContent = (K.MODES.find((m) => m[0] === S.mode) || ['', '', ''])[2]; brand.show(); if (more) more(sc, r); };

    /* the key to impacts: one set of statuses for every diagram */
    function statuses() {
      const d = dialog('Status colours'); d.append(el('p', 'field-hint', cfg.statusHint));
      d.append(K.keyEditor({ get: () => K.keyFrom(S.statuses), set: (k) => { K.saveKey(k); S.statuses = ''; rebuild(); } })); d.showModal();
    }
    if (K.keyEditor) { const b = A.button('Status colours', 'btn-ghost at-btn', statuses); b.title = 'What is modified, introduced or removed, and in which colours'; ticks.append(b); }

    /* ---- files, links, templates ---- */
    /** Replace the text; the old one is one click away. */
    function load(text, what) {
      const old = ta.value; S.statuses = ''; ta.value = text; ta.scrollTop = 0; ta.setSelectionRange(0, 0); caretLine = 1; before = old; rebuild(); player.seek(0); if (!calm && player.play) player.play();
      if (old.trim() && old !== text) say(what, 'Put my text back', () => { load(before === null ? old : before, 'Your text is back.'); }); else say(what);
    }
    const file = el('input'); file.type = 'file'; file.accept = cfg.accept; file.hidden = true; file.addEventListener('change', () => { if (file.files[0]) open(file.files[0]); file.value = ''; });
    async function open(f) { if (f.size > 2e6) return say('That file is larger than 2 MB, so it is probably not a diagram.'); let t = await f.text(); if (/\0/.test(t.slice(0, 2000))) return say('That is not a text file.'); const m = /```\s*mermaid[^\n]*\n([\s\S]*?)```/.exec(t); if (m) t = m[1]; load(t.replace(/\r\n?/g, '\n'), 'Opened ' + f.name + '.'); }
    wrap.addEventListener('dragover', (e) => { if (Array.from(e.dataTransfer.types).indexOf('Files') >= 0) { e.preventDefault(); wrap.classList.add('is-drop'); } });
    wrap.addEventListener('dragleave', (e) => { if (!wrap.contains(e.relatedTarget)) wrap.classList.remove('is-drop'); });
    wrap.addEventListener('drop', (e) => { wrap.classList.remove('is-drop'); const f = e.dataTransfer.files[0]; if (f) { e.preventDefault(); open(f); } });
    async function copy(text, done) { try { await navigator.clipboard.writeText(text); say(done); } catch (e) { ta.focus(); ta.select(); say('Your browser did not allow copying. The text is selected: press Ctrl+C.'); } }

    function dialog(title, cls) {
      wrap.querySelectorAll('dialog').forEach((x) => x.remove()); const d = el('dialog', 'at-dialog ' + (cls || '')), head = el('div', 'at-dhead'), h = el('h2', null, title), x = A.button('Close', 'btn-ghost', () => d.close()); h.id = id(); d.setAttribute('aria-labelledby', h.id);
      head.append(h, x); d.append(head); d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); d.addEventListener('close', () => d.remove()); wrap.append(d); return d;
    }
    function templates() {
      const d = dialog('Start from a template', 'at-wide'), g = el('div', 'at-cards');
      cfg.templates().forEach((t) => { const b = el('button', 'at-card'); b.type = 'button'; const c = el('canvas'); c.setAttribute('aria-hidden', 'true'); b.append(c, el('span', 'at-kicker', t.group), el('strong', null, t.name), el('small', null, t.blurb)); b.addEventListener('click', () => { d.close(); load(t.text, 'Template “' + t.name + '” is open.'); }); g.append(b); thumb(c, t); });
      d.append(g); d.showModal();
    }
    function thumb(c, t) {
      const W = 460, H = 270; c.width = W; c.height = H; const s = Object.assign({}, S, { mode: 'flow', title: '', subtitle: '', meta: '' });
      setTimeout(() => { const sc = cfg.scene(cfg.read(t.text, s), s); sc.title = ''; const x = c.getContext('2d'), k = Math.min(W / (sc.bounds.w + 50), H / (sc.bounds.h + 50), 1.6); x.scale(k, k); K.drawFrame(K.canvasPainter(x), Object.assign({}, sc, { subtitle: '', meta: '' }), 0, W / k, H / k, { still: true }); }, 0);
    }
    function cheat() {
      const d = dialog('Cheat sheet', 'at-wide'); d.append(el('p', 'field-hint', cfg.cheatIntro));
      const g = el('div', 'at-cheats'); cfg.cheats.forEach(([title, rows]) => { const s = el('section'); s.append(el('h3', null, title)); const dl = el('dl'); rows.forEach(([code, what]) => { const dt = el('dt'); dt.append(el('code', null, code)); dl.append(dt, el('dd', null, what)); }); s.append(dl); g.append(s); }); d.append(g); d.showModal();
    }

    /* ---- the bar, full screen, export ---- */
    const share = tool('Share link', async () => { try { const s = Object.assign({}, S, { statuses: scene && scene.key ? JSON.stringify(K.keyFrom(S.statuses)) : '' }), url = await K.shareLink(cfg.kind, s); await copy(url, 'Link copied. The diagram is inside the link itself: anyone who has it can read it.' + (url.length > 8000 ? ' It is a long one, and some chat apps cut long links.' : '')); } catch (e) { say('The link could not be made: ' + e.message); } }, 'Copy a link that holds this diagram');
    const present = tool('Present', () => { if (!scene.items.length) return say('There is nothing to present yet.'); player.pause(); K.present(scene, {}); }, 'Full screen, one step at a time');
    const full = tool('Full screen', () => setFull(!wrap.classList.contains('at-full'))), exp = A.button('Export', 'btn-primary at-btn', () => { if (wrap.classList.contains('at-full')) { sheet.classList.toggle('is-open'); if (sheet.classList.contains('is-open')) sheet.querySelector('input:checked, button').focus(); } else { sheet.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }); const r = sheet.querySelector('input:checked'); if (r) r.focus({ preventScroll: true }); } });
    full.setAttribute('aria-pressed', 'false');
    let gap = null;
    function setFull(on) {
      if (on === wrap.classList.contains('at-full')) return; wrap.classList.toggle('at-full', on); full.textContent = on ? 'Leave full screen' : 'Full screen'; full.setAttribute('aria-pressed', String(on)); document.documentElement.classList.toggle('at-lock', on); sheet.classList.remove('is-open');
      /* moved to the end of the page: a parent with a transform would hold a fixed box back */
      if (on) { gap = document.createComment('tool'); wrap.replaceWith(gap); document.body.append(wrap); } else if (gap) { gap.replaceWith(wrap); gap = null; }
      full.focus({ preventScroll: true }); slide();
    }
    document.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || !wrap.classList.contains('at-full') || document.querySelector('.ax-present, dialog[open]')) return; if (sheet.classList.contains('is-open')) { sheet.classList.remove('is-open'); exp.focus(); } else setFull(false); });
    bar.append(tool('Templates', templates), tool('New', () => load('', 'A clean page.'), 'Clear the text'), tool('Open', () => file.click(), 'Open a text or Mermaid file, or drop one here'), tool('Copy text', () => copy(ta.value, 'Text copied.')));
    if (K.shareLink) bar.append(share); if (cfg.actions) cfg.actions(ui).forEach((b) => bar.append(b)); const end = el('div', 'at-end'); if (K.present) end.append(present); end.append(full, exp); bar.append(end);
    const sheet = el('div', 'at-export');
    if (K.exportPanel) { const o = { getScene: () => scene, getName: () => (scene && scene.title) || cfg.fileName, getText: () => ta.value, textExt: cfg.ext, kind: cfg.exportKind }; if (cfg.doc) o.getDoc = () => cfg.doc(scene, read); panel = K.exportPanel(o); const x = A.button('Close', 'btn-ghost at-xclose', () => { sheet.classList.remove('is-open'); exp.focus(); }); sheet.append(x, panel); } else exp.hidden = true;

    left.append(lab, quick, ed, probs, hint); main.append(left, right); right.append(set); wrap.append(bar, live, main, sheet, file); io.append(wrap);
    ta.value = S.text; caretLine = 0;
    const ready = K.ready().then(async () => { const got = K.readLink ? await K.readLink(cfg.kind) : null; if (got && typeof got.text === 'string') { const mine = S.text, keepMine = saved && saved.text; ['theme', 'brand', 'mode', 'secs', 'caption', 'camera', 'statuses'].concat(cfg.shared).forEach((k) => { if (got[k] !== undefined && typeof got[k] !== 'object') S[k] = got[k]; }); if (!K.THEMES[S.theme]) S.theme = 'boardroom'; refill(); ta.value = got.text.slice(0, 200000); rebuild(); if (keepMine) say('This diagram came with the link.', 'Open my own text instead', () => load(mine, 'Your text is back.')); else say('This diagram came with the link.'); } else rebuild(); });
    /* a link brings its own settings: show them in the controls */
    function refill() { set.querySelectorAll('[data-key]').forEach((c) => { const v = S[c.dataset.key]; if (c.type === 'checkbox') c.checked = !!v; else c.value = v === undefined || v === null ? '' : v; }); }
    root.atTool = { S, load, rebuild, setFull, ready, get scene() { return scene; }, get read() { return read; }, get player() { return player; }, get marks() { return marks; }, ta };
    return root.atTool;
  };
})();
