/**
 * Animated Diagram Studio (/architecture/diagram-studio/): the drag-and-drop
 * editor on top of ArchKit (engine/arch-core.js).
 *
 * The document is the plain object K.normalise() describes. Everything that
 * changes it goes through change(), which keeps the undo list; touched()
 * drops what was derived from it (routes, scenes, the two baked layers) and
 * the next animation frame draws it again.
 *
 * The canvas shows two baked layers (lines below, boxes and labels above)
 * with the moving dots painted between them, so an idle diagram costs two
 * image copies and the dots, however large it is. Playing a story paints
 * K.paintScene() directly, the function every export uses.
 */
(function () {
  'use strict';
  const K = window.ArchKit, A = window.AIImg;
  if (!K || !A) return;
  const { el, clamp } = A;
  const SAVE = '1234tools-arch-studio-v1', HANDOFF = '1234tools-arch-handoff-v1', PREF = '1234tools-arch-studio-ui';
  const NS = 'http://www.w3.org/2000/svg';
  const GRID = 10, MINZ = 0.1, MAXZ = 4;
  const SIDES = ['r', 'b', 'l', 't'], DIRV = { l: [-1, 0], r: [1, 0], t: [0, -1], b: [0, 1] }, OPP = { l: 'r', r: 'l', t: 'b', b: 't' };
  const SIDE_NAME = { l: 'left', r: 'right', t: 'top', b: 'bottom' };
  const HANDLES = [['nw', 0, 0], ['n', 0.5, 0], ['ne', 1, 0], ['e', 1, 0.5], ['se', 1, 1], ['s', 0.5, 1], ['sw', 0, 1], ['w', 0, 0.5]];
  const CURSOR = { nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize', n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize' };
  const BADGES = [['New', 3], ['Changed', 4], ['Retired', 8], ['At risk', 6]];
  const NEWBOX = 'New box';

  /* the studio's own buttons; 24 × 24, stroked like the icons in boxes */
  const I = {
    plus: 'M12 5v14M5 12h14', template: 'M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z', open: 'M3 7.5V18a1.5 1.5 0 0 0 1.5 1.5h15A1.5 1.5 0 0 0 21 18V9a1.5 1.5 0 0 0-1.5-1.5H12L10 5H4.5A1.5 1.5 0 0 0 3 6.5z',
    undo: 'M8 5L4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11h-4', redo: 'M16 5l4 4-4 4M20 9H10a5.5 5.5 0 0 0 0 11h4', tidy: 'M3 4h6v5H3zM15 4h6v5h-6zM15 15h6v5h-6zM9 6.5h6M12 6.5v11h3', present: 'M3 4h18v12H3zM12 16v4M8 20h8M10.5 7.5l4 2.5-4 2.5z',
    share: 'M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7L12 7M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7L12 17', exportt: 'M12 4v11M7.5 10.5L12 15l4.5-4.5M4 19.5h16', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', small: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
    help: 'M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 17.5h.01', more: 'M5 12h.01M12 12h.01M19 12h.01', box: 'M5 6.5h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z', icons: 'M12 3.5l8 4.5v8l-8 4.5L4 16V8zM4 8l8 4.5L20 8M12 12.5v8', group: 'M4 8V5a1 1 0 0 1 1-1h3M11 4h2M16 4h3a1 1 0 0 1 1 1v3M20 11v2M20 16v3a1 1 0 0 1-1 1h-3M13 20h-2M8 20H5a1 1 0 0 1-1-1v-3M4 13v-2M8.5 9.5h7v5h-7z',
    text: 'M5 7V5h14v2M12 5v14M9 19h6', outline: 'M4 6h.01M8 6h12M4 12h.01M8 12h12M4 18h.01M8 18h12', play: 'M7.5 5l11 7-11 7z', pause: 'M8 5v14M16 5v14', gear: K.iconPath('gear') || '', close: 'M6 6l12 12M18 6L6 18', trash: 'M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13', copy: 'M8 8h11v12H8zM5 16V4h11', edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
    left: 'M14.5 6l-6 6 6 6', right: 'M9.5 6l6 6-6 6', down: 'M6 9.5l6 6 6-6', wand: 'M4 20L15 9M17.5 3v4M15.5 5h4M20 11v3M18.5 12.5h3M11 3.5v3M9.5 5h3', check: 'M5 12.5l4.5 4.5L19 7', search: 'M10.5 4.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 15l5 5', swap: 'M7 4L3.5 7.5 7 11M3.5 7.5H20M17 13l3.5 3.5L17 20M20.5 16.5H4', style: 'M12 3.5a8.5 8.5 0 1 0 0 17c1.5 0 2-1 1.5-2.2-.6-1.5.3-2.8 2-2.8H18a2.5 2.5 0 0 0 2.5-2.5c0-5.3-3.8-9.5-8.5-9.5zM8 11h.01M11 7.5h.01M15.5 9h.01', next: 'M3 8h7v8H3zM10 12h7M14.5 9l3 3-3 3M21 7v10',
    grid: 'M4 4h16v16H4zM4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16', fit: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M9 9h6v6H9z', minus: 'M5 12h14', film: 'M4 5h16v14H4zM8 5v14M16 5v14M4 9.5h4M4 14.5h4M16 9.5h4M16 14.5h4', multi: 'M4 4h10v10H4zM10 18v2h10V10h-2',
    al: 'M4 4v16M8 7h11v3H8zM8 14h7v3H8z', ac: 'M12 4v16M5.5 7h13v3h-13zM8 14h8v3H8z', ar: 'M20 4v16M5 7h11v3H5zM9 14h7v3H9z', at: 'M4 4h16M7 8h3v11H7zM14 8h3v7h-3z', am: 'M4 12h16M7 5.5h3v13H7zM14 8h3v8h-3z', ab: 'M4 20h16M7 5h3v11H7zM14 9h3v7h-3z', dh: 'M4 4v16M20 4v16M9 8h6v8H9z', dv: 'M4 4h16M4 20h16M8 9h8v6H8z'
  };
  function svg(d, size, w) {
    const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size || 18); s.setAttribute('height', size || 18); s.setAttribute('aria-hidden', 'true');
    s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', w || 1.7); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
    p.setAttribute('d', d); s.appendChild(p); return s;
  }
  /** A button with an icon; the label is always there for screen readers. */
  function ib(icon, label, cls, fn, opt) {
    const b = el('button', 'ad-b ' + (cls || '')); b.type = 'button'; b.title = (opt && opt.title) || label;
    if (icon) b.appendChild(svg(I[icon] || icon));
    const s = el('span', 'ad-bl', label); b.appendChild(s);
    if (fn) b.addEventListener('click', fn);
    return b;
  }
  const ICON_NAMES = { pos: 'Point of sale', api: 'API', ai: 'AI', cdn: 'CDN', balancer: 'Load balancer', bucket: 'File storage', chip: 'Machine learning', vector: 'Vector index', globe: 'Internet', shield: 'Security', approve: 'Approval', handshake: 'Partner', branch: 'Version', sync: 'Sync', gateway: 'Gateway', money: 'Money', key: 'Identity', monitor: 'Monitoring', bell: 'Notification', stream: 'Event stream', gear: 'Processing', user: 'User', users: 'Team', browser: 'Web app', mobile: 'Mobile app' };
  const iconName = (k) => ICON_NAMES[k] || k.charAt(0).toUpperCase() + k.slice(1);
  const SHAPE_WORDS = { round: 'box rectangle service system', rect: 'box rectangle', diamond: 'decision if choice gateway', cylinder: 'database store db', queue: 'queue bus topic', actor: 'person user customer actor role', cube: 'node server deployment', cloud: 'cloud internet', note: 'note comment', start: 'start begin bpmn', end: 'end finish bpmn', gateway: 'bpmn xor exclusive', gatewayp: 'bpmn and parallel', event: 'timer bpmn wait', chevron: 'stage phase value chain capability', data: 'input output parallelogram', sub: 'process subprocess', component: 'uml component module', icon: 'icon label', pill: 'terminal start end' };
  const DEFAULT_NAMES = new Set([NEWBOX, 'Text', 'Area', 'Container'].concat(Object.values(K.SHAPES).map((s) => s.name), Object.values(K.GROUPS).map((s) => s.name)));

  const copyDoc = (d) => Object.assign({}, d, { nodes: d.nodes.map((n) => Object.assign({}, n)), edges: d.edges.map((e) => Object.assign({}, e)), steps: d.steps.map((s) => Object.assign({}, s, { items: s.items.slice() })), anim: Object.assign({}, d.anim) });
  const hit1 = (b, x, y, p) => x >= b.x - p && x <= b.x + b.w + p && y >= b.y - p && y <= b.y + b.h + p;
  const mid = (b) => [b.x + b.w / 2, b.y + b.h / 2];
  const first = (s) => String(s || '').split('\n')[0];
  const many = (n, one, more) => n + ' ' + (n === 1 ? one : more || one + 's');

  /* Shown until engine/arch-templates.js offers something better. */
  const SAMPLE = () => ({ title: 'Online order: how it flows', subtitle: 'Container view', dir: 'LR', theme: 'boardroom', nodes: [
    { id: 'g', type: 'group', shape: 'zone', x: 240, y: 0, w: 760, h: 330, text: 'Private cloud', color: 1 },
    { id: 'u', x: 40, y: 100, shape: 'actor', text: 'Shopper', color: 8 }, { id: 'w', x: 290, y: 120, text: 'Web app', sub: 'React', icon: 'browser', color: 1, parent: 'g' },
    { id: 'a', x: 550, y: 120, text: 'API gateway', sub: 'REST, OAuth 2', icon: 'gateway', color: 2, parent: 'g' }, { id: 'o', x: 810, y: 50, text: 'Orders', sub: 'Java', icon: 'container', color: 3, parent: 'g' },
    { id: 'p', x: 810, y: 200, text: 'Payments', sub: 'Card and wallet', icon: 'card', color: 5, fill: 'solid', parent: 'g' }, { id: 'd', x: 1110, y: 40, shape: 'cylinder', text: 'Orders DB', color: 7 }, { id: 'b', x: 1100, y: 200, text: 'Bank', sub: 'Acquirer', icon: 'bank', color: 4 }],
  edges: [{ from: 'u', to: 'w', text: 'Browses' }, { from: 'w', to: 'a', text: 'HTTPS' }, { from: 'a', to: 'o', text: 'Places order' }, { from: 'a', to: 'p', text: 'Pays' }, { from: 'o', to: 'd', text: 'Saves' }, { from: 'p', to: 'b', text: 'Authorises', flow: 'packet' }] });

  /** At most 256 px, as a data: address small enough to keep in the file. */
  async function smallPicture(file) {
    const url = URL.createObjectURL(file);
    try {
      const im = new Image(); im.src = url; await im.decode();
      const w = im.naturalWidth || 256, h = im.naturalHeight || 256, s = Math.min(1, 256 / Math.max(w, h)), c = el('canvas');
      c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      let d = c.toDataURL('image/png'); if (d.length > 60000) { const q = c.toDataURL('image/webp', 0.88); if (q.length < d.length) d = q; }
      return { src: d, w: c.width, h: c.height };
    } finally { URL.revokeObjectURL(url); }
  }

  function mount(root) {
    const io = root.querySelector('.tool-io') || root;
    const RM = window.matchMedia('(prefers-reduced-motion: reduce)');
    const load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
    const store = (k, v) => { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); return true; } catch (e) { return false; } };
    const prefs = load(PREF) || {};
    const S = {
      doc: K.blank(), sel: new Set(), hist: [], fut: [], key: null, keyAt: 0,
      x: 0, y: 0, s: 1, W: 0, H: 0, dpr: 1, fitted: true, tw: null,
      hover: null, over: null, drag: null, edit: null, guides: [], multi: false, space: false,
      motion: !RM.matches, playing: false, preview: false, t: 0, ft: 0, step: null, insp: 'sel',
      grid: prefs.grid !== false, snap: prefs.snap !== false, panel: 'shapes', low: 0, open: false, sheet: null, size: '', full: false,
      need: true, stale: true, seen: true, cost: 0
    };
    const ui = {};
    const node = (id) => S.doc.nodes.find((n) => n.id === id), edge = (id) => S.doc.edges.find((e) => e.id === id);
    const thing = (id) => node(id) || edge(id);
    const selNodes = () => S.doc.nodes.filter((n) => S.sel.has(n.id)), selEdges = () => S.doc.edges.filter((e) => S.sel.has(e.id));
    const only = () => (S.sel.size === 1 ? thing(S.sel.values().next().value) : null);
    const isEdge = (o) => !!o && o.from !== undefined;
    const theme = () => K.theme(S.doc.theme, S.doc.brand);
    const nameOf = (o) => (!o ? '' : isEdge(o) ? (nameOf(node(o.from)) + ' → ' + nameOf(node(o.to))) : first(o.text) || (o.type === 'group' ? 'Container' : o.icon ? iconName(o.icon) : 'Box without a name'));
    const draw = () => { S.need = true; };
    const moved = () => { S.need = S.stale = true; };

    /* ---------------------------------------------------------------- */
    /* changing the document                                            */
    /* ---------------------------------------------------------------- */
    function remember(before) { S.hist.push(before); if (S.hist.length > 150) S.hist.shift(); S.fut.length = 0; buttons(); }
    /** Run fn(doc) as one undoable change; changes with the same key close together are one step. */
    function change(key, fn) {
      const now = performance.now();
      if (!(key && key === S.key && now - S.keyAt < 1200)) remember(copyDoc(S.doc));
      S.key = key; S.keyAt = now;
      fn(S.doc); touched();
    }
    let saveT = 0, outT = 0;
    function touched() {
      S.geo = S.scene = S.play = null; moved(); ui.empty.hidden = S.doc.nodes.length > 0;
      clearTimeout(saveT); saveT = setTimeout(save, 500);
      clearTimeout(outT); outT = setTimeout(() => { if (S.panel === 'outline') outline(); }, 300);
    }
    function save() {
      clearTimeout(saveT); saveT = 0;
      const ok = store(SAVE, S.doc);
      if (!ok && !S.full1) { S.full1 = true; say('This browser’s storage is full, so the drawing is not being kept. Use Export to save it as a file.', 'bad'); }
      if (ok) S.full1 = false;
      ui.kept.textContent = ok ? 'Kept in this browser' : 'Not kept: storage is full';
      ui.kept.classList.toggle('is-bad', !ok);
    }
    function travel(from, to) {
      if (!from.length) return; closeEdit(false); stopPlay();
      to.push(copyDoc(S.doc)); S.doc = from.pop(); S.key = null;
      S.sel = new Set(Array.from(S.sel).filter((id) => thing(id)));
      if (S.step && !S.doc.steps.some((s) => s.id === S.step)) S.step = null;
      touched(); buttons(); story(); inspector();
    }
    const undo = () => travel(S.hist, S.fut), redo = () => travel(S.fut, S.hist);
    function buttons() { if (ui.undo) { ui.undo.disabled = !S.hist.length; ui.redo.disabled = !S.fut.length; } }
    function say(msg, kind) {
      ui.toast.textContent = msg; ui.toast.className = 'ad-toast is-on' + (kind ? ' is-' + kind : '');
      clearTimeout(say.t); say.t = setTimeout(() => { ui.toast.className = 'ad-toast'; }, kind === 'bad' ? 7000 : 3600);
    }
    /** Replace the drawing (template, file, link); the old one is one Undo away. */
    function loadDoc(raw, msg) {
      closeEdit(false); stopPlay();
      const d = K.normalise(raw); d.nodes.forEach((n) => K.fit(n));
      if (d.anim.mode !== 'flow' && !d.steps.length) d.steps = K.autoSteps(d);
      change(null, () => { S.doc = d; }); S.sel.clear(); S.step = null; S.hover = null; S.t = 0; S.titleAt = null;
      fit(false); story(); inspector(); if (msg) say(msg);
    }

    /* ---------------------------------------------------------------- */
    /* what is derived from it                                          */
    /* ---------------------------------------------------------------- */
    function geo() {
      if (!S.geo) { const t = performance.now(); S.geo = K.route(S.doc); S.cost = performance.now() - t; }
      return S.geo;
    }
    /* while words are being typed over a box, the box is drawn without them */
    function viewDoc() {
      const d = S.doc, o = Object.assign({}, d, { anim: Object.assign({}, d.anim, { mode: 'flow' }) }), ed = S.edit;
      if (ed && ed.id !== '#title') {
        o.nodes = d.nodes.map((n) => (n.id === ed.id ? Object.assign({}, n, { text: n.type === 'node' || n.type === 'text' ? ' ' : '', sub: '', h: ed.h || n.h }) : n));
        o.edges = d.edges.map((e) => (e.id === ed.id ? Object.assign({}, e, { text: '' }) : e));
      }
      return o;
    }
    const scene = () => S.scene || (S.scene = K.diagramScene(viewDoc(), geo()));
    const playScene = () => S.play || (S.play = K.diagramScene(S.doc, geo()));
    const flowMode = () => playScene().mode === 'flow';
    const toWorld = (px, py) => [(px - S.x) / S.s, (py - S.y) / S.s];
    const toScreen = (x, y) => [x * S.s + S.x, y * S.s + S.y];
    function titleBox() {
      const d = S.doc;
      if (!S.titleAt || !S.drag) { const b = scene().bounds; S.titleAt = { x: b.x, y: b.y, w: Math.max(b.w, 460) }; }
      const a = S.titleAt, L = d.title ? K.wrap(d.title, a.w, 28, 700, true) : [], M = d.title && d.subtitle ? K.wrap(d.subtitle, a.w, 16, 400) : [];
      const h = L.length ? L.length * 36 + M.length * 22 : 30;
      return { x: a.x, y: a.y - h - 26, w: a.w, h, L, M };
    }
    /* the key to impacts, under the drawing: [what to paint, x, y], or null */
    function keyAt() { const sc = scene(), b = sc.bounds, L = K.legend(sc, Math.max(b.w, 560)); return L && { L, x: b.x, y: b.y + b.h + 28 }; }
    function paintKey(p) { const k = keyAt(); if (k) k.L.draw(p, k.x, k.y); }
    function everything() { const b = scene().bounds, t = titleBox(), k = keyAt(); return S.doc.nodes.length ? K.union([b, { x: t.x, y: t.y, w: Math.min(t.w, b.w), h: t.h }].concat(k ? [{ x: k.x, y: k.y, w: k.L.w, h: k.L.h }] : [])) : { x: 0, y: 0, w: 700, h: 400 }; }

    /* ---------------------------------------------------------------- */
    /* view                                                             */
    /* ---------------------------------------------------------------- */
    /* low: what covers the foot of the canvas (a caption, or a sheet on a phone) */
    function frameOf(b, low) {
      low = (low || 0) + (S.low || (S.size === 's' ? 44 : 0)); const p = S.W < 560 ? 14 : S.W < 900 ? 22 : 40, s = clamp(Math.min((S.W - 2 * p) / Math.max(1, b.w), (S.H - 2 * p - low) / Math.max(1, b.h)), MINZ, 1.25);
      return { x: S.W / 2 - (b.x + b.w / 2) * s, y: (S.H - low) / 2 - (b.y + b.h / 2) * s, s };
    }
    function go(v, smooth) {
      if (smooth && !RM.matches && S.W) S.tw = { a: { x: S.x, y: S.y, s: S.s }, b: v, t: performance.now() };
      else { S.tw = null; S.x = v.x; S.y = v.y; S.s = v.s; }
      moved(); zoomLabel();
    }
    function fit(smooth) { if (S.W) go(frameOf(everything()), smooth); S.fitted = true; }
    function zoomAt(px, py, s) { s = clamp(s, MINZ, MAXZ); const k = s / S.s; S.x = px - (px - S.x) * k; S.y = py - (py - S.y) * k; S.s = s; S.tw = null; S.fitted = false; placeEdit(); moved(); zoomLabel(); }
    function pan(dx, dy) { S.x += dx; S.y += dy; S.tw = null; S.fitted = false; placeEdit(); moved(); }
    function zoomLabel() { ui.zoom.textContent = Math.round((S.tw ? S.tw.b.s : S.s) * 100) + '%'; }
    function boxOf(o) { if (isEdge(o)) { const it = scene().byId.get(o.id); return it ? it.box : { x: 0, y: 0, w: 1, h: 1 }; } return K.nodeBox(o); }
    /** Bring things into the middle of the view, without zooming in on them. */
    function reveal(ids) {
      const l = ids.map(thing).filter(Boolean).map(boxOf); if (!l.length) return;
      const b = K.union(l), s = Math.min(S.s, (S.W - 80) / Math.max(1, b.w), (S.H - 80) / Math.max(1, b.h)), z = clamp(Math.max(s, Math.min(0.7, (S.W - 80) / Math.max(1, b.w))), MINZ, MAXZ);
      go({ x: S.W / 2 - (b.x + b.w / 2) * z, y: (S.H - S.low) / 2 - (b.y + b.h / 2) * z, s: z }, true); S.fitted = false;
    }
    function resize() {
      const r = ui.stage.getBoundingClientRect(), W = Math.round(r.width), H = Math.round(r.height), dpr = clamp(window.devicePixelRatio || 1, 1, 3);
      if (!W || !H || (W === S.W && H === S.H && dpr === S.dpr)) return;
      const c = S.W ? toWorld(S.W / 2, S.H / 2) : null;
      S.W = W; S.H = H; S.dpr = dpr; ui.canvas.width = W * dpr; ui.canvas.height = H * dpr;
      if (S.fitted || !c) fit(false); else { S.x = W / 2 - c[0] * S.s; S.y = H / 2 - c[1] * S.s; }
      placeEdit(); moved();
    }

    /* ---------------------------------------------------------------- */
    /* painting                                                         */
    /* ---------------------------------------------------------------- */
    const L1 = el('canvas'), L2 = el('canvas');
    const worldTf = (c) => c.setTransform(S.dpr * S.s, 0, 0, S.dpr * S.s, S.dpr * S.x, S.dpr * S.y);
    function backdrop(c, th, grid) {
      c.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); c.fillStyle = th.bg; c.fillRect(0, 0, S.W, S.H);
      if (!grid) return;
      let g = (th.grid ? 24 : 20) * S.s; while (g < 13) g *= 2; const ox = ((S.x % g) + g) % g, oy = ((S.y % g) + g) % g;
      c.fillStyle = th.grid || K.mix(th.bg, th.ink, th.dark ? 0.2 : 0.17);
      if (th.grid) { for (let x = ox; x < S.W; x += g) c.fillRect(Math.round(x), 0, 1, S.H); for (let y = oy; y < S.H; y += g) c.fillRect(0, Math.round(y), S.W, 1); return; }
      const r = S.s > 1.4 ? 2 : 1.4; for (let x = ox; x < S.W; x += g) for (let y = oy; y < S.H; y += g) c.fillRect(x - r / 2, y - r / 2, r, r);
    }
    function paintTitle(p, th, ghost) {
      if (S.edit && S.edit.id === '#title') return;
      const t = titleBox(); let y = t.y;
      if (!t.L.length) { if (ghost && S.doc.nodes.length) p.text('Double-click to add a title', t.x, y + 16, { size: 20, weight: 600, head: true, align: 'left', fill: K.mix(th.bg, th.ink, 0.42) }); return; }
      for (const l of t.L) { p.text(l, t.x, y + 16, { size: 28, weight: 700, head: true, align: 'left', fill: th.ink }); y += 36; }
      for (const l of t.M) { p.text(l, t.x, y + 10, { size: 16, align: 'left', fill: th.muted }); y += 22; }
    }
    function bake() {
      const sc = scene(), th = sc.theme, w = S.W * S.dpr, h = S.H * S.dpr, groups = new Set(S.doc.nodes.filter((n) => n.type === 'group').map((n) => n.id));
      for (const c of [L1, L2]) if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      const a = L1.getContext('2d'), b = L2.getContext('2d');
      backdrop(a, th, S.grid); worldTf(a); b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, w, h); worldTf(b);
      const pa = K.canvasPainter(a), pb = K.canvasPainter(b), x0 = -S.x / S.s - 20, y0 = -S.y / S.s - 20, x1 = x0 + S.W / S.s + 40, y1 = y0 + S.H / S.s + 40;
      paintTitle(pa, th, !S.drag); paintKey(pa);
      for (const it of sc.items) {
        const o = it.box; if (!it.edge && (o.x > x1 || o.y > y1 || o.x + o.w < x0 || o.y + o.h < y0)) continue;
        it.draw(it.edge || groups.has(it.id) ? pa : pb, 1);
        if (it.over) it.over(pb, 1);
      }
      S.stale = false;
    }
    function paint() {
      const c = ui.ctx, th = theme();
      if (S.playing || S.preview) {
        const sc = playScene(); backdrop(c, th, S.grid && !S.playing); worldTf(c);
        const p = K.canvasPainter(c); paintTitle(p, th, false); paintKey(p); K.paintScene(p, sc, S.t, sc.mode === 'flow' ? S.ft % sc.dur : S.t);
      } else {
        if (S.stale) bake();
        c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(L1, 0, 0); worldTf(c);
        const sc = scene(), p = K.canvasPainter(c); for (const it of sc.items) if (it.fl) p.flow(it.fl, S.ft % sc.dur);
        c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(L2, 0, 0);
      }
      if (!S.playing) overlay(c, th);
      S.need = false;
    }
    /* selection, handles and guides, in screen pixels */
    function overlay(c, th) {
      const ac = th.accent, p = K.canvasPainter(c), D = S.drag, coarse = S.coarse;
      c.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); c.lineJoin = 'round';
      const rect = (b, pad, w, dash, fill) => { const [x, y] = toScreen(b.x, b.y); c.beginPath(); c.roundRect ? c.roundRect(x - pad, y - pad, b.w * S.s + 2 * pad, b.h * S.s + 2 * pad, 6) : c.rect(x - pad, y - pad, b.w * S.s + 2 * pad, b.h * S.s + 2 * pad); if (fill) { c.fillStyle = fill; c.fill(); } c.setLineDash(dash || []); c.lineWidth = w; c.strokeStyle = ac; c.stroke(); c.setLineDash([]); };
      const dot = (x, y, r, on) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = on ? ac : th.bg; c.fill(); c.lineWidth = 1.6; c.strokeStyle = ac; c.stroke(); };
      const ed = S.edit && S.edit.id;
      for (const id of [S.hover].concat(Array.from(S.sel))) {
        const o = id && thing(id); if (!o || !isEdge(o)) continue; const g = geo().get(id); if (!g) continue;
        const on = S.sel.has(id); worldTf(c); p.path(g.d, { stroke: ac + (on ? '55' : '2e'), width: (o.width || 2) + 8 / S.s }); c.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
        if (on && S.sel.size === 1 && !(D && D.type === 'end')) for (const q of [g.pts[0], g.pts[g.pts.length - 1]]) { const [x, y] = toScreen(q[0], q[1]); dot(x, y, coarse ? 8 : 5.5); }
      }
      const hv = S.hover && node(S.hover); if (hv && !S.sel.has(hv.id) && !D) rect(hv, 3, 1.4);
      const N = selNodes(), one = S.sel.size === 1 ? N[0] : null;
      for (const n of N) rect(n.id === ed && S.edit.h ? Object.assign({}, n, { h: S.edit.h }) : n, 4, one ? 1.6 : 1.3);
      if (N.length > 1 && !S.preview && !(D && D.moved)) rect(K.union(N), 11, 1, [5, 4]);
      if (one && !D && !ed && !S.preview) for (const h of sizeHandles(one)) { c.beginPath(); c.rect(h.x - 4, h.y - 4, 8, 8); c.fillStyle = th.bg; c.fill(); c.lineWidth = 1.5; c.strokeStyle = ac; c.stroke(); }
      if (!D && !ed && !S.preview) for (const n of linkers()) for (const h of linkHandles(n)) {
        const on = S.over && S.over.kind === 'link' && S.over.id === n.id && S.over.side === h.side, r = on ? 10 : coarse ? 9 : 6.5; dot(h.x, h.y, r, on);
        const v = DIRV[h.side], k = on ? 4 : 2.8; c.beginPath(); c.moveTo(h.x - v[0] * k - v[1] * k, h.y - v[1] * k - v[0] * k); c.lineTo(h.x + v[0] * k * 0.8, h.y + v[1] * k * 0.8); c.lineTo(h.x - v[0] * k + v[1] * k, h.y - v[1] * k + v[0] * k); c.lineWidth = 1.7; c.lineCap = 'round'; c.strokeStyle = on ? K.inkOn(ac) : ac; c.stroke();
      }
      if (D && (D.type === 'link' || D.type === 'end') && D.moved) {
        const t = D.target && node(D.target), pv = linkPreview(); if (pv) { worldTf(c); K.drawEdge(p, pv.e, pv.g, th, 1); c.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); }
        if (t) { rect(t, 5, 2.5, null, ac + '1c'); for (const s of SIDES) { const q = K.portOn(t, s, 0.5), [x, y] = toScreen(q[0], q[1]); dot(x, y, D.tside === s ? 8 : 4.5, D.tside === s); } }
        else if (D.type === 'link') { const q = ghostBox(D); rect(q, 0, 1.6, [6, 4], ac + '14'); }
      }
      if (D && D.into && D.moved) { const g = node(D.into); if (g) rect(g, 2, 2.5, null, ac + '14'); }
      if (D && D.type === 'marquee' && D.moved) { const x = Math.min(D.px, D.qx), y = Math.min(D.py, D.qy); c.fillStyle = ac + '1a'; c.fillRect(x, y, Math.abs(D.qx - D.px), Math.abs(D.qy - D.py)); c.strokeStyle = ac; c.lineWidth = 1; c.strokeRect(x + 0.5, y + 0.5, Math.abs(D.qx - D.px), Math.abs(D.qy - D.py)); }
      c.strokeStyle = th.dark ? '#ff7ab8' : '#e0257f'; c.lineWidth = 1;
      for (const g of S.guides) { const a = toScreen(g[0], g[1]), b = toScreen(g[2], g[3]); c.beginPath(); c.moveTo(Math.round(a[0]) + 0.5, Math.round(a[1]) + 0.5); c.lineTo(Math.round(b[0]) + 0.5, Math.round(b[1]) + 0.5); c.stroke(); }
    }
    const linkers = () => { const l = [], o = only(); if (o && !isEdge(o) && o.type !== 'text') l.push(o); const h = S.hover && node(S.hover); if (h && h !== o && h.type === 'node' && S.sel.size < 2 && !S.coarse) l.push(h); return l; };
    function linkHandles(n) { const d = S.coarse ? 30 : 21; return SIDES.map((side) => { const q = K.portOn(n, side, 0.5), v = DIRV[side], a = toScreen(q[0], q[1]); return { side, x: a[0] + v[0] * d, y: a[1] + v[1] * d }; }); }
    function sizeHandles(n) { const w = n.w * S.s, h = n.h * S.s, [x, y] = toScreen(n.x, n.y); return HANDLES.filter((k) => (k[0].length === 2) || ((k[1] === 0.5 ? w : h) > 56)).map((k) => ({ id: k[0], x: x - 4 + (w + 8) * k[1], y: y - 4 + (h + 8) * k[2] })); }

    let last = 0;
    function frame(now) {
      if (!ui.canvas.isConnected) return;
      requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
      if (document.hidden || !S.seen || !S.W) return;
      if (S.tw) { const u = K.ease((now - S.tw.t) / 320), a = S.tw.a, b = S.tw.b; for (const k of ['x', 'y', 's']) S[k] = a[k] + (b[k] - a[k]) * u; if (u >= 1) S.tw = null; placeEdit(); moved(); }
      if (S.slide) slide(now);
      if (S.drag && S.drag.moved && S.drag.pan) edgePan(dt);
      const flows = !S.playing && !S.preview && S.doc.anim.mode === 'flow' && S.motion && S.doc.edges.length;
      if (flows) { S.ft += dt; clock(); }
      if (S.playing) { const sc = playScene(); S.t += dt; if (S.t >= sc.dur) S.t %= sc.dur; follow(); clock(); caption(); }
      if (S.need || flows || S.playing) paint();
    }

    /* ---------------------------------------------------------------- */
    /* finding things, and small edits                                  */
    /* ---------------------------------------------------------------- */
    function labelBox(e, g) { if (!e.text) return null; const L = K.wrap(e.text, 190, 12.5, 600), w = Math.max.apply(null, L.map((l) => K.measure(l, 12.5, 600))) + 14, h = L.length * 15.6 + 8; return { x: g.mid.x - w / 2, y: g.mid.y - h / 2, w, h }; }
    function hit(x, y, onlyNodes) {
      const tol = (S.coarse ? 13 : 7) / S.s, N = S.doc.nodes;
      for (let i = N.length - 1; i >= 0; i--) if (N[i].type !== 'group' && hit1(K.nodeBox(N[i]), x, y, 1)) return { o: N[i] };
      if (!onlyNodes) {
        const G = geo(); let best = null, bd = tol;
        for (const e of S.doc.edges) { const g = G.get(e.id); if (!g) continue; const b = labelBox(e, g); if (b && hit1(b, x, y, 2 / S.s)) return { o: e, label: true }; const d = K.distTo(g, x, y); if (d < bd) { bd = d; best = e; } }
        if (best) return { o: best };
      }
      const g = groupAt(x, y, new Set(), onlyNodes ? 0 : tol / 2); return g ? { o: g } : null;
    }
    function groupAt(x, y, not, pad) { let b = null; for (const g of S.doc.nodes) if (g.type === 'group' && !not.has(g.id) && hit1(g, x, y, pad || 0) && (!b || g.w * g.h < b.w * b.h)) b = g; return b; }
    function inside(ids) { const out = new Set(ids); let more = true; while (more) { more = false; for (const n of S.doc.nodes) if (n.parent && out.has(n.parent) && !out.has(n.id)) { out.add(n.id); more = true; } } return out; }
    const tops = (nodes) => { const all = new Set(nodes.map((n) => n.id)); return nodes.filter((n) => { let p = n.parent, k = 0; while (p && k++ < 20) { if (all.has(p)) return false; p = (node(p) || {}).parent; } return true; }); };
    /** The container a box now sits in becomes its parent. */
    function settle(list) {
      for (const n of list) { const own = inside([n.id]), c = mid(n), g = groupAt(c[0], c[1], own); if (g && (n.type !== 'group' || g.w * g.h > n.w * n.h)) n.parent = g.id; else delete n.parent; }
    }
    /** Containers grow so that a new box fits. */
    function grow(n) { let g = n.parent && node(n.parent), c = n, k = 0; while (g && k++ < 20) { const p = 24, top = 44, x = Math.min(g.x, c.x - p), y = Math.min(g.y, c.y - top); g.w = Math.max(g.x + g.w, c.x + c.w + p) - x; g.h = Math.max(g.y + g.h, c.y + c.h + p) - y; g.x = x; g.y = y; c = g; g = g.parent && node(g.parent); } }
    const lap = (a, b, p) => a.x < b.x + b.w + p && b.x < a.x + a.w + p && a.y < b.y + b.h + p && b.y < a.y + a.h + p;
    const busy = (n) => S.doc.nodes.some((o) => o !== n && o.type !== 'group' && lap(n, o, 14));
    const r10 = (v) => Math.round(v / GRID) * GRID;

    function pick(ids, opt) {
      const next = new Set(ids); S.sel = next; if (next.size) S.setOpen = false; if (!(opt && opt.step)) S.insp = 'sel';
      if (S.step && !(opt && opt.step)) stepButtons();
      draw(); inspector(); ctxbar();
      const o = only(); ui.live.textContent = !next.size ? 'Nothing selected' : o ? 'Selected ' + (isEdge(o) ? 'connector ' : o.type === 'group' ? 'container ' : '') + nameOf(o) : many(next.size, 'item') + ' selected';
      ui.outline && ui.outline.querySelectorAll('[data-id]').forEach((b) => b.setAttribute('aria-pressed', String(next.has(b.dataset.id))));
    }
    function make(o) {
      const base = o.type === 'group' ? K.GROUPS[o.shape || 'area'] : o.type === 'text' ? { w: 240, h: 30 } : K.SHAPES[o.shape || 'round'];
      return Object.assign({ id: K.uid(o.type === 'group' ? 'g' : 'n'), type: 'node', shape: o.type === 'text' ? undefined : 'round', x: 0, y: 0, w: base.w, h: base.h, text: '' }, o);
    }
    /** Add from the palette: at a point, joined to the selection, or in the middle of the view. */
    function add(spec, at, opt) {
      showAll(); const o = only(); opt = opt || {};
      if (!at && spec.type !== 'group' && spec.type !== 'text' && o && !isEdge(o) && o.type === 'node') return addNext(o, null, spec);
      const n = make(spec); let wrapIds = null;
      if (!at && n.type === 'group' && selNodes().length > 1) wrapIds = tops(selNodes()).map((x) => x.id);
      const c = at || toWorld(S.W / 2, S.H / 2);
      change(null, (d) => {
        if (wrapIds) { const b = K.union(wrapIds.map(node)); Object.assign(n, { x: b.x - 30, y: b.y - 50, w: b.w + 60, h: b.h + 80 }); const p = node(wrapIds[0]).parent; if (p) n.parent = p; if (/^lane/.test(n.shape)) { if (n.shape === 'lane') { n.x -= 128; n.w += 128; } } d.nodes.unshift(n); wrapIds.forEach((id) => { node(id).parent = n.id; }); }
        else { n.x = r10(c[0] - n.w / 2); n.y = r10(c[1] - n.h / 2); K.fit(n); if (!at && n.type !== 'group') { let k = 0; while (k++ < 60 && busy(n)) { n.x += 20; n.y += 20; } } n.type === 'group' ? d.nodes.unshift(n) : d.nodes.push(n); settle([n]); if (n.type === 'group') settle(d.nodes.filter((x) => x !== n && !x.parent && hit1(n, mid(x)[0], mid(x)[1], 0) && x.w * x.h < n.w * n.h)); }
      });
      pick([n.id]); if (opt.edit) startEdit(n.id, { fresh: true }); return n;
    }
    /** A new box joined to this one, on a side (or along the diagram's direction). */
    function addNext(from, side, spec, opt) {
      showAll(); side = side || (S.doc.dir === 'TB' ? 'b' : 'r');
      const like = from.type === 'node' && /^(round|rect|pill|component|cube|hexagon|sub|chevron)$/.test(from.shape) ? { shape: from.shape } : { shape: 'round' }, look = {};
      if (from.type === 'node') { if (from.color) look.color = from.color; if (from.fill) look.fill = from.fill; }
      const n = make(Object.assign({}, spec ? look : Object.assign(like, look), spec)), v = DIRV[side], c = mid(from), gap = v[0] ? 110 : 80, step = v[0] ? n.h + 30 : n.w + 40;
      n.x = r10(c[0] + v[0] * (from.w / 2 + gap + n.w / 2) - n.w / 2); n.y = v[0] ? c[1] - n.h / 2 : r10(c[1] + v[1] * (from.h / 2 + gap + n.h / 2) - n.h / 2); if (!v[0]) n.x = c[0] - n.w / 2;
      const x0 = n.x, y0 = n.y; for (let k = 1; k < 30 && busy(n); k++) { const m = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * step; n.x = x0 + (v[0] ? 0 : m); n.y = y0 + (v[0] ? m : 0); }
      if (from.type === 'group' ? from.parent : from.parent) n.parent = from.parent;
      const e = { id: K.uid('e'), from: from.id, to: n.id, text: '' };
      change(null, (d) => { K.fit(n); d.nodes.push(n); d.edges.push(e); pinSide(e, 'fs', side); grow(n); });
      pick([n.id]); keepInView(n);
      if (opt && opt.edit) startEdit(n.id, { fresh: true });
      return n;
    }
    /** Pin a connector to a side only where the automatic choice would be another. */
    function pinSide(e, key, side) { if (!side) return; delete e[key]; const g = K.route(Object.assign({}, S.doc, { edges: [e] })).get(e.id); if (g && (key === 'fs' ? g.sa : g.sb) !== side) e[key] = side; }
    function keepInView(n) { const [x, y] = toScreen(n.x, n.y), w = n.w * S.s, h = n.h * S.s, m = 30, dx = x < m ? m - x : x + w > S.W - m ? S.W - m - x - w : 0, H = S.H - S.low, dy = y < m ? m - y : y + h > H - m ? H - m - y - h : 0; if ((dx || dy) && S.fitted) fit(true); else if (dx || dy) { go({ x: S.x + dx, y: S.y + dy, s: S.s }, true); S.fitted = false; } }
    function connect(a, b, fs, ts, more) {
      const e = Object.assign({ id: K.uid('e'), from: a, to: b, text: '' }, more);
      change(null, (d) => { d.edges.push(e); if (a !== b) { pinSide(e, 'fs', fs); pinSide(e, 'ts', ts); } }); pick([e.id]); return e;
    }
    function remove() {
      if (!S.sel.size) return; const ids = S.sel, kept = selNodes().some((n) => n.type === 'group' && S.doc.nodes.some((c) => c.parent === n.id && !ids.has(c.id)));
      change(null, (d) => {
        for (const n of d.nodes) while (n.parent && ids.has(n.parent)) { const p = node(n.parent); if (p && p.parent) n.parent = p.parent; else delete n.parent; }
        d.nodes = d.nodes.filter((n) => !ids.has(n.id)); const left = new Set(d.nodes.map((n) => n.id));
        d.edges = d.edges.filter((e) => !ids.has(e.id) && left.has(e.from) && left.has(e.to)); d.edges.forEach((e) => left.add(e.id));
        d.steps.forEach((s) => { s.items = s.items.filter((i) => left.has(i)); });
      });
      S.hover = null; pick([]); story(); if (kept) say('Container removed. What was in it stays.');
    }
    function payload() { const ids = inside(S.sel), n = S.doc.nodes.filter((x) => ids.has(x.id)); return { app: '1234tools-arch', key: S.doc.key, nodes: n, edges: S.doc.edges.filter((e) => (S.sel.has(e.id) || ids.has(e.id)) && ids.has(e.from) && ids.has(e.to) || (ids.has(e.from) && ids.has(e.to))) }; }
    function insert(raw, at, off) {
      const d = K.normalise(raw), map = new Map(); if (!d.nodes.length) return false;
      d.nodes.forEach((n) => map.set(n.id, K.uid(n.type === 'group' ? 'g' : 'n')));
      const b = K.union(d.nodes), dx = at ? r10(at[0] - b.x - b.w / 2) : off, dy = at ? r10(at[1] - b.y - b.h / 2) : off;
      const same = new Map(raw.nodes.map((n) => [n.id, n.parent]));
      d.nodes.forEach((n) => { const old = n.id; n.id = map.get(old); n.x += dx; n.y += dy; if (n.parent) n.parent = map.get(n.parent); else if (!at && node(same.get(old))) n.parent = same.get(old); K.fit(n); });
      d.edges.forEach((e) => { e.id = K.uid('e'); e.from = map.get(e.from); e.to = map.get(e.to); });
      change(null, (doc) => { if (d.key) { if (!doc.key) doc.key = d.key; else for (const i of d.key.items) if (doc.key.items.length < 12 && !doc.key.items.some((x) => x.id === i.id) && d.nodes.concat(d.edges).some((o) => o.impact === i.id)) doc.key.items.push(i); } doc.nodes = d.nodes.filter((n) => n.type === 'group').concat(doc.nodes, d.nodes.filter((n) => n.type !== 'group')); doc.edges = doc.edges.concat(d.edges); });
      pick(tops(d.nodes).map((n) => n.id)); return true;
    }
    function duplicate() { if (selNodes().length) insert(payload(), null, 30); }
    function nudge(dx, dy) { if (!selNodes().length) return pan(-dx * 4, -dy * 4); change('nudge', () => { const ids = inside(S.sel); S.doc.nodes.forEach((n) => { if (ids.has(n.id)) { n.x += dx; n.y += dy; } }); }); }
    /** One place forward or back among the things it overlaps; all the way when nothing overlaps. */
    function order(dir) {
      const ids = S.sel; if (!selNodes().length) return;
      change(null, (d) => {
        const list = dir > 0 ? d.nodes : d.nodes.slice().reverse(), out = list.slice();
        for (const n of list.filter((x) => ids.has(x.id)).reverse()) { const i = out.indexOf(n); let j = i + 1; while (j < out.length && !(lap(n, out[j], 0) && !ids.has(out[j].id))) j++; out.splice(i, 1); out.splice(Math.min(j, out.length), 0, n); }
        d.nodes = dir > 0 ? out : out.reverse();
      });
    }
    function align(k) {
      const N = tops(selNodes()); if (N.length < 2) return; const b = K.union(N);
      change(null, () => {
        const shift = (n, dx, dy) => { const ids = inside([n.id]); S.doc.nodes.forEach((m) => { if (ids.has(m.id)) { m.x += dx; m.y += dy; } }); };
        if (k === 'dh' || k === 'dv') {
          const h = k === 'dh', p = h ? 'x' : 'y', q = h ? 'w' : 'h', L = N.slice().sort((x, y) => x[p] + x[q] / 2 - y[p] - y[q] / 2), sum = L.reduce((s, n) => s + n[q], 0), gap = (b[q] - sum) / (L.length - 1); let at = b[p];
          for (const n of L) { const d = at - n[p]; at += n[q] + gap; shift(n, h ? d : 0, h ? 0 : d); }
        } else for (const n of N) shift(n, k === 'al' ? b.x - n.x : k === 'ac' ? b.x + b.w / 2 - n.x - n.w / 2 : k === 'ar' ? b.x + b.w - n.x - n.w : 0, k === 'at' ? b.y - n.y : k === 'am' ? b.y + b.h / 2 - n.y - n.h / 2 : k === 'ab' ? b.y + b.h - n.y - n.h : 0);
      });
    }
    function tidy(dir) {
      if (!K.layout || !S.doc.nodes.length) return; closeEdit(true); showAll();
      const from = new Map(S.doc.nodes.map((n) => [n.id, [n.x, n.y, n.w, n.h]])), before = copyDoc(S.doc);
      const next = K.layout(Object.assign(copyDoc(S.doc), { dir }), { dir }); remember(before); S.key = null;
      S.doc = Object.assign(copyDoc(next), { dir }); S.doc.edges.forEach((e) => { delete e.fs; delete e.ts; delete e.lp; }); S.titleAt = null;
      const to = new Map(S.doc.nodes.map((n) => [n.id, [n.x, n.y, n.w, n.h]])); touched(); inspector();
      if (RM.matches || S.doc.nodes.length > 150) return fit(false);
      const v = frameOf(everything()); S.slide = { from, to, t: performance.now() }; slide(S.slide.t); go(v, true); S.fitted = true;
    }
    function slide(now) { const m = S.slide, u = K.ease((now - m.t) / 380); S.doc.nodes.forEach((n) => { const a = m.from.get(n.id), b = m.to.get(n.id); if (a && b) ['x', 'y', 'w', 'h'].forEach((k, i) => { n[k] = u >= 1 ? b[i] : a[i] + (b[i] - a[i]) * u; }); }); S.geo = S.scene = S.play = null; moved(); if (u >= 1) S.slide = null; }
    const settleSlide = () => { if (S.slide) slide(1e15); };

    /* ---------------------------------------------------------------- */
    /* typing on the canvas                                             */
    /* ---------------------------------------------------------------- */
    function startEdit(id, opt) {
      closeEdit(true); showAll(); opt = opt || {}; settleSlide();
      const o = id === '#title' ? { text: S.doc.title } : thing(id); if (!o) return;
      S.edit = { id, fresh: opt.fresh, h: null }; S.hover = S.over = null; const ta = ui.ta;
      ta.value = opt.typed !== undefined ? opt.typed : opt.fresh ? '' : o.text || ''; ta.placeholder = opt.fresh ? 'Name' : id === '#title' ? 'Title' : isEdge(o) ? 'What goes along it' : '';
      ta.setAttribute('aria-label', id === '#title' ? 'Diagram title' : 'Text of ' + (nameOf(o) || 'this item')); ta.hidden = false; S.scene = null; placeEdit(); moved(); ta.focus({ preventScroll: true }); if (opt.typed === undefined) ta.select();
    }
    function placeEdit() {
      const ed = S.edit; if (!ed) return; const ta = ui.ta, th = theme(), o = ed.id === '#title' ? null : thing(ed.id); let x, w, cy, y, size, al = 'center', ink = th.ink, bg = 'transparent', wt = 600;
      if (!o) { const t = titleBox(); x = t.x; w = Math.max(t.w, 300); y = t.y; size = 28; al = 'left'; wt = 700; }
      else if (isEdge(o)) { const g = geo().get(o.id); if (!g) return; w = 190; x = g.mid.x - 95; cy = g.mid.y; size = 12.5; bg = th.bg; }
      else if (o.type === 'group') { size = o.size || 14; wt = 700; if (o.shape === 'lane') { x = o.x + 10; w = 108; cy = o.y + o.h / 2; } else if (o.shape === 'lanev') { x = o.x + 10; w = o.w - 20; cy = o.y + 20; } else { al = 'left'; x = o.x + 16 + (o.icon ? 28 : 0); w = Math.min(340, o.w - 30); cy = o.y + 21; } }
      else if (o.type === 'text') { x = o.x; w = o.w; y = o.y; size = o.size || 18; al = o.align || 'left'; wt = o.bold === false ? 400 : 700; }
      else {
        const n = Object.assign({}, o, { text: ta.value || 'x' }), T = K.nodeText(n), wn = K.wear(o, S.doc.key, th), c = K.colour(wn.color, th); size = T.size;
        if (T.s.label) { w = Math.max(T.w, 120); x = o.x + o.w / 2 - w / 2; y = o.shape === 'icon' ? o.y + Math.min(o.w, o.h - 42, 64) + 8 : o.shape === 'actor' ? o.y + 2 + Math.min(o.w * 0.19, 17) * 4.3 + 8 : o.y + o.h + 7; }
        else { ed.h = Math.max(o.h, Math.ceil(T.need / 2) * 2); const U = K.nodeText(Object.assign(n, { h: ed.h })); x = U.x; w = U.w; cy = U.y + U.h / 2 + (U.ic && !U.left ? U.ic / 2 + 3 : 0); al = U.align; if (wn.fill === 'solid') ink = K.inkOn(c); }
      }
      const px = size * S.s, [sx] = toScreen(x, 0), st = ta.style;
      st.fontSize = px + 'px'; st.width = Math.max(40, w * S.s) + 'px'; st.left = sx + 'px'; st.textAlign = al; st.color = ink; st.background = bg; st.fontWeight = wt; st.lineHeight = o && !isEdge(o) && o.type === 'text' ? 1.3 : 1.28; st.fontFamily = o ? '' : 'var(--font-head)'; st.caretColor = ink; st.outline = !o || isEdge(o) || o.type === 'group' ? '2px solid ' + th.accent : 'none';
      st.height = '0px'; const h = Math.max(ta.scrollHeight, px * 1.28); st.height = h + 'px'; st.top = (y !== undefined ? y * S.s + S.y : cy * S.s + S.y - h / 2) + 'px';
    }
    function closeEdit(commit) {
      const ed = S.edit; if (!ed) return; S.edit = null; const v = ui.ta.value.replace(/\s+$/, ''); ui.ta.hidden = true; S.scene = null; moved();
      const o = ed.id === '#title' ? null : thing(ed.id); if (o === undefined) return;
      const old = o ? o.text || '' : S.doc.title, set = (t) => { if (o) { o.text = t; if (!isEdge(o)) { K.fit(o); if (o.type === 'text') o.h = K.nodeBox(o).h; } } else S.doc.title = t; };
      if (ed.fresh) { set((commit && v) || old || (o && o.type === 'node' ? NEWBOX : o && o.type === 'text' ? 'Text' : '')); touched(); }
      else if (commit && v !== old) change(null, () => set(v));
      inspector();
    }

    /* ---------------------------------------------------------------- */
    /* pointer                                                          */
    /* ---------------------------------------------------------------- */
    const fingers = new Map(); let pinch = null, tap = null;
    const local = (ev) => { const r = ui.canvas.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
    function handleAt(px, py) {
      if (S.edit || S.preview) return null; const near = (h, r) => Math.hypot(h.x - px, h.y - py) <= r, o = only();
      if (o && isEdge(o)) { const g = geo().get(o.id); if (g) for (const [w, q] of [['to', g.pts[g.pts.length - 1]], ['from', g.pts[0]]]) { const s = toScreen(q[0], q[1]); if (near({ x: s[0], y: s[1] }, S.coarse ? 22 : 10)) return { kind: 'end', id: o.id, which: w }; } }
      for (const n of linkers()) for (const h of linkHandles(n)) if (near(h, S.coarse ? 20 : 11)) return { kind: 'link', id: n.id, side: h.side };
      if (o && !isEdge(o)) for (const h of sizeHandles(o)) if (near(h, S.coarse ? 16 : 8)) return { kind: 'size', id: o.id, h: h.id };
      return null;
    }
    const ghostBox = (D) => ({ x: r10(D.x - 80), y: r10(D.y - 36), w: 160, h: 72 });
    function linkPreview() {
      const D = S.drag, nodes = S.doc.nodes.slice(), base = D.type === 'end' ? Object.assign({}, D.e) : { from: D.from, line: undefined }; let to = D.target;
      if (!to) { to = '~p'; nodes.push(Object.assign({ id: '~p', type: 'node', shape: 'round' }, D.type === 'end' ? { x: D.x - 1, y: D.y - 1, w: 2, h: 2 } : ghostBox(D))); }
      const e = Object.assign(base, { id: '~', text: '' }); if (D.type === 'end') { e[D.which] = to; e[D.which === 'from' ? 'fs' : 'ts'] = D.tside; } else { e.to = to; e.fs = D.side; e.ts = D.tside; }
      const g = K.route({ nodes, edges: [e], dir: S.doc.dir }).get('~'); return g ? { e, g } : null;
    }
    function begin(D) { S.drag = Object.assign({ moved: false }, D); }
    function cancelDrag() { const D = S.drag; S.drag = null; ui.root.classList.remove('is-busy'); S.guides = []; if (D && D.before) { S.doc = D.before; touched(); inspector(); } if (D && D.dup && D.moved) undo(); if (D && D.type === 'link') S.hover = null; moved(); }

    function onDown(ev) {
      if (ev.button === 2) return; const [px, py] = local(ev); S.coarse = ev.pointerType !== 'mouse'; S.active = true;
      closeMenu(); if (S.edit) closeEdit(true); ui.canvas.focus({ preventScroll: true }); settleSlide(); S.tw = null;
      try { ui.canvas.setPointerCapture(ev.pointerId); } catch (e) { /* a pointer that has already gone */ }
      fingers.set(ev.pointerId, [px, py]);
      if (fingers.size === 2) { cancelDrag(); const [a, b] = Array.from(fingers.values()); pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; tap = null; return; }
      if (fingers.size > 2) return;
      if (S.playing) { pause(); begin({ type: 'none', px, py }); tap = null; return; }
      if (S.preview) showAll();
      const [x, y] = toWorld(px, py), D = { px, py, qx: px, qy: py, x, y, sx: x, sy: y };
      if (ev.button === 1 || S.space) { ev.preventDefault(); return begin(Object.assign(D, { type: 'pan' })); }
      const h = handleAt(px, py);
      if (h) {
        if (h.kind === 'link') return begin(Object.assign(D, { type: 'link', from: h.id, side: h.side, pan: true }));
        if (h.kind === 'end') return begin(Object.assign(D, { type: 'end', e: edge(h.id), which: h.which, pan: true }));
        const n = node(h.id); return begin(Object.assign(D, { type: 'size', id: n.id, h: h.h, r: { x: n.x, y: n.y, w: n.w, h: n.h }, others: neighbours(new Set([n.id])) }));
      }
      const f = hit(x, y), many1 = ev.shiftKey || ev.ctrlKey || ev.metaKey || S.multi;
      if (f && !(f.o.type === 'group' && ev.shiftKey && !S.sel.has(f.o.id))) {
        const id = f.o.id, was = S.sel.has(id);
        if (many1) { const s = new Set(S.sel); if (!was) s.add(id); if (!was) pick(s); begin(Object.assign(D, { type: 'move', id, toggle: was, pan: true })); return; }
        if (!was) pick([id]);
        return begin(Object.assign(D, isEdge(f.o) ? { type: f.label ? 'label' : 'edge', id } : { type: 'move', id, solo: was && S.sel.size > 1, pan: true, dup: ev.altKey }));
      }
      begin(Object.assign(D, S.coarse && !S.multi ? { type: 'pan', empty: true } : { type: 'marquee', empty: true, base: many1 ? new Set(S.sel) : new Set(), pan: true }));
    }
    function neighbours(not) { const x0 = -S.x / S.s, y0 = -S.y / S.s, v = { x: x0, y: y0, w: S.W / S.s, h: S.H / S.s }; return S.doc.nodes.filter((n) => !not.has(n.id) && lap(n, v, 0)); }

    function onMove(ev) {
      const [px, py] = local(ev);
      if (fingers.has(ev.pointerId)) fingers.set(ev.pointerId, [px, py]);
      if (pinch && fingers.size >= 2) { const [a, b] = Array.from(fingers.values()), d = Math.hypot(a[0] - b[0], a[1] - b[1]), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; pan(c[0] - pinch.c[0], c[1] - pinch.c[1]); zoomAt(c[0], c[1], S.s * d / Math.max(20, pinch.d)); pinch = { d, c }; return; }
      if (!S.drag) return hover(px, py);
      dragTo(px, py, ev);
    }
    function hover(px, py) {
      if (S.playing || S.preview) { ui.canvas.style.cursor = 'default'; return; }
      S.coarse = false; const h = handleAt(px, py), [x, y] = toWorld(px, py), was = S.hover; let cur = 'default';
      const same = (a, b) => (!a && !b) || (a && b && a.id === b.id && a.side === b.side && a.h === b.h);
      if (!same(h, S.over)) { S.over = h; draw(); }
      if (h) cur = h.kind === 'size' ? CURSOR[h.h] : h.kind === 'end' ? 'move' : 'crosshair';
      else { const f = hit(x, y), old = was && node(was); if (f) S.hover = f.o.id; else if (!(old && old.type === 'node' && hit1(old, x, y, 34 / S.s))) S.hover = null; if (f) cur = isEdge(f.o) ? 'pointer' : 'move'; else if (S.space) cur = 'grab'; }
      if (S.hover !== was) draw(); ui.canvas.style.cursor = S.space ? 'grab' : cur;
    }
    function dragTo(px, py, ev) {
      const D = S.drag, dx = px - D.px, dy = py - D.py; D.last = ev || D.last; const k = D.last || {};
      if (!D.moved) { if (Math.hypot(dx, dy) < (S.coarse ? 9 : 4)) return; D.moved = true; ui.root.classList.add('is-busy'); start(D); if (D.type === 'pan') ui.canvas.style.cursor = 'grabbing'; }
      if (D.type === 'pan') { pan(px - D.qx, py - D.qy); D.qx = px; D.qy = py; return; }
      D.qx = px; D.qy = py; [D.x, D.y] = toWorld(px, py); const free = k.ctrlKey || k.metaKey || !S.snap;
      if (D.type === 'move' && D.start) {
        const [mx, my] = snapMove(D, D.x - D.sx, D.y - D.sy, free);
        S.doc.nodes.forEach((n) => { const a = D.start.get(n.id); if (a) { n.x = a[0] + mx; n.y = a[1] + my; } });
        if (D.main) { const c = mid(D.main), g = groupAt(c[0], c[1], D.ids); D.into = g && g.id !== D.main.parent ? g.id : null; }
        touched();
      } else if (D.type === 'size') sizeTo(D, k.shiftKey, free);
      else if (D.type === 'label') { const e = edge(D.id), g = geo().get(D.id); let b = 0.5, bd = 1e9; for (let i = 2; i <= 48; i++) { const q = K.at(g, i / 50), d = Math.hypot(q.x - D.x, q.y - D.y); if (d < bd) { bd = d; b = i / 50; } } e.lp = b; touched(); }
      else if (D.type === 'link' || D.type === 'end') {
        const f = hit(D.x, D.y, true), src = D.type === 'link' ? D.from : null; let t = f && f.o; D.tside = undefined;
        if (t && t.type === 'text') t = null; if (t && t.id === src) t = null;
        if (t && t.type === 'group') { const ins = inside([t.id]), other = D.type === 'link' ? D.from : D.which === 'from' ? D.e.to : D.e.from; if (ins.has(other)) t = null; }
        if (!t) for (const n of S.doc.nodes) if (n.type === 'node' && n.id !== src && hit1(n, D.x, D.y, 12 / S.s)) t = n;
        D.target = t ? t.id : null;
        if (t) for (const s of SIDES) { const q = K.portOn(t, s, 0.5), a = toScreen(q[0], q[1]); if (Math.hypot(a[0] - px, a[1] - py) < Math.min(20, Math.max(9, Math.min(t.w, t.h) * S.s * 0.3))) D.tside = s; }
        draw();
      } else if (D.type === 'marquee') {
        const a = toWorld(D.px, D.py), b = { x: Math.min(a[0], D.x), y: Math.min(a[1], D.y), w: Math.abs(a[0] - D.x), h: Math.abs(a[1] - D.y) }, s = new Set(D.base);
        for (const n of S.doc.nodes) if (n.type === 'group' ? n.x >= b.x && n.y >= b.y && n.x + n.w <= b.x + b.w && n.y + n.h <= b.y + b.h : lap(n, b, 0)) s.add(n.id);
        for (const e of S.doc.edges) { const g = geo().get(e.id); if (g && s.has(e.from) && s.has(e.to) && g.pts.some((q) => hit1(b, q[0], q[1], 0))) s.add(e.id); }
        S.sel = s; draw();
      }
    }
    function start(D) {
      if (D.type === 'move') {
        if (D.dup) insert(payload(), null, 0);
        const ids = inside(S.sel); if (!ids.size || !selNodes().length) return;
        D.before = D.dup ? null : copyDoc(S.doc); D.ids = ids; D.start = new Map(S.doc.nodes.filter((n) => ids.has(n.id)).map((n) => [n.id, [n.x, n.y]])); D.tops = tops(selNodes()); D.box = K.union(D.tops.map((n) => ({ x: n.x, y: n.y, w: n.w, h: n.h }))); D.main = D.tops[0]; D.others = neighbours(ids);
      } else if (D.type === 'size' || D.type === 'label') D.before = copyDoc(S.doc);
    }
    /* Edges and centres of the other boxes pull; otherwise the 10 px grid does. */
    function pull(vals, others, ax) {
      const thr = 6 / S.s, p = ax ? 'y' : 'x', q = ax ? 'h' : 'w'; let best = null;
      for (const o of others) for (const [i, v] of vals) { const c = i === 1 ? [o[p] + o[q] / 2] : [o[p], o[p] + o[q]]; for (const t of c) { const d = t - v; if (Math.abs(d) <= thr && (!best || Math.abs(d) < Math.abs(best))) best = d; } }
      return best;
    }
    function drawGuides(b, others, sx, sy) {
      S.guides = []; const eq = (a, c) => Math.abs(a - c) < 0.6;
      const one = (ax, vals) => { const p = ax ? 'y' : 'x', q = ax ? 'h' : 'w', u = ax ? 'x' : 'y', r = ax ? 'w' : 'h'; for (const [i, v] of vals) { let lo = b[u], hi = b[u] + b[r], n = 0; for (const o of others) if ((i === 1 ? [o[p] + o[q] / 2] : [o[p], o[p] + o[q]]).some((t) => eq(t, v))) { n++; lo = Math.min(lo, o[u]); hi = Math.max(hi, o[u] + o[r]); } if (n) S.guides.push(ax ? [lo - 8, v, hi + 8, v] : [v, lo - 8, v, hi + 8]); } };
      if (sx) one(0, sx); if (sy) one(1, sy);
    }
    const lines3 = (b, ax) => { const p = ax ? 'y' : 'x', q = ax ? 'h' : 'w'; return [[0, b[p]], [1, b[p] + b[q] / 2], [2, b[p] + b[q]]]; };
    function snapMove(D, dx, dy, free) {
      S.guides = []; if (free) return [dx, dy]; const at = () => ({ x: D.box.x + dx, y: D.box.y + dy, w: D.box.w, h: D.box.h });
      const gx = pull(lines3(at(), 0), D.others, 0), gy = pull(lines3(at(), 1), D.others, 1);
      dx = gx !== null ? dx + gx : r10(D.box.x + dx) - D.box.x; dy = gy !== null ? dy + gy : r10(D.box.y + dy) - D.box.y;
      const b = at(); drawGuides(b, D.others, gx !== null ? lines3(b, 0) : null, gy !== null ? lines3(b, 1) : null); return [dx, dy];
    }
    function sizeTo(D, keep, free) {
      const n = node(D.id), r = D.r, h = D.h, dx = D.x - D.sx, dy = D.y - D.sy, min = n.type === 'group' ? [90, 60] : [32, 28];
      let x0 = r.x, y0 = r.y, x1 = r.x + r.w, y1 = r.y + r.h; if (/w/.test(h)) x0 += dx; if (/e/.test(h)) x1 += dx; if (/n/.test(h)) y0 += dy; if (/s/.test(h)) y1 += dy; S.guides = [];
      const sn = (v, ax) => { if (free) return v; const p = pull([[0, v]], D.others, ax); return p !== null ? v + p : r10(v); };
      if (/w/.test(h)) x0 = Math.min(sn(x0, 0), x1 - min[0]); if (/e/.test(h)) x1 = Math.max(sn(x1, 0), x0 + min[0]); if (/n/.test(h)) y0 = Math.min(sn(y0, 1), y1 - min[1]); if (/s/.test(h)) y1 = Math.max(sn(y1, 1), y0 + min[1]);
      if (keep && h.length === 2) { const k = Math.max((x1 - x0) / r.w, (y1 - y0) / r.h); if (/w/.test(h)) x0 = x1 - r.w * k; else x1 = x0 + r.w * k; if (/n/.test(h)) y0 = y1 - r.h * k; else y1 = y0 + r.h * k; }
      n.x = x0; n.w = x1 - x0; n.h = y1 - y0; if (n.type === 'node') n.h = Math.max(n.h, Math.ceil(K.nodeText(n).need / 2) * 2); if (n.type === 'text') n.h = Math.ceil(K.nodeBox(Object.assign({}, n, { h: 10 })).h); n.y = /n/.test(h) ? y1 - n.h : y0;
      if (!free) drawGuides(n, D.others, /[ew]/.test(h) ? [[0, /w/.test(h) ? n.x : n.x + n.w]] : null, /[ns]/.test(h) ? [[0, /n/.test(h) ? n.y : n.y + n.h]] : null);
      touched();
    }
    function edgePan(dt) { const D = S.drag, m = 26, v = 520 * dt, dx = D.qx < m ? v : D.qx > S.W - m ? -v : 0, dy = D.qy < m ? v : D.qy > S.H - m ? -v : 0; if (!dx && !dy) return; const f = S.fitted; S.x += dx; S.y += dy; if (D.type === 'marquee') { D.px += dx; D.py += dy; } S.fitted = f && false; moved(); const p = [D.qx, D.qy]; dragTo(p[0], p[1]); }

    function onUp(ev) {
      fingers.delete(ev.pointerId); if (pinch) { if (fingers.size < 2) pinch = null; if (!fingers.size) S.drag = null; return; }
      const D = S.drag; if (!D) return; S.drag = null; S.guides = []; ui.root.classList.remove('is-busy'); const [px, py] = local(ev);
      if (ev.type === 'pointercancel') { S.drag = D; return cancelDrag(); }
      if (D.moved) {
        tap = null;
        if (D.before && (D.type === 'move' || D.type === 'size' || D.type === 'label')) {
          if (D.type === 'move') { settle(D.tops); if (D.tops.some((n) => n.type === 'group')) { /* their contents came along and keep their places */ } }
          if (D.type === 'size') { const n = node(D.id); if (n.type === 'group') settle(S.doc.nodes.filter((c) => c !== n && (c.parent === n.id || (!c.parent && hit1(n, mid(c)[0], mid(c)[1], 0) && c.w * c.h < n.w * n.h)))); }
          remember(D.before); S.key = null; touched(); if (D.type === 'label') inspector();
        } else if (D.type === 'move' && D.dup && D.tops) { settle(D.tops); touched(); }
        else if (D.type === 'link') {
          if (D.target) connect(D.from, D.target, D.side, D.tside);
          else { const b = ghostBox(D), src = node(D.from); if (src && !hit1(src, D.x, D.y, 6 / S.s)) { const n = make({ shape: 'round', x: b.x, y: b.y }); if (src.color) n.color = src.color; const e = { id: K.uid('e'), from: D.from, to: n.id, text: '' }; change(null, (d) => { d.nodes.push(n); d.edges.push(e); settle([n]); pinSide(e, 'fs', D.side); }); pick([n.id]); startEdit(n.id, { fresh: true }); } }
        } else if (D.type === 'end' && D.target) change(null, () => { const e = D.e = edge(D.e.id), k = D.which === 'from' ? 'fs' : 'ts'; e[D.which] = D.target; delete e[k]; delete e.lp; if (D.tside) e[k] = D.tside; });
        else if (D.type === 'marquee') pick(S.sel);
        hoverNow(px, py); moved(); return;
      }
      /* a click or a tap */
      if (D.type === 'link') { const n = node(D.from); if (n) addNext(n, D.side, null, { edit: true }); return; }
      if (D.type === 'none') return;
      const now = performance.now(), dbl = tap && now - tap.t < 380 && Math.hypot(tap.x - px, tap.y - py) < 24; tap = dbl ? null : { t: now, x: px, y: py };
      if (dbl) {
        if (D.type === 'move' || D.type === 'edge' || D.type === 'label') return startEdit(D.id);
        if (D.empty) { const w = toWorld(px, py), t = titleBox(); if (S.doc.nodes.length && hit1({ x: t.x, y: t.y, w: Math.min(t.w, 460), h: t.h }, w[0], w[1], 4)) return startEdit('#title'); return void add({ shape: 'round' }, w, { edit: true }); }
      }
      if (D.toggle) { const s = new Set(S.sel); s.delete(D.id); pick(s); } else if (D.solo) pick([D.id]); else if (D.empty && !D.base) { if (S.sel.size) pick([]); } else if (D.empty && !D.base.size && S.sel.size) pick([]);
      if (D.empty && S.setOpen) { S.setOpen = false; inspector(); }
      clearTimeout(S.un); S.un = setTimeout(uncover, 420); moved();
    }
    /* in a middling width the settings lie over the canvas: move the box out from under them */
    function uncover() { const o = only(); if (S.size !== 'm' || !o || isEdge(o) || S.drag || S.preview) return; const x = (o.x + o.w) * S.s + S.x, over = x - (S.W - 270); if (over > 0) { go({ x: S.x - Math.min(over, o.x * S.s + S.x - 20), y: S.y, s: S.s }, true); S.fitted = false; } }
    const hoverNow = (px, py) => { if (!S.coarse) hover(px, py); };
    function onWheel(ev) {
      if (!(S.full || S.active || ev.ctrlKey || ev.metaKey)) return;   /* the page keeps scrolling until the canvas is in use */
      ev.preventDefault(); if (S.playing) return; const [px, py] = local(ev), k = ev.deltaMode === 1 ? 20 : ev.deltaMode === 2 ? 300 : 1;
      if (ev.ctrlKey || ev.metaKey) zoomAt(px, py, S.s * Math.exp(-clamp(ev.deltaY * k, -120, 120) * (Math.abs(ev.deltaY) < 30 ? 0.011 : 0.0024)));
      else pan(ev.shiftKey && !ev.deltaX ? -ev.deltaY * k : -ev.deltaX * k, ev.shiftKey && !ev.deltaX ? 0 : -ev.deltaY * k);
    }

    /* ---------------------------------------------------------------- */
    /* keyboard and clipboard                                           */
    /* ---------------------------------------------------------------- */
    function onKey(ev) {
      const mod = ev.ctrlKey || ev.metaKey, k = ev.key, onCanvas = ev.target === ui.canvas || ev.target === document.body, typing = /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName) && ev.target.type !== 'range' && ev.target.type !== 'checkbox';
      if (ev.defaultPrevented || ui.dlg.open) return;
      const stop = () => { ev.preventDefault(); ev.stopPropagation(); };
      if (k === 'Escape') { if (S.drag) { stop(); return cancelDrag(); } if (ui.menu) { stop(); return closeMenu(); } if (ui.opts.open) { stop(); ui.opts.open = false; return ui.optBtn.focus(); } if (S.sheet) { stop(); return sheet(null); } if (S.playing || S.preview) { stop(); return showAll(); } if (S.sel.size && onCanvas) { stop(); return pick([]); } if (S.full) { stop(); return full(false); } return; }
      if (typing) return;
      if (mod && !ev.altKey) {
        const m = k.toLowerCase();
        if (m === 'z') { stop(); return ev.shiftKey ? redo() : undo(); } if (m === 'y') { stop(); return redo(); }
        if (m === 'a') { stop(); return pick(S.doc.nodes.concat(S.doc.edges).map((o) => o.id)); } if (m === 'd') { stop(); return duplicate(); }
        if (m === 'g') { stop(); return void add({ type: 'group', shape: 'area', text: 'Container' }, null, { edit: true }); }
        if (m === ']') { stop(); return order(1); } if (m === '[') { stop(); return order(-1); }
        if (m === '0') { stop(); return fit(true); } if (m === '=' || m === '+') { stop(); return zoomAt(S.W / 2, S.H / 2, S.s * 1.2); } if (m === '-') { stop(); return zoomAt(S.W / 2, S.H / 2, S.s / 1.2); }
        return;
      }
      if (!onCanvas) return; const o = only();
      if (k === ' ') { stop(); if (S.playing || S.preview) return S.playing ? pause() : play(); S.space = true; ui.canvas.style.cursor = 'grab'; return; }
      if (k === 'Delete' || k === 'Backspace') { stop(); return remove(); }
      if (/^Arrow/.test(k)) { stop(); const n = ev.shiftKey ? 10 : 1; return nudge(k === 'ArrowLeft' ? -n : k === 'ArrowRight' ? n : 0, k === 'ArrowUp' ? -n : k === 'ArrowDown' ? n : 0); }
      if (k === 'Tab' && !ev.shiftKey && o && !isEdge(o) && o.type !== 'text') { stop(); return void addNext(o, null, null, { edit: true }); }
      if ((k === 'Enter' || k === 'F2') && o) { stop(); return startEdit(o.id); }
      if (k === '?' && !o) { stop(); return help(); }
      if (k.length === 1 && o && !ev.altKey && o.type !== 'group') { stop(); return startEdit(o.id, { typed: k }); }
    }
    const usesKeys = () => (document.activeElement === ui.canvas || (S.active && document.activeElement === document.body)) && !S.edit;
    function onCopy(ev) { if (!usesKeys() || !selNodes().length) return; const s = JSON.stringify(payload()); S.clip = s; S.off = 0; ev.clipboardData.setData('text/plain', s); ev.preventDefault(); if (ev.type === 'cut') remove(); else say(many(selNodes().length, 'item') + ' copied'); }
    async function onPaste(ev) {
      if (!usesKeys()) return; const cd = ev.clipboardData, file = cd && Array.from(cd.files || []).find((f) => /^image\//.test(f.type));
      if (file) { ev.preventDefault(); return addPicture(file); }
      const t = (cd && cd.getData('text/plain')) || ''; if (t) { ev.preventDefault(); pasteText(t); }
    }
    function pasteText(t) {
      if (/^\{"app":"1234tools-arch"/.test(t)) { S.off = (S.off || 0) + 30; try { return void insert(JSON.parse(t), null, S.off); } catch (e) { return say('That could not be pasted.', 'bad'); } }
      if (K.parseFlow && /^\s*(flowchart|graph)\s|-->|->/.test(t)) { try { const r = K.parseFlow(t); if (r.doc && r.doc.nodes.length) return void insert(r.doc, toWorld(S.W / 2, S.H / 2)); } catch (e) { /* not a diagram after all: it becomes a box */ } }
      const w = t.trim().slice(0, 300); if (w) add({ shape: 'round', text: w }, toWorld(S.W / 2, S.H / 2));
    }
    const copyNow = () => { if (!selNodes().length) return; S.clip = JSON.stringify(payload()); S.off = 0; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(S.clip).catch(() => 0); say(many(selNodes().length, 'item') + ' copied'); };
    async function addPicture(file, at) {
      try { const p = await smallPicture(file); const k = Math.max(p.w, p.h); add({ shape: 'icon', img: p.src, text: (file.name || '').replace(/\.[a-z0-9]+$/i, '').replace(/^(image|clipboard)$/i, '').slice(0, 60) || 'Picture', fill: 'outline', w: clamp(k, 72, 110), h: 112 }, at || toWorld(S.W / 2, S.H / 2)); }
      catch (e) { say('That picture could not be read.', 'bad'); }
    }

    /* ---------------------------------------------------------------- */
    /* the story: playing and editing steps                             */
    /* ---------------------------------------------------------------- */
    const stepIndex = () => S.doc.steps.findIndex((s) => s.id === S.step);
    const sceneStep = (id) => playScene().steps.findIndex((s) => s.id === id);
    function play() {
      if (S.doc.anim.mode === 'flow') { S.motion = !S.motion; clock(true); return draw(); }
      if (S.playing) return pause();
      closeEdit(true); settleSlide(); const sc = playScene(); if (S.t >= sc.dur - 0.05) S.t = 0;
      S.playing = S.preview = true; S.hover = null; S.over = null; ui.canvas.style.cursor = 'default';
      if (!S.doc.anim.camera) { go(frameOf(everything(), S.doc.anim.caption ? 84 : 0), true); S.fitted = true; }
      clock(true); caption(true); draw();
    }
    function pause() { S.playing = false; clock(true); caption(true); draw(); }
    const stopPlay = () => { if (S.playing || S.preview) showAll(); };
    /** Leave the preview: everything visible again, ready to edit. */
    function showAll() { if (!S.playing && !S.preview) return; S.playing = S.preview = false; if (S.doc.anim.camera) fit(true); clock(true); caption(true); moved(); }
    function seek(t) { S.t = t; S.preview = true; S.playing = false; follow(); clock(true); caption(true); draw(); }
    function follow() { const sc = playScene(); if (!sc.anim.camera || sc.mode === 'flow') return; const v = frameOf(sc.view(S.t), sc.anim.caption ? 84 : 0); S.tw = null; S.x = v.x; S.y = v.y; S.s = v.s; S.fitted = true; }
    const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
    function clock(force) {
      const sc = playScene(), fl = sc.mode === 'flow', t = fl ? S.ft % sc.dur : Math.min(S.t, sc.dur), k = Math.round(t * 10); if (!force && k === clock.k) return; clock.k = k;
      ui.scrub.max = sc.dur; ui.scrub.value = t; ui.scrub.style.setProperty('--p', (100 * t / sc.dur) + '%'); ui.time.textContent = mmss(t) + ' / ' + mmss(sc.dur); ui.scrub.setAttribute('aria-valuetext', mmss(t) + ' of ' + mmss(sc.dur));
      const on = fl ? S.motion : S.playing; if (ui.play.dataset.on !== String(on)) { ui.play.dataset.on = String(on); ui.play.replaceChildren(svg(on ? I.pause : I.play, 18, on ? 2.4 : 1.8), el('span', 'ad-bl', on ? 'Pause' : 'Play')); ui.play.title = on ? 'Pause' : 'Play'; }
      const i = fl || !(S.preview || S.playing) ? -1 : sc.stepAt(t), id = i >= 0 ? sc.steps[i].id : null;
      ui.steps.querySelectorAll('.ad-step').forEach((c) => c.classList.toggle('is-now', c.dataset.id === id));
      if (S.playing && id && id !== clock.id) { const c = ui.steps.querySelector('[data-id="' + id + '"]'); if (c) { const p = ui.steps; if (c.offsetLeft < p.scrollLeft || c.offsetLeft + c.offsetWidth > p.scrollLeft + p.clientWidth) p.scrollTo({ left: c.offsetLeft - 20, behavior: 'smooth' }); } } clock.id = id;
    }
    function caption(force) {
      const sc = playScene(), on = (S.preview || S.playing) && sc.mode !== 'flow', i = on ? sc.stepAt(S.t) : -1, st = i >= 0 ? sc.steps[i] : null, key = st ? st.id : on ? 'x' : '';
      if (!force && key === caption.k) return; caption.k = key; if (!force) clock(true); const th = sc.theme;
      ui.cap.hidden = !(st && sc.anim.caption);
      if (st) { ui.cap.style.cssText = 'background:' + K.mix(th.bg, th.ink, th.dark ? 0.1 : 0.03) + ';color:' + th.ink + ';border-color:' + K.mix(th.bg, th.ink, 0.18); const n = el('b', 'ad-capn', String(i + 1)); n.style.cssText = 'background:' + th.accent + ';color:' + K.inkOn(th.accent); const d = el('div'); d.appendChild(el('strong', null, st.title || 'Step ' + (i + 1))); if (st.text) { const s = el('span', null, st.text); s.style.color = th.muted; d.appendChild(s); } ui.cap.replaceChildren(n, d); }
      ui.chip.hidden = !(on && !S.playing); if (on) ui.chipText.textContent = st ? 'Showing step ' + (i + 1) + ' of ' + sc.steps.length : 'Preview';
      ui.root.classList.toggle('is-playing', S.playing);
    }
    function setMode(m) {
      showAll(); const need = m !== 'flow' && !S.doc.steps.length && S.doc.nodes.length;
      change(null, (d) => { d.anim.mode = m; if (need) d.steps = K.autoSteps(d); }); S.t = 0; story(); if (m === 'flow') S.motion = true;
      if (need) say('Steps written from your arrows. Click a step to edit it.');
    }
    function goStep(id, quiet) { S.step = id; S.insp = 'step'; const i = sceneStep(id); if (i >= 0 && playScene().mode !== 'flow') seek(K.stepMoment(playScene(), i)); const s = S.doc.steps.find((x) => x.id === id); pick(s.items, { step: true }); markStep(); if (!quiet && S.size === 's') sheet('style'); }
    function markStep() { ui.steps.querySelectorAll('.ad-step').forEach((c) => { c.classList.toggle('is-cur', c.dataset.id === S.step); const b = c.querySelector('.ad-stepb'); if (b) b.setAttribute('aria-pressed', String(c.dataset.id === S.step)); }); stepButtons(); }
    function stepButtons() { if (!ui.stAdd) return; const has = S.sel.size > 0; ui.stAdd.disabled = !has; ui.stAdd.hidden = !has && S.doc.anim.mode === 'flow'; const i = stepIndex(); ui.stIn.hidden = ui.stOut.hidden = i < 0 || S.doc.anim.mode === 'flow'; if (i >= 0) { const s = S.doc.steps[i], some = Array.from(S.sel).some((x) => s.items.includes(x)), rest = Array.from(S.sel).some((x) => !s.items.includes(x)); ui.stIn.querySelector('.ad-bl').textContent = 'Add to step ' + (i + 1); ui.stOut.querySelector('.ad-bl').textContent = 'Take out of step ' + (i + 1); ui.stIn.disabled = !rest; ui.stOut.disabled = !some; } }
    function addStep() { const ids = Array.from(S.sel); if (!ids.length) return say('Select the boxes and lines for the step first.'); const o = only(), nn = selNodes(), t = o ? (isEdge(o) && o.text) || nameOf(o) : nn.slice(0, 3).map(nameOf).join(', '), st = { id: K.uid('s'), title: t.slice(0, 160), text: '', secs: 2.5, items: ids }; change(null, (d) => { const i = stepIndex(); d.steps.splice(i < 0 ? d.steps.length : i + 1, 0, st); if (d.anim.mode === 'flow') d.anim.mode = 'walk'; }); S.step = st.id; S.insp = 'step'; story(); goStep(st.id, true); }
    function stepItems(on) { const i = stepIndex(); if (i < 0) return; const ids = Array.from(S.sel); change(null, (d) => { const s = d.steps[i]; s.items = on ? s.items.concat(ids.filter((x) => !s.items.includes(x))) : s.items.filter((x) => !S.sel.has(x)); }); story(); say(on ? 'Added to step ' + (i + 1) : 'Taken out of step ' + (i + 1)); }
    function moveStep(id, to) { const i = S.doc.steps.findIndex((s) => s.id === id); to = clamp(to, 0, S.doc.steps.length - 1); if (i < 0 || i === to) return; change(null, (d) => { const s = d.steps.splice(i, 1)[0]; d.steps.splice(to, 0, s); }); story(); const b = ui.steps.querySelector('[data-id="' + id + '"] .ad-stepb'); if (b) b.focus({ preventScroll: true }); ui.live.textContent = 'Step moved to place ' + (to + 1); }
    function dropStep(id) { const i = S.doc.steps.findIndex((s) => s.id === id); if (i < 0) return; showAll(); change(null, (d) => { d.steps.splice(i, 1); }); S.step = null; S.insp = 'sel'; story(); inspector(); }
    function writeSteps() { if (!S.doc.nodes.length) return say('Add some boxes first.'); const had = S.doc.steps.length; showAll(); change(null, (d) => { d.steps = K.autoSteps(d); if (d.anim.mode === 'flow') d.anim.mode = 'walk'; }); S.step = null; S.t = 0; story(); inspector(); say(had ? 'Steps written again from the arrows. Undo brings the old ones back.' : many(S.doc.steps.length, 'step') + ' written from the arrows.'); }

    function story() {
      const d = S.doc, fl = d.anim.mode === 'flow'; ui.modes.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === d.anim.mode)));
      ui.mean.textContent = K.MODES.find((m) => m[0] === d.anim.mode)[2]; ui.root.classList.toggle('is-flow', fl); ui.steps.replaceChildren();
            if (!fl) d.steps.forEach((s, i) => ui.steps.appendChild(card(s, i, d.steps.length)));
      if (!fl && !d.steps.length) ui.steps.appendChild(el('li', 'ad-nosteps', 'No steps yet. Let the tool write them from your arrows, or select some boxes and add a step.'));
      if (ui.opts.open) options(); markStep(); clock(true); caption(true); buttons(); if (S.sheet) lift();
    }
    function card(s, i, n) {
      const li = el('li', 'ad-step'); li.dataset.id = s.id; const b = el('button', 'ad-stepb'); b.type = 'button';
      b.append(el('b', null, String(i + 1)), el('span', 'ad-stept', s.title || 'Step ' + (i + 1)), el('small', null, s.secs + ' s · ' + many(s.items.length, 'item')));
      b.setAttribute('aria-label', 'Step ' + (i + 1) + ' of ' + n + ': ' + (s.title || 'no title')); b.addEventListener('click', () => { if (!li.dragged) goStep(s.id); });
      b.addEventListener('keydown', (ev) => { if (ev.key === 'Delete') { ev.preventDefault(); dropStep(s.id); } if (ev.altKey && /Arrow(Left|Right)/.test(ev.key)) { ev.preventDefault(); moveStep(s.id, i + (ev.key === 'ArrowLeft' ? -1 : 1)); } });
      const m = el('div', 'ad-stepm'), l = ib('left', 'Move step ' + (i + 1) + ' earlier', 'is-ic', () => moveStep(s.id, i - 1)), r = ib('right', 'Move step ' + (i + 1) + ' later', 'is-ic', () => moveStep(s.id, i + 1)); l.disabled = !i; r.disabled = i === n - 1;
      m.append(l, r, ib('close', 'Delete step ' + (i + 1), 'is-ic', () => dropStep(s.id))); li.append(b, m);
      b.addEventListener('pointerdown', (ev) => {
        if (ev.pointerType === 'touch' || ev.button) return; const x0 = ev.clientX, all = Array.from(ui.steps.querySelectorAll('.ad-step')); let to = i; li.dragged = false;
        const mv = (e) => { const dx = e.clientX - x0; if (!li.dragged && Math.abs(dx) < 6) return; li.dragged = true; li.classList.add('is-drag'); li.style.transform = 'translateX(' + dx + 'px)'; to = 0; all.forEach((c, j) => { if (j === i) return; const q = c.getBoundingClientRect(); if (e.clientX > q.left + q.width / 2) to++; }); all.forEach((c, j) => { if (c !== li) c.classList.toggle('is-gap', (j < i ? j : j - 1) === to && to !== i); }); };
        const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); li.style.transform = ''; li.classList.remove('is-drag'); all.forEach((c) => c.classList.remove('is-gap')); if (li.dragged) { if (to !== i) moveStep(s.id, to); setTimeout(() => { li.dragged = false; }, 0); } };
        window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
      });
      return li;
    }
    function options() {
      const a = S.doc.anim, set = (k) => (v) => { change('anim:' + k, (d) => { d.anim[k] = v; }); clock(true); caption(true); };
      if (a.mode === 'flow') return ui.optBody.replaceChildren(row('Length of the loop', slider(2, 20, 1, a.loop, (v) => v + ' s', set('loop'))), el('p', 'ad-tip', 'Every dot travels a whole number of times in this length, so a GIF or video repeats without a jump.'), chk('Step numbers on the lines', a.numbers, set('numbers')));
      ui.optBody.replaceChildren(
        chk('Show captions', a.caption, set('caption')), chk('Camera follows the step', a.camera, (v) => { set('camera')(v); if (!v) fit(true); }), chk('Step numbers on the lines', a.numbers, set('numbers')),
        row('Things arrive', pickList([['fade', 'Fading in'], ['rise', 'Rising into place'], ['pop', 'Popping up']], a.enter, set('enter'))), row('Hold at the end', slider(0, 6, 0.2, a.hold, (v) => v.toFixed(1) + ' s', set('hold'))));
    }

    /* ---------------------------------------------------------------- */
    /* small controls                                                   */
    /* ---------------------------------------------------------------- */
    let fid = 0;
    function row(label, c, cls) { const d = el('div', 'ad-row' + (cls ? ' ' + cls : '')), t = c.input || c; if (!t.id) t.id = 'ad-f' + (++fid); const l = el('label', null, label); l.htmlFor = t.id; t.dataset.k = label; d.append(l, c); return d; }
    function txt(v, on, o) { o = o || {}; const i = el(o.area ? 'textarea' : 'input', 'ad-in'); if (o.area) i.rows = o.area; else i.type = 'text'; i.value = v || ''; i.maxLength = o.max || 300; if (o.ph) i.placeholder = o.ph; i.addEventListener('input', () => on(i.value)); return i; }
    function pickList(opts, v, on) { const s = el('select', 'ad-in'); for (const o of opts) { if (o.group) { const g = el('optgroup'); g.label = o.group; o.list.forEach((q) => g.appendChild(new Option(q[1], q[0]))); s.appendChild(g); } else s.appendChild(new Option(o[1], o[0])); } if (v === undefined) { s.prepend(new Option('Mixed', '')); s.value = ''; } else s.value = v; s.addEventListener('change', () => on(s.value)); return s; }
    function slider(a, b, st, v, fmt, on) { const w = el('div', 'ad-sl'), r = el('input'), o = el('output', null, fmt(Number(v))); r.type = 'range'; r.min = a; r.max = b; r.step = st; r.value = v; const show = () => { o.textContent = fmt(Number(r.value)); r.style.setProperty('--p', (100 * (r.value - a) / (b - a)) + '%'); }; show(); r.addEventListener('input', () => { show(); on(Number(r.value)); }); w.append(r, o); w.input = r; return w; }
    function chk(label, v, on) { const l = el('label', 'ad-chk'), i = el('input'); i.type = 'checkbox'; i.checked = !!v; i.dataset.k = label; i.addEventListener('change', () => on(i.checked)); l.append(i, el('span', null, label)); return l; }
    function seg(label, opts, v, on) { const g = el('div', 'ad-seg'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label); for (const o of opts) { const b = el('button', null); b.type = 'button'; b.dataset.v = o[0]; b.dataset.k = label + o[0]; if (o[2]) { b.appendChild(svg(o[2], 18)); b.title = o[1]; b.setAttribute('aria-label', o[1]); } else b.textContent = o[1]; b.setAttribute('aria-pressed', String(o[0] === v)); b.addEventListener('click', () => { g.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); on(o[0]); }); g.appendChild(b); } return g; }
    function lab(label, c) { const d = el('div', 'ad-row'); d.append(el('span', 'ad-lab', label), c); return d; }
    function colours(label, v, on, auto) {
      const th = theme(), g = el('div', 'ad-sw'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label); const press = (b) => g.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      if (auto) { const b = el('button', 'ad-auto', 'Auto'); b.type = 'button'; b.dataset.k = label + 'auto'; b.setAttribute('aria-pressed', String(v === undefined)); b.addEventListener('click', () => { press(b); on(undefined); }); g.appendChild(b); }
      th.pal.forEach((c, i) => { const b = el('button', 'ad-c'); b.type = 'button'; b.style.background = c; b.style.color = K.inkOn(c); b.title = K.COLOUR_NAMES[i]; b.setAttribute('aria-label', K.COLOUR_NAMES[i]); b.dataset.k = label + i; b.setAttribute('aria-pressed', String((v || (auto ? 0 : 1)) === i + 1)); b.addEventListener('click', () => { press(b); on(i + 1); }); g.appendChild(b); });
      const own = el('label', 'ad-c ad-own' + (typeof v === 'string' ? ' is-on' : '')), i = el('input'); i.type = 'color'; i.value = K.colour(v, th); i.setAttribute('aria-label', label + ': your own'); own.title = 'Your own colour'; if (typeof v === 'string') own.style.background = v; own.append(svg(I.plus, 14, 2), i); i.addEventListener('input', () => { press(null); own.classList.add('is-on'); own.style.background = i.value; on(i.value); }); g.appendChild(own); return g;
    }
    function sec(title) { const s = el('section', 'ad-sec'); if (title) s.appendChild(el('h3', null, title)); for (let i = 1; i < arguments.length; i++) if (arguments[i]) s.appendChild(arguments[i]); return s; }
    function bar() { const d = el('div', 'ad-bar'); for (const b of arguments) if (b) d.appendChild(b); return d; }
    const iconSvg = (k, size) => svg(K.iconPath(k), size || 22, 1.6);
    function iconGrid(onPick, cls) {
      const w = el('div', 'ad-ig ' + (cls || '')), s = el('input', 'ad-in'), g = el('div', 'ad-tiles is-ic'); s.type = 'search'; s.placeholder = 'Search icons'; s.setAttribute('aria-label', 'Search icons');
      const fill = () => { const q = s.value.trim().toLowerCase(); g.replaceChildren(); for (const k of Object.keys(K.ICONS)) if (!q || (k + ' ' + iconName(k) + ' ' + K.ICONS[k][2]).toLowerCase().includes(q)) { const b = el('button', 'ad-tile'); b.type = 'button'; b.title = iconName(k); b.setAttribute('aria-label', iconName(k)); b.appendChild(iconSvg(k)); b.addEventListener('click', () => onPick(k)); g.appendChild(b); } if (!g.children.length) g.appendChild(el('p', 'ad-none', 'No icon matches. Try a plain word such as “store” or “message”.')); };
      s.addEventListener('input', fill); fill(); w.append(s, g); return w;
    }

    /* ---------------------------------------------------------------- */
    /* palette                                                          */
    /* ---------------------------------------------------------------- */
    function shapeSvg(k, isGroup) {
      if (k === 'icon') return svg('M5 2.500h14v14H5zM9.500 7l2.500-1.500L14.500 7v5l-2.500 1.500L9.500 12zM7 21h10', 30, 1.4);
      const b = isGroup ? { w: 120, h: k === 'lane' ? 46 : k === 'lanev' ? 84 : 76 } : K.SHAPES[k], s = document.createElementNS(NS, 'svg'), put = (d, dash) => { if (!d) return; const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('vector-effect', 'non-scaling-stroke'); if (dash) p.setAttribute('stroke-dasharray', '4 3'); s.appendChild(p); };
      const w = k === 'lanev' ? 56 : b.w, h = k === 'actor' ? 76 : b.h; s.setAttribute('viewBox', '-9 -4 ' + (w + 18) + ' ' + (h + 8)); s.setAttribute('width', 44); s.setAttribute('height', 30); s.setAttribute('aria-hidden', 'true'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.6'); s.setAttribute('stroke-linejoin', 'round');
      if (isGroup) { put(K.rr(0, 0, w, h, /^lane/.test(k) ? 4 : 12), k === 'zone'); if (k === 'lane') put('M26 0V' + h); else if (k === 'lanev') put('M0 20H' + w); else put('M14 18h34'); } else { const q = K.SHAPES[k]; put(q.path(0, 0, w, b.h)); if (q.extra) put(q.extra(0, 0, w, b.h)); }
      return s;
    }
    function tile(label, pic, spec, icon) {
      const b = el('button', 'ad-tile'); b.type = 'button'; b.title = label; b.append(pic, el('span', null, label));
      b.addEventListener('click', (ev) => { if (b.dragged) return; const n = add(Object.assign({}, spec)); if (ev.detail) ui.canvas.focus({ preventScroll: true }); if (n && S.size !== 'l') { S.open = false; if (S.sheet === 'add') sheet(null); layout(); } });
      b.addEventListener('pointerdown', (ev) => {
        if (ev.button || ev.pointerType === 'touch') return; const x0 = ev.clientX, y0 = ev.clientY; let g = null; b.dragged = false; ev.preventDefault();
        const over = (e) => { const r = ui.canvas.getBoundingClientRect(); return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom && !(S.size !== 'l' && ui.pal.contains(document.elementFromPoint(e.clientX, e.clientY))); };
        const mv = (e) => { if (!g && Math.hypot(e.clientX - x0, e.clientY - y0) < 5) return; if (!g) { g = el('div', 'ad-ghost'); g.appendChild(pic.cloneNode(true)); ui.root.appendChild(g); b.dragged = true; } g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px'; const at = toWorld(e.clientX - ui.canvas.getBoundingClientRect().left, e.clientY - ui.canvas.getBoundingClientRect().top), h = over(e) && icon ? hit(at[0], at[1], true) : null; S.hover = h && h.o.type === 'node' ? h.o.id : null; g.classList.toggle('is-over', over(e)); draw(); };
        const up = (e) => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); if (!g) return; g.remove(); setTimeout(() => { b.dragged = false; }, 0); if (e.type === 'pointercancel' || !over(e)) return; const r = ui.canvas.getBoundingClientRect(), at = toWorld(e.clientX - r.left, e.clientY - r.top), t = S.hover && icon && node(S.hover); if (t) { change(null, () => { t.icon = icon; delete t.img; K.fit(t); }); pick([t.id]); } else add(Object.assign({}, spec), at); ui.canvas.focus({ preventScroll: true }); };
        window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
      });
      return b;
    }
    const shapeTile = (k) => tile(K.SHAPES[k].name, shapeSvg(k), { shape: k, text: K.SHAPES[k].name, icon: k === 'icon' ? 'container' : undefined });
    const iconTile = (k) => tile(iconName(k), iconSvg(k, 26), { shape: 'round', icon: k, text: iconName(k) }, k);
    const groupTile = (k) => tile(K.GROUPS[k].name, shapeSvg(k, true), { type: 'group', shape: k, text: k === 'lane' || k === 'lanev' ? 'Team' : k === 'zone' ? 'Boundary' : 'Area' });
    function tiles(title, list, cls) { const g = el('div', 'ad-tiles ' + (cls || '')); list.forEach((t) => g.appendChild(t)); return sec(title, g); }
    function grouped(map, make1) { const by = new Map(); for (const k of Object.keys(map)) { const g = Array.isArray(map[k]) ? map[k][0] : map[k].group; if (!by.has(g)) by.set(g, []); by.get(g).push(make1(k)); } return Array.from(by); }
    function palette() {
      const q = ui.find.value.trim().toLowerCase(), b = ui.palBody; ui.rail.querySelectorAll('[data-p]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.p === S.panel && (S.size === 'l' || S.open || S.sheet === 'add')))); b.replaceChildren(); ui.outline = null;
      ui.findRow.hidden = S.panel === 'outline';
      if (S.panel === 'outline') { ui.outline = el('div', 'ad-out'); b.appendChild(ui.outline); return outline(); }
      if (q) {
        const f = (s) => s.toLowerCase().includes(q), sh = Object.keys(K.SHAPES).filter((k) => f(K.SHAPES[k].name + ' ' + k + ' ' + (SHAPE_WORDS[k] || '') + ' ' + K.SHAPES[k].group)), ic = Object.keys(K.ICONS).filter((k) => f(k + ' ' + iconName(k) + ' ' + K.ICONS[k][2])), gr = Object.keys(K.GROUPS).filter((k) => f(K.GROUPS[k].name + ' container group area zone lane boundary vpc network swimlane'));
        if (sh.length) b.appendChild(tiles('Boxes', sh.map(shapeTile))); if (ic.length) b.appendChild(tiles('Icons', ic.map(iconTile))); if (gr.length) b.appendChild(tiles('Containers', gr.map(groupTile)));
        if (!b.children.length) b.appendChild(el('p', 'ad-none', 'Nothing matches “' + q + '”. Add a plain box and drop your own picture on it.')); return;
      }
      if (S.panel === 'icons') { for (const [g, l] of grouped(K.ICONS, iconTile)) b.appendChild(tiles(g, l)); b.appendChild(el('p', 'ad-tip', 'Drag an icon onto a box to give the box that icon.')); }
      else if (S.panel === 'groups') { b.appendChild(tiles('Containers', Object.keys(K.GROUPS).map(groupTile), 'is-2')); b.appendChild(el('p', 'ad-tip', 'Drop boxes inside a container and they move with it. With several boxes selected, a click puts a container around them.')); b.appendChild(tiles('Words', [textTile('Heading', 26, true), textTile('Label', 15, false)], 'is-2')); }
      else { const order1 = ['Architecture', 'Basic', 'Flowchart', 'BPMN', 'Business'], l = grouped(K.SHAPES, shapeTile).sort((x, y) => order1.indexOf(x[0]) - order1.indexOf(y[0])); for (const [g, t] of l) b.appendChild(tiles(g, t)); }
    }
    const textTile = (name, size, bold) => tile(name, svg(I.text, 26), { type: 'text', text: name, size, bold: bold ? undefined : false });
    /** Everything in the drawing as buttons: the way in for a keyboard or a screen reader. */
    function outline() {
      const o = ui.outline; if (!o) return; const keep = o.contains(document.activeElement) && document.activeElement.dataset.id; o.replaceChildren();
      const item = (x, depth) => { const b = el('button', 'ad-oi'); b.type = 'button'; b.dataset.id = x.id; b.style.paddingLeft = 10 + depth * 14 + 'px'; b.setAttribute('aria-pressed', String(S.sel.has(x.id))); b.append(isEdge(x) ? svg(I.next, 15) : x.icon ? iconSvg(x.icon, 15) : svg(x.type === 'group' ? I.group : x.type === 'text' ? I.text : I.box, 15), el('span', null, nameOf(x) + (isEdge(x) && x.text ? ': ' + first(x.text) : '')));
        b.addEventListener('click', (ev) => { if (ev.shiftKey || ev.ctrlKey || ev.metaKey) { const s = new Set(S.sel); s.has(x.id) ? s.delete(x.id) : s.add(x.id); pick(s); } else { pick([x.id]); reveal([x.id]); } }); return b; };
      const N = S.doc.nodes, walk = (p, d, to) => N.filter((n) => (n.parent || '') === p).sort((a, b) => a.y - b.y || a.x - b.x).forEach((n) => { to.appendChild(item(n, d)); if (n.type === 'group') walk(n.id, d + 1, to); });
      const a = sec('Boxes (' + N.length + ')'), b = sec('Connectors (' + S.doc.edges.length + ')'); walk('', 0, a); S.doc.edges.forEach((e) => b.appendChild(item(e, 0)));
      o.append(a, b, el('p', 'ad-tip', 'Pick a box, then change it or connect it in the panel on the other side.')); if (keep) { const f = o.querySelector('[data-id="' + keep + '"]'); if (f) f.focus(); }
    }

    /* ---------------------------------------------------------------- */
    /* inspector                                                        */
    /* ---------------------------------------------------------------- */
    const same = (list, k, d) => { const v = list.length ? (list[0][k] === undefined ? d : list[0][k]) : d; return list.every((o) => (o[k] === undefined ? d : o[k]) === v) ? v : undefined; };
    function setAll(kind, k, v, off) { const ids = new Set(S.sel); change('insp:' + k + Array.from(ids).join(), (d) => { for (const o of d[kind]) if (ids.has(o.id)) { if (v === undefined || v === off || v === '') { if (k === 'text') o.text = ''; else delete o[k]; } else o[k] = v; if (kind === 'nodes') { K.fit(o); if (o.type === 'text') o.h = K.nodeBox(Object.assign({}, o, { h: 10 })).h; } } }); }
    const later = (fn) => (v) => { fn(v); inspector(); };
    function inspector() {
      const p = ui.insp; if (!p) return; const f = document.activeElement, fk = p.contains(f) && (f.dataset.k || f.textContent), top = p.scrollTop, key = Array.from(S.sel).join() + S.insp; p.replaceChildren();
      const st = S.insp === 'step' && S.doc.steps.find((s) => s.id === S.step);
      if (st) stepPanel(p, st); else { const N = selNodes(), E = selEdges(); if (N.length + E.length === 0) docPanel(p); else if (N.length === 1 && !E.length) nodePanel(p, N[0]); else if (E.length === 1 && !N.length) edgePanel(p, E[0]); else manyPanel(p, N, E); }
      if (inspector.key === key) p.scrollTop = top; else p.scrollTop = 0; inspector.key = key; ui.root.classList.toggle('insp-on', S.size !== 'm' || S.sel.size > 0 || !!st || !!S.setOpen); ui.set.setAttribute('aria-pressed', String(!!S.setOpen && !S.sel.size));
      if (fk) { const g = Array.from(p.querySelectorAll('[data-k]')).find((x) => x.dataset.k === fk) || Array.from(p.querySelectorAll('button')).find((x) => x.textContent === fk); (g || ui.canvas).focus({ preventScroll: true }); }
    }
    const headLine = (icon, t, s) => { const h = el('div', 'ad-ih'); h.append(svg(icon, 18), el('strong', null, t)); if (s) h.appendChild(el('small', null, s)); return h; };
    const acts = (N) => bar(ib('copy', 'Duplicate', '', duplicate), N.length ? ib('up', 'Forward', '', () => order(1), { title: 'Bring forward (Ctrl + ])' }) : null, N.length ? ib('down', 'Back', '', () => order(-1), { title: 'Send back (Ctrl + [)' }) : null, ib('trash', 'Delete', 'is-bad', remove));
    I.up = 'M6 14.500l6-6 6 6';
    /* ---- the key to impacts ---- */
    /** Give the selection a status ('' takes it away). The first one brings the key kept in this browser. */
    function setImpact(id) { const ids = new Set(S.sel); change(null, (d) => { if (id && !d.key) d.key = K.loadKey(); for (const o of d.nodes.concat(d.edges)) if (ids.has(o.id) && o.type !== 'text') { if (id) o.impact = id; else delete o.impact; if (o.from === undefined) K.fit(o); } }); inspector(); }
    function impactSec(list) {
      const key = S.doc.key || K.loadKey(), now = same(list, 'impact', ''), c = el('div', 'ad-chips'); c.setAttribute('role', 'group'); c.setAttribute('aria-label', 'Impact');
      const chip = (id, name, it) => { const b = el('button', 'ad-chipb ad-im'); b.type = 'button'; b.dataset.k = 'impact' + id; b.setAttribute('aria-pressed', String(now === id)); if (it) { const q = el('i'); q.style.background = it.fill; q.style.borderColor = it.line; b.append(q); } b.append(name); b.addEventListener('click', () => setImpact(id)); c.appendChild(b); };
      chip('', 'None'); key.items.forEach((i) => chip(i.id, i.name, i));
      return sec('Impact', c, bar(ib('style', 'Edit the statuses and colours', '', editKey)));
    }
    function editKey() {
      dialog('Key to impacts', K.keyEditor({ get: () => S.doc.key || K.loadKey(), set: (k) => { K.saveKey(k); change('key', (d) => { d.key = k; const on = new Set(k.items.map((i) => i.id)); for (const o of d.nodes.concat(d.edges)) if (o.impact && !on.has(o.impact)) delete o.impact; }); inspector(); } }));
    }
    function impactStory() { const l = K.impactSteps(S.doc); if (!l.length) return say('Give some boxes or lines a status first.'); showAll(); change(null, (d) => { d.steps = l; if (d.anim.mode === 'flow') d.anim.mode = 'walk'; }); S.step = null; S.t = 0; story(); inspector(); say('One step for each status. Undo brings the old steps back.'); }
    function nodePanel(p, n) {
      const set = (k, off) => (v) => setAll('nodes', k, v, off), isN = n.type === 'node', isG = n.type === 'group';
      p.appendChild(headLine(isG ? I.group : n.type === 'text' ? I.text : I.box, isG ? 'Container' : n.type === 'text' ? 'Words' : K.SHAPES[n.shape].name));
      const main = sec('', row('Text', txt(n.text, set('text'), { area: isN ? 2 : n.type === 'text' ? 3 : 0, max: 600 })));
      if (n.type !== 'text') main.appendChild(row(isG ? 'Second line' : 'Technology or role', txt(n.sub, set('sub'), { ph: isG ? 'e.g. eu-west-2' : 'e.g. Java, REST' })));
      if (isN && !n.icon && !n.img && !DEFAULT_NAMES.has(n.text)) { const g = K.guessIcon(n.text); if (g) { const b = el('button', 'ad-sug'); b.type = 'button'; b.append(iconSvg(g, 20), el('span', null, 'Use the “' + iconName(g) + '” icon?')); b.addEventListener('click', () => { change(null, () => { n.icon = g; K.fit(n); }); inspector(); }); main.appendChild(b); } }
      p.appendChild(main);
      if (n.type !== 'text') p.appendChild(impactSec([n]));
      const col = sec('Look', n.impact ? el('p', 'ad-tip', 'The status gives the colours. Choose None to pick your own.') : lab('Colour', colours('Colour', n.color, set('color'))));
      if (isN && !n.impact) col.appendChild(lab('Fill', seg('Fill', [['soft', 'Soft'], ['solid', 'Solid'], ['outline', 'Outline']], n.fill || 'soft', set('fill', 'soft'))));
      if (isG) col.appendChild(row('Kind', pickList(Object.keys(K.GROUPS).map((k) => [k, K.GROUPS[k].name]), n.shape, set('shape'))));
      if (n.type === 'text') col.appendChild(bar(chk('Bold', n.bold !== false, (v) => setAll('nodes', 'bold', v, true)), chk('Centred', n.align === 'center', (v) => setAll('nodes', 'align', v ? 'center' : undefined))));
      const sz = isG ? 14 : n.type === 'text' ? 18 : 15; col.appendChild(row('Text size', slider(9, n.type === 'text' ? 60 : 32, 1, n.size || sz, (v) => v + ' px', set('size', sz)))); p.appendChild(col);
      if (isN) {
        const pic = el('div', 'ad-pic'), now = el('span', 'ad-now'); if (n.img) { const im = el('img'); im.src = n.img; im.alt = ''; now.appendChild(im); } else if (n.icon) now.appendChild(iconSvg(n.icon, 24)); else now.textContent = '–';
        const grid = el('div'); grid.hidden = !S.icons; if (S.icons) grid.appendChild(iconGrid((k) => { change(null, () => { n.icon = k; delete n.img; K.fit(n); }); S.icons = false; inspector(); }));
        const own = ib('open', 'Picture', '', () => pickFile('image/*', async (fl) => { try { const q = await smallPicture(fl); change(null, () => { const m = node(n.id); if (m) { m.img = q.src; delete m.icon; K.fit(m); } }); inspector(); } catch (e) { say('That picture could not be read.', 'bad'); } }));
        const ch = ib('icons', n.icon ? 'Change' : 'Choose', '', () => { S.icons = !S.icons; inspector(); }); own.title = 'Use your own picture or logo'; ch.setAttribute('aria-expanded', String(!!S.icons)); ch.dataset.k = 'icon-choose';
        pic.append(now, ch, own); if (n.icon || n.img) pic.appendChild(ib('close', 'Remove the icon', 'is-ic', () => { change(null, () => { delete n.icon; delete n.img; }); inspector(); }));
        const s = sec('Icon', pic, grid); if ((n.icon || n.img) && !K.SHAPES[n.shape].label) s.appendChild(chk('Icon above the text', n.iconPos === 'top', (v) => setAll('nodes', 'iconPos', v ? 'top' : undefined))); p.appendChild(s);
        const q = el('div', 'ad-chips'); BADGES.forEach(([t, c]) => { const b = el('button', 'ad-chipb', t); b.type = 'button'; b.setAttribute('aria-pressed', String(n.badge === t)); b.dataset.k = 'badge' + t; b.addEventListener('click', () => { change(null, () => { if (n.badge === t) { delete n.badge; delete n.badgeColor; } else { n.badge = t; n.badgeColor = c; } }); inspector(); }); q.appendChild(b); });
        const bs = sec('Badge', q, row('Badge text', txt(n.badge, set('badge'), { max: 20, ph: 'e.g. v2, Q3' }))); if (n.badge) bs.appendChild(lab('Badge colour', colours('Badge colour', n.badgeColor || 5, set('badgeColor')))); p.appendChild(bs);
        const gs = grouped(K.SHAPES, (k) => [k, K.SHAPES[k].name]).map((g) => ({ group: g[0], list: g[1] }));
        p.appendChild(sec('Shape', row('Shape', pickList(gs, n.shape, (k) => { change(null, () => { const a = K.SHAPES[n.shape], b = K.SHAPES[k], c = mid(n); if (Math.abs(n.w - a.w) < 1 || a.label || b.label || k === 'circle') { n.w = b.w; n.h = b.h; } else n.h = Math.max(n.h, b.h); n.shape = k; K.fit(n); n.x = c[0] - n.w / 2; n.y = c[1] - n.h / 2; }); inspector(); })), chk('Dashed outline', n.dash, (v) => setAll('nodes', 'dash', v || undefined))));
      }
      if (n.type !== 'text') p.appendChild(connectTo(n));
      p.appendChild(sec('', acts([n])));
    }
    function connectTo(n) {
      const s = pickList([['', 'Choose…']].concat(S.doc.nodes.filter((m) => m.type !== 'text').map((m) => [m.id, m === n ? nameOf(m) + ' (itself)' : nameOf(m)])), '', (v) => { if (v) { connect(n.id, v); say('Connected to ' + nameOf(node(v))); } });
      return sec('Connect', row('Connect to…', s), bar(ib('next', 'Add the next box', '', () => addNext(n, null, null, { edit: true }), { title: 'Add a connected box (Tab)' })));
    }
    const LINES = [['solid', 'Solid', 'M3 12h18'], ['dashed', 'Dashed', 'M3 12h4M10 12h4M17 12h4'], ['dotted', 'Dotted', 'M4 12h.01M8 12h.01M12 12h.01M16 12h.01M20 12h.01']], ROUTES = [['ortho', 'Square corners', 'M3 6h9v12h9'], ['curve', 'Curved', 'M3 6c12 0 6 12 18 12'], ['straight', 'Straight', 'M4 6l16 12']];
    function edgeLook(E) {
      const set = (k, off) => (v) => setAll('edges', k, v, off), heads = K.HEADS;
      return [sec('Movement', row('What moves', pickList(K.FLOWS, same(E, 'flow', 'dots'), later((v) => { setAll('edges', 'flow', v); S.motion = true; clock(true); }))), same(E, 'flow', 'dots') === 'none' ? null : lab('Direction', seg('Direction', [[0, 'Forward'], [1, 'Back'], [2, 'Both']], same(E, 'rev', 0), set('rev', 0))), same(E, 'flow', 'dots') === 'none' ? null : row('Speed', slider(0.25, 3, 0.25, same(E, 'speed', 1) || 1, (v) => v + '×', set('speed', 1)))),
        sec('Line', E.every((e) => e.impact) ? el('p', 'ad-tip', 'The status gives the colour. Choose None to pick your own.') : lab('Colour', colours('Colour', same(E, 'color'), set('color'), true)), lab('Style', seg('Line style', LINES, same(E, 'line', 'solid'), set('line', 'solid'))), lab('Route', seg('Route', ROUTES, same(E, 'route', 'ortho'), set('route', 'ortho'))), row('Width', slider(1, 6, 0.5, same(E, 'width', 2) || 2, (v) => v + ' px', set('width', 2))),
          row('Start', pickList(heads, same(E, 'a0', 'none'), set('a0', 'none'))), row('End', pickList(heads, same(E, 'a1', 'arrow'), set('a1', 'arrow'))))];
    }
    function edgePanel(p, e) {
      p.appendChild(headLine(I.next, 'Connector', nameOf(e))); p.appendChild(sec('', row('Label', txt(e.text, (v) => setAll('edges', 'text', v), { ph: 'What goes along it, and how' })))); p.appendChild(impactSec([e]));
      edgeLook([e]).forEach((s) => p.appendChild(s));
      p.appendChild(sec('Ends', bar(ib('swap', 'Swap direction', '', () => { change(null, () => { [e.from, e.to] = [e.to, e.from]; [e.fs, e.ts] = [e.ts, e.fs]; if (!e.fs) delete e.fs; if (!e.ts) delete e.ts; if (e.lp !== undefined) e.lp = 1 - e.lp; }); inspector(); }), e.fs || e.ts || e.lp !== undefined ? ib('wand', 'Automatic sides', '', () => { change(null, () => { delete e.fs; delete e.ts; delete e.lp; }); inspector(); }, { title: 'Let the tool choose the sides and the place of the label' }) : null)));
      p.appendChild(sec('', acts([])));
    }
    function manyPanel(p, N, E) {
      p.appendChild(headLine(I.multi, many(N.length + E.length, 'item') + ' selected', [N.length && many(N.length, 'box', 'boxes'), E.length && many(E.length, 'connector')].filter(Boolean).join(', ')));
      const T = tops(N); if (T.length > 1) { const g = el('div', 'ad-al'); [['al', 'Align left'], ['ac', 'Align centres'], ['ar', 'Align right'], ['at', 'Align tops'], ['am', 'Align middles'], ['ab', 'Align bottoms'], ['dh', 'Space out evenly, across'], ['dv', 'Space out evenly, down']].forEach(([k, t]) => { const b = ib(k, t, 'is-ic', () => align(k)); b.dataset.k = k; if (k[0] === 'd') b.disabled = T.length < 3; g.appendChild(b); }); p.appendChild(sec('Line up', g, bar(ib('group', 'Put in a container', '', () => add({ type: 'group', shape: 'area', text: 'Container' }, null, { edit: true }))))); }
      const I0 = N.filter((n) => n.type !== 'text').concat(E); if (I0.length) p.appendChild(impactSec(I0));
      const B = N.filter((n) => n.type === 'node'); if (N.length) { const worn = N.every((n) => n.impact), s = sec('Boxes', worn ? el('p', 'ad-tip', 'The status gives the colours. Choose None to pick your own.') : lab('Colour', colours('Colour', same(N, 'color'), (v) => setAll('nodes', 'color', v)))); if (B.length && !worn) s.appendChild(lab('Fill', seg('Fill', [['soft', 'Soft'], ['solid', 'Solid'], ['outline', 'Outline']], same(B, 'fill', 'soft'), (v) => setAll('nodes', 'fill', v, 'soft')))); if (B.length) s.appendChild(row('Text size', slider(9, 32, 1, same(B, 'size', 15) || 15, (v) => v + ' px', (v) => setAll('nodes', 'size', v)))); p.appendChild(s); }
      if (E.length) edgeLook(E).forEach((s) => p.appendChild(s));
      p.appendChild(sec('Story', bar(ib('plus', 'Add a step from the selection', '', addStep)))); p.appendChild(sec('', acts(N)));
    }
    function stepPanel(p, s) {
      const i = S.doc.steps.indexOf(s), upd = (k) => (v) => { change('step:' + k + s.id, () => { s[k] = v; }); const c = ui.steps.querySelector('[data-id="' + s.id + '"]'); if (c) { c.querySelector('.ad-stept').textContent = s.title || 'Step ' + (i + 1); c.querySelector('small').textContent = s.secs + ' s · ' + many(s.items.length, 'item'); } const j = sceneStep(s.id); if (S.preview && j >= 0) S.t = K.stepMoment(playScene(), j); clock(true); caption(true); };
      p.appendChild(headLine(I.film, 'Step ' + (i + 1) + ' of ' + S.doc.steps.length)); p.appendChild(sec('', row('Title', txt(s.title, upd('title'), { max: 160 })), row('Caption', txt(s.text, upd('text'), { area: 3, max: 400, ph: 'One sentence the audience should remember' })), row('Seconds', slider(1, 12, 0.5, s.secs, (v) => v + ' s', upd('secs')))));
      const l = el('div', 'ad-chips'); s.items.map(thing).filter(Boolean).forEach((o) => { const b = el('button', 'ad-chipb', nameOf(o)); b.type = 'button'; b.title = 'Take “' + nameOf(o) + '” out of this step'; b.appendChild(svg(I.close, 12, 2)); b.addEventListener('click', () => { change(null, () => { s.items = s.items.filter((x) => x !== o.id); }); story(); goStep(s.id, true); }); l.appendChild(b); });
      p.appendChild(sec('In this step', s.items.length ? l : el('p', 'ad-tip', 'Nothing yet. Select boxes and lines, then press “Add to step ' + (i + 1) + '” below the canvas.')));
      p.appendChild(sec('', bar(ib('left', 'Earlier', '', () => moveStep(s.id, i - 1)), ib('right', 'Later', '', () => moveStep(s.id, i + 1)), ib('trash', 'Delete step', 'is-bad', () => dropStep(s.id))), bar(ib('check', 'Done', '', () => { S.insp = 'sel'; S.step = null; showAll(); pick([]); markStep(); if (S.sheet) sheet(null); }))));
    }
    function docPanel(p) {
      const d = S.doc, set = (k) => (v) => { change('doc:' + k, (q) => { q[k] = v; }); };
      p.appendChild(headLine(I.style, 'Diagram')); p.appendChild(sec('', row('Title', txt(d.title, set('title'), { max: 200, ph: 'What the reader should learn' })), row('Subtitle', txt(d.subtitle, set('subtitle'))), row('Footer', txt(d.meta, set('meta'), { max: 160, ph: 'v1.0 · Draft · Owner' }))));
      const g = el('div', 'ad-th'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Theme');
      for (const k of Object.keys(K.THEMES)) { const t = K.THEMES[k], b = el('button', 'ad-theme'); b.type = 'button'; b.dataset.k = 'theme' + k; b.setAttribute('aria-pressed', String(d.theme === k)); const s = el('span', 'ad-thp'); s.style.background = t.bg; t.pal.slice(0, 4).forEach((c) => { const q = el('i'); q.style.background = c; s.appendChild(q); }); b.append(s, el('span', null, t.name)); b.addEventListener('click', () => { set('theme')(k); inspector(); caption(true); }); g.appendChild(b); }
      const br = el('div', 'ad-brand'), i = el('input'); i.type = 'color'; i.value = d.brand || theme().accent; i.id = 'ad-brand'; i.dataset.k = 'brand'; i.addEventListener('input', () => { set('brand')(i.value); if (!br.querySelector('button')) br.appendChild(clr); }); const clr = ib('close', 'Use the theme’s own colour', 'is-ic', () => { set('brand')(''); inspector(); }); const bl = el('label', null, 'Brand colour'); bl.htmlFor = 'ad-brand'; br.append(bl, i); if (d.brand) br.appendChild(clr);
      p.appendChild(sec('Look', g, br, el('p', 'ad-tip', 'The brand colour replaces the first colour of the theme everywhere it is used.')));
      p.appendChild(sec('Key to impacts', el('p', 'ad-tip', 'Select boxes or lines and choose Impact to show what is removed, modified, introduced or unchanged. The colours are yours to set, once for all your diagrams.'), bar(ib('style', 'Statuses and colours', '', editKey), ib('film', 'Tell it status by status', '', impactStory))));
      if (K.layout) p.appendChild(sec('Direction', lab('Reads', seg('Reads', [['LR', 'Left to right'], ['TB', 'Top to bottom']], d.dir || 'LR', set('dir'))), bar(ib('tidy', 'Tidy up', '', () => tidy(S.doc.dir || 'LR')))));
      const rv = el('div', 'ad-review'); rv.setAttribute('aria-live', 'polite'); const run = ib('check', S.checked ? 'Check again' : 'Check the diagram', 'is-wide', () => { S.checked = true; review(rv); run.querySelector('.ad-bl').textContent = 'Check again'; }); run.dataset.k = 'check'; p.appendChild(sec('Review', el('p', 'ad-tip', 'Looks for what a reviewer would ask about first.'), run, rv)); if (S.checked) review(rv);
    }
    /** What an experienced reviewer would raise, with the boxes and lines concerned. */
    function findings() {
      const d = S.doc, B = d.nodes.filter((n) => n.type === 'node'), out = [], add1 = (title, text, list) => { if (list.length) out.push({ title, text, list }); }, linked = new Set(); d.edges.forEach((e) => { linked.add(e.from); linked.add(e.to); }); d.nodes.forEach((n) => { if (linked.has(n.id) && n.type === 'group') inside([n.id]).forEach((i) => linked.add(i)); });
      const zones = (id) => { const l = []; let n = node(id), k = 0; if (n && n.type === 'group' && n.shape === 'zone') l.push(n.id); while (n && n.parent && k++ < 20) { n = node(n.parent); if (n && n.shape === 'zone') l.push(n.id); } return l; };
      const bare = d.edges.filter((e) => !e.text.trim()), cross = bare.filter((e) => { const a = zones(e.from), b = zones(e.to); return b.some((z) => !a.includes(z)) || a.some((z) => !b.includes(z)); }), quiet = new Set(cross.map((e) => e.id)), dec = bare.filter((e) => !quiet.has(e.id) && /^(diamond|gateway)$/.test((node(e.from) || {}).shape || '')); dec.forEach((e) => quiet.add(e.id));
      add1('Boundary crossed without a word', 'Lines over a boundary are where the security questions start. Say the protocol and who may call.', cross);
      add1('Decision without an answer', 'Each way out of a decision needs its answer: Yes, No, Over £10,000.', dec);
      add1('Connectors without a label', 'A bare arrow means “something happens”. Name what travels along it, and how: “Places order, HTTPS”.', bare.filter((e) => !quiet.has(e.id)));
      if (B.length > 1) add1('Boxes nothing connects to', 'Either a line is missing or the box belongs in another diagram.', B.filter((n) => !linked.has(n.id) && !/^(note)$/.test(n.shape)));
      add1('Boxes still called what they were born as', 'Name the thing in the reader’s words, not the shape’s.', B.filter((n) => DEFAULT_NAMES.has(first(n.text)) || !n.text.trim()));
      const names = new Map(); B.forEach((n) => { const k = first(n.text).trim().toLowerCase(); if (k && !DEFAULT_NAMES.has(first(n.text))) names.set(k, (names.get(k) || []).concat(n)); }); add1('The same name twice', 'If it is one thing, draw it once. If it is two, tell them apart in the name.', [].concat(...Array.from(names.values()).filter((l) => l.length > 1)));
      const tech = B.filter((n) => !n.sub && !/^(actor|start|end|event|gateway|gatewayp|diamond|note|icon)$/.test(n.shape)); if (tech.length && B.some((n) => n.sub || /^(cylinder|queue|component|cube)$/.test(n.shape))) add1('No technology or role given', 'One line under the name (“Java, 3 instances” or “Finance team”) answers the next question in advance.', tech);
      if (B.length > 20) out.push({ title: B.length + ' boxes in one view', text: 'People follow about twenty. Keep one picture for the overview and give each busy container its own diagram.', list: [] });
      if (!d.title.trim() && B.length) out.push({ title: 'No title', text: 'State the message, not the type: “Orders survive a payment outage” beats “Architecture diagram”.', list: [] });
      return out;
    }
    function review(box) {
      const F = findings(); box.replaceChildren(el('p', 'ad-rs', !S.doc.nodes.length ? 'Nothing drawn yet.' : F.length ? many(F.length, 'point') + ' to consider' : 'Nothing to raise. Tell it aloud once as a story; if you stumble, so will the reader.'));
      for (const f of F) { const d = el('div', 'ad-find'); d.append(el('strong', null, f.title), el('p', null, f.text)); if (f.list.length) { const c = el('div', 'ad-chips'); const put = (l) => l.forEach((o) => { const b = el('button', 'ad-chipb', isEdge(o) || o.text.trim() ? nameOf(o) : 'Unnamed'); b.type = 'button'; b.addEventListener('click', () => { pick([o.id]); reveal([o.id]); }); c.appendChild(b); }); put(f.list.slice(0, 6)); if (f.list.length > 6) { const m = el('button', 'ad-chipb', '+ ' + (f.list.length - 6) + ' more'); m.type = 'button'; m.addEventListener('click', () => { m.remove(); put(f.list.slice(6)); }); c.appendChild(m); } d.appendChild(c); } box.appendChild(d); }
    }

    /* ---------------------------------------------------------------- */
    /* dialogs and menus                                                */
    /* ---------------------------------------------------------------- */
    function dialog(title, body, cls) {
      closeEdit(true); stopPlay(); ui.opts.open = false; const D = ui.dlg; D.className = 'ad-dlg ' + (cls || ''); const h = el('div', 'ad-dh'), t = el('h2', null, title); t.id = 'ad-dt'; D.setAttribute('aria-labelledby', 'ad-dt'); h.append(t, ib('close', 'Close', 'is-ic', () => D.close())); const b = el('div', 'ad-db'); b.appendChild(body); D.replaceChildren(h, b); if (!D.open) D.showModal(); return D;
    }
    function pickFile(accept, fn) { const i = el('input'); i.type = 'file'; i.accept = accept; i.addEventListener('change', () => { if (i.files[0]) fn(i.files[0]); }); i.click(); }
    function menu(items, x, y, from) {
      closeMenu(); const m = ui.menu = el('div', 'ad-menu'); m.setAttribute('role', 'menu');
      items.filter(Boolean).forEach((q) => { if (q === '-') { const h = el('hr'); m.appendChild(h); return; } const b = ib(q[0], q[1], '', () => { closeMenu(); q[2](); }); b.setAttribute('role', 'menuitem'); if (q[3]) b.appendChild(el('kbd', null, q[3])); m.appendChild(b); });
      ui.root.appendChild(m); const r = m.getBoundingClientRect(); m.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px'; m.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px'; m.from = from; const B = Array.from(m.querySelectorAll('button')); B[0].focus({ preventScroll: true });
      m.addEventListener('keydown', (ev) => { const i = B.indexOf(document.activeElement); if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); ev.stopPropagation(); B[(i + (ev.key === 'ArrowDown' ? 1 : B.length - 1)) % B.length].focus(); } if (ev.key === 'Tab') closeMenu(); });
    }
    function closeMenu() { const m = ui.menu; if (!m) return; ui.menu = null; const back = m.contains(document.activeElement); m.remove(); if (back) (m.from || ui.canvas).focus({ preventScroll: true }); }
    const under = (b) => { const r = b.getBoundingClientRect(); return [r.left, r.bottom + 6]; };
    function context(ev) {
      ev.preventDefault(); if (S.drag || S.playing) return; stopPlay(); closeEdit(true); const [px, py] = local(ev), w = toWorld(px, py), f = ev.clientX || ev.clientY ? hit(w[0], w[1]) : null; if (f && !S.sel.has(f.o.id)) pick([f.o.id]); else if (!f && S.sel.size && (ev.clientX || ev.clientY)) pick([]); const o = only(), N = selNodes();
      menu(S.sel.size ? [o ? ['edit', isEdge(o) ? 'Edit the label' : 'Edit the text', () => startEdit(o.id), 'Enter'] : null, o && o.type === 'node' ? ['next', 'Add the next box', () => addNext(o, null, null, { edit: true }), 'Tab'] : null, N.length ? ['copy', 'Duplicate', duplicate, 'Ctrl D'] : null, N.length ? ['copy', 'Copy', copyNow, 'Ctrl C'] : null, N.length > 1 ? ['group', 'Put in a container', () => add({ type: 'group', shape: 'area', text: 'Container' }, null, { edit: true }), 'Ctrl G'] : null, '-', N.length ? ['up', 'Bring forward', () => order(1), 'Ctrl ]'] : null, N.length ? ['down', 'Send back', () => order(-1), 'Ctrl ['] : null, ['plus', 'Add a step from the selection', addStep], '-', ['trash', 'Delete', remove, 'Del']]
        : [['plus', 'Add a box here', () => add({ shape: 'round' }, w, { edit: true })], S.clip ? ['copy', 'Paste here', () => insert(JSON.parse(S.clip), w)] : null, ['multi', 'Select everything', () => pick(S.doc.nodes.concat(S.doc.edges).map((x) => x.id)), 'Ctrl A'], ['fit', 'Fit to the window', () => fit(true), 'Ctrl 0'], K.layout ? ['tidy', 'Tidy up', () => tidy(S.doc.dir || 'LR')] : null], ev.clientX || ui.canvas.getBoundingClientRect().left + S.W / 2, ev.clientY || ui.canvas.getBoundingClientRect().top + S.H / 2);
    }
    function templates() {
      const w = el('div', 'ad-tpls'), T = K.TEMPLATES || [{ id: 'sample', name: 'Online order', group: 'Examples', blurb: 'A container view with one boundary.', doc: SAMPLE }], by = new Map(); T.forEach((t) => { if (!by.has(t.group)) by.set(t.group, []); by.get(t.group).push(t); });
      const io2 = new IntersectionObserver((l) => l.forEach((x) => { if (x.isIntersecting) { io2.unobserve(x.target); x.target.show(); } }), { rootMargin: '200px' });
      const find = el('input', 'ad-in'); find.type = 'search'; find.placeholder = 'Search templates'; find.setAttribute('aria-label', 'Search templates'); if (T.length > 6) w.appendChild(find);
      for (const [g, l] of by) {
        const s = sec(g), grid = el('div', 'ad-tgrid');
        for (const t of l) {
          const b = el('button', 'ad-tpl'), c = el('canvas'); b.type = 'button'; c.width = 560; c.height = 340; c.setAttribute('aria-hidden', 'true'); b.append(c, el('strong', null, t.name), el('span', null, t.blurb || '')); b.words = (t.name + ' ' + t.blurb + ' ' + g).toLowerCase(); let raf = 0, sc, F;
          const one = (t1) => { const x = c.getContext('2d'); x.setTransform(560 / F[0], 0, 0, 560 / F[0], 0, 0); K.drawFrame(K.canvasPainter(x), sc, sc.mode === 'flow' ? t1 : K.fullMoment(sc), F[0], F[1], { still: true, ft: t1 }); };
          c.show = () => { try { const d = K.normalise(t.doc()); d.title = d.meta = ''; d.anim.mode = 'flow'; d.anim.numbers = false; d.nodes.forEach((n) => K.fit(n)); sc = K.diagramScene(d); const f = K.frameSize(sc, 'auto'); F = f.LW / f.LH > 560 / 340 ? [f.LW, f.LW * 340 / 560] : [f.LH * 560 / 340, f.LH]; one(0.6); } catch (e) { c.remove(); } };
          const off = () => { cancelAnimationFrame(raf); raf = 0; }; b.addEventListener('pointerenter', () => { if (!sc || RM.matches || raf) return; const t0 = performance.now(), run = (n) => { one(0.6 + (n - t0) / 1000); raf = c.isConnected ? requestAnimationFrame(run) : 0; }; raf = requestAnimationFrame(run); }); b.addEventListener('pointerleave', off);
          b.addEventListener('click', () => { off(); ui.dlg.close(); loadDoc(t.doc(), '“' + t.name + '” opened. Undo brings your last drawing back.'); }); io2.observe(c); grid.appendChild(b);
        }
        s.appendChild(grid); w.appendChild(s);
      }
      find.addEventListener('input', () => { const q = find.value.trim().toLowerCase(); w.querySelectorAll('.ad-tpl').forEach((b) => { b.hidden = !!q && !b.words.includes(q); }); w.querySelectorAll('.ad-sec').forEach((s) => { s.hidden = !s.querySelector('.ad-tpl:not([hidden])'); }); });
      dialog('Start from a template', w, 'is-wide');
    }
    async function openText(t, name) {
      t = String(t || '').replace(/^\uFEFF/, '').trim(); if (!t) throw new Error('There is nothing in it.'); let raw = null, notes = [];
      if (t[0] === '{') { let j; try { j = JSON.parse(t); } catch (e) { throw new Error('This is not a complete JSON file.'); } raw = j.nodes ? j : j.doc && j.doc.nodes ? j.doc : null; if (!raw) throw new Error('This JSON file is not a diagram from this tool.'); }
      else if (t[0] === '<') { if (!K.fromDrawio) throw new Error('draw.io files cannot be read just now.'); raw = await K.fromDrawio(t); }
      else if (/^\s*sequenceDiagram\b/m.test(t)) throw new Error('This is a sequence diagram. Paste it into the Animated Sequence Diagram Maker at /architecture/sequence-diagram/.');
      else { if (!K.parseFlow) throw new Error('Diagram text cannot be read just now.'); const r = K.parseFlow(t); raw = r.doc; notes = r.notes || []; }
      if (!raw || !raw.nodes || !raw.nodes.length) throw new Error('No boxes were found in it.');
      loadDoc(raw, (name ? '“' + name + '” opened' : 'Drawn') + ': ' + many(raw.nodes.length, 'box', 'boxes') + (notes.length ? ', ' + many(notes.length, 'line') + ' not understood' : '') + '. Undo brings your last drawing back.'); return notes;
    }
    async function openFile(f, at) { if (/^image\//.test(f.type) && !/xml/.test(f.type) || /\.(png|jpe?g|webp|gif|svg)$/i.test(f.name)) { const d = K.takeInside && /png|svg/i.test(f.type + f.name) ? await K.takeInside(f) : null; if (!d) return addPicture(f, at); loadDoc(d, '“' + f.name + '” held a diagram, and it is open. Undo brings your last drawing back.'); if (ui.dlg.open) ui.dlg.close(); return; } try { await openText(await f.text(), f.name); if (ui.dlg.open) ui.dlg.close(); } catch (e) { if (ui.dlg.open && ui.imp) { ui.imp.textContent = e.message; ui.imp.hidden = false; } else say(f.name + ': ' + e.message, 'bad'); } }
    function importer() {
      const w = el('div', 'ad-imp'), ta = el('textarea', 'ad-in'); ta.rows = 9; ta.spellcheck = false; ta.placeholder = 'flowchart LR\n  Shop[Web shop] -->|Places order| API(Order API)\n  API --> DB[(Orders)]'; ta.setAttribute('aria-label', 'Diagram text');
      const f = ib('open', 'Choose a file', 'is-main', () => pickFile('.json,.drawio,.xml,.mmd,.mermaid,.txt,.md,image/*', openFile)); ui.imp = el('p', 'ad-err'); ui.imp.hidden = true; ui.imp.setAttribute('role', 'alert');
      const go1 = ib('check', 'Draw it', 'is-main', async () => { try { const n = await openText(ta.value); if (n.length) { ui.imp.hidden = false; ui.imp.textContent = 'Drawn, but not understood: ' + n.slice(0, 4).map((x) => 'line ' + x.line + ', ' + x.message).join('; '); } else ui.dlg.close(); } catch (e) { ui.imp.textContent = e.message; ui.imp.hidden = false; } });
      w.append(el('p', null, 'Open a file saved here (.json)' + (K.fromDrawio ? ', a draw.io file (.drawio or .xml), a PNG or SVG that was saved here with the diagram inside' : '') + ', or a text file with a Mermaid flowchart. Any other picture is added to the drawing as a picture. It is read in this browser and not uploaded. You can also drop it on the canvas.'), bar(f)); if (K.parseFlow) w.append(el('h3', null, 'Or paste Mermaid text'), ta, bar(go1)); w.appendChild(ui.imp); dialog('Open or import', w);
    }
    function exporter() { if (!S.doc.nodes.length) return say('There is nothing to export yet.'); dialog('Export', K.exportPanel({ getScene: () => K.diagramScene(S.doc), getName: () => (S.doc.title || 'diagram').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'diagram', getDoc: () => S.doc, kind: 'diagram' }), 'is-side'); }
    async function share() {
      if (!S.doc.nodes.length) return say('There is nothing to share yet.'); const pics = S.doc.nodes.filter((n) => n.img).length, d = copyDoc(S.doc); d.nodes.forEach((n) => { delete n.img; }); let url; try { url = await K.shareLink('d', d); } catch (e) { return say('The link could not be made: ' + e.message, 'bad'); }
      const w = el('div', 'ad-share'), i = el('input', 'ad-in'); i.readOnly = true; i.value = url; i.setAttribute('aria-label', 'Link to this diagram'); const c = ib('copy', 'Copy the link', 'is-main', async () => { try { await navigator.clipboard.writeText(url); } catch (e) { i.select(); document.execCommand('copy'); } c.querySelector('.ad-bl').textContent = 'Copied'; ui.live.textContent = 'Link copied'; });
      w.append(el('p', null, 'The whole diagram is inside the link itself. Nothing is stored on a server, so whoever has the link has a copy of the drawing as it is now; later changes need a new link.'), i, bar(c)); if (pics) w.appendChild(el('p', 'ad-warn', many(pics, 'picture') + ' of your own ' + (pics === 1 ? 'is' : 'are') + ' left out, as pictures would make the link too long. Send the .json file from Export to keep them.')); if (url.length > 8000) w.appendChild(el('p', 'ad-warn', 'This link is ' + url.length.toLocaleString('en-GB') + ' characters long. Some chat and email programs cut links that long; the .json file from Export is safer.')); dialog('Share link', w);
    }
    function present() { if (!S.doc.nodes.length) return; closeEdit(true); stopPlay(); K.present(K.diagramScene(S.doc), { onClose: () => ui.canvas.focus({ preventScroll: true }) }); }
    function help() {
      const w = el('div', 'ad-help'), mac = /Mac|iP(ad|hone)/.test(navigator.platform), C = mac ? '⌘' : 'Ctrl', t = (title, l) => { const s = sec(title), d = el('dl'); l.forEach(([k, v]) => { const dt = el('dt'); k.split(' ').forEach((x) => dt.appendChild(el('kbd', null, x.replace(/_/g, ' ')))); d.append(dt, el('dd', null, v)); }); s.appendChild(d); w.appendChild(s); };
      t('Drawing', [['Double-click', 'Add a box, or edit the text of what is there'], ['Tab', 'Add the next connected box and type its name'], ['Enter', 'Edit the text; Shift + Enter starts a new line'], ['Drag_a_dot', 'Connect to another box, or let go on empty canvas for a new one'], ['Click_a_dot', 'Add a connected box on that side'], [C + ' G', 'Put the selection in a container']]);
      t('Selecting and moving', [['Shift Click', 'Add to the selection'], ['Drag', 'On empty canvas: select an area. Inside a container hold Shift'], ['Arrows', 'Move by 1 px; with Shift by 10'], ['Alt Drag', 'Move a copy'], [C + ' Drag', 'Move without snapping'], [C + ' D', 'Duplicate'], [C + ' C', 'Copy; paste with ' + C + ' V, also a picture from the clipboard'], [C + ' ]', 'Bring forward; ' + C + ' [ sends back'], ['Delete', 'Remove']]);
      t('View', [['Space Drag', 'Move around; so do the wheel and two fingers'], [C + ' Wheel', 'Zoom; so does a pinch'], [C + ' 0', 'Fit to the window'], [C + ' Z', 'Undo; with Shift, redo'], ['Esc', 'Stop, deselect, leave the full screen'], ['?', 'This list']]);
      w.appendChild(el('p', 'ad-tip', 'Without a mouse: the Outline panel lists every box and connector as a button. Pick one, then use “Connect to…” and the other fields in the panel beside the canvas.')); dialog('Keyboard and mouse', w, 'is-wide');
    }

    /* ---------------------------------------------------------------- */
    /* layout of the tool                                               */
    /* ---------------------------------------------------------------- */
    function layout() {
      const w = ui.root.clientWidth, size = w >= 1080 ? 'l' : w >= 660 ? 'm' : 's', was = S.size; S.size = size;
      for (const k of ['s', 'm', 'l']) ui.root.classList.toggle('ad-' + k, k === size); ui.root.classList.toggle('is-open', size === 'l' ? S.panel && !S.shut : size === 'm' ? S.open : S.sheet === 'add');
      for (const k of ['add', 'style', 'story']) ui.root.classList.toggle('sheet-' + k, size === 's' && S.sheet === k); ui.tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === S.sheet)));
      if (was !== size) { if (size !== 's') S.sheet = null; palette(); ctxbar(); inspector(); } resize();
    }
    function sheet(k) { S.sheet = S.sheet === k ? null : k; if (k === 'add') palette(); layout(); if (S.sheet === 'style') inspector(); ctxbar(); lift(); }
    /** Keep the drawing in the part of the canvas a sheet leaves free. */
    function lift() { const e = { add: ui.pal, style: ui.insp, story: ui.story }[S.sheet], low = S.size === 's' && e ? Math.min(e.offsetHeight, S.H * 0.7) : 0; if (low === S.low) return; S.low = low; ui.stage.style.setProperty('--low', low + 'px'); const o = selNodes(); if (S.fitted) fit(true); else if (o.length) keepInView(K.union(o)); }
    function openPanel(p) { if (S.size === 'l') { if (S.panel === p) S.shut = !S.shut; else S.shut = false; } else if (S.size === 'm') S.open = !(S.open && S.panel === p); S.panel = p; ui.find.value = ''; layout(); palette(); }
    function full(on) { S.full = on; ui.root.classList.toggle('ad-full', on); document.documentElement.classList.toggle('ad-lock', on); ui.full.replaceChildren(svg(on ? I.small : I.full), el('span', 'ad-bl', on ? 'Leave' : 'Full screen')); ui.full.title = on ? 'Leave full screen (Esc)' : 'Full screen'; ui.full.setAttribute('aria-pressed', String(on)); layout(); ui.canvas.focus({ preventScroll: true }); }
    function ctxbar() {
      const o = only(), on = S.size === 's' && S.sel.size && !S.sheet && !S.playing; ui.ctx1.hidden = !on; if (!on) return; ui.ctx1.replaceChildren(); const put = (...a) => ui.ctx1.appendChild(ib(...a));
      if (o) put('edit', 'Text', '', () => startEdit(o.id)); if (o && o.type === 'node') put('next', 'Next', '', () => addNext(o, null, null, { edit: true })); if (selNodes().length) put('copy', 'Copy', '', duplicate, { title: 'Duplicate' }); const m = ib('multi', 'Several', '', () => { S.multi = !S.multi; ctxbar(); say(S.multi ? 'Tap more boxes to add them.' : 'One at a time again.'); }); m.setAttribute('aria-pressed', String(S.multi)); ui.ctx1.appendChild(m); put('style', 'Style', '', () => sheet('style')); put('trash', 'Delete', 'is-bad', remove);
    }
    function fresh() { closeEdit(false); stopPlay(); const keep = { theme: S.doc.theme, brand: S.doc.brand }; if (S.doc.key) keep.key = S.doc.key; change(null, () => { S.doc = Object.assign(K.blank(), keep); }); S.step = null; S.titleAt = null; pick([]); fit(false); story(); say('A new, empty drawing. Undo brings the last one back.'); }

    function build() {
      const R = ui.root = el('div', 'ad'); R.setAttribute('role', 'group'); R.setAttribute('aria-label', 'Animated Diagram Studio'); const top = el('div', 'ad-top'); top.setAttribute('role', 'toolbar'); top.setAttribute('aria-label', 'Diagram');
      ui.undo = ib('undo', 'Undo', 'is-ic', undo, { title: 'Undo (Ctrl + Z)' }); ui.redo = ib('redo', 'Redo', 'is-ic', redo, { title: 'Redo (Ctrl + Shift + Z)' }); ui.full = ib('full', 'Full screen', 'ad-fb', () => full(!S.full)); const gap = el('span', 'ad-gap');
      const T = [ib('plus', 'New', 'k3', fresh), ib('template', 'Templates', 'k1', templates), ib('open', 'Open', 'k3', importer, { title: 'Open or import: .json, .drawio, Mermaid text' }), el('i', 'ad-sep'), ui.undo, ui.redo, el('i', 'ad-sep')];
      if (K.layout) { const b = ib('tidy', 'Tidy up', 'k2', () => { const [x, y] = under(b); menu([['right', 'Left to right', () => tidy('LR')], ['down', 'Top to bottom', () => tidy('TB')]], x, y, b); }, { title: 'Tidy up: lay the boxes out again' }); b.setAttribute('aria-haspopup', 'menu'); T.push(b); }
      T.push(gap); ui.set = ib('style', 'Settings', 'ad-onlym', () => { const on = S.sel.size || S.insp === 'step' || !S.setOpen; S.setOpen = !!on; S.insp = 'sel'; if (on && S.sel.size) pick([]); S.setOpen = !!on; inspector(); }, { title: 'Title, theme, brand colour and the review' }); T.push(ui.set); ui.kept = el('span', 'ad-kept', 'Kept in this browser'); ui.kept.title = 'Saved as you go, on this device only'; T.push(ui.kept); if (K.present) T.push(ib('present', 'Present', 'k3', present)); if (K.shareLink) T.push(ib('share', 'Share', 'k3', share, { title: 'Share link' }));
      const more = ib('more', 'More', 'is-ic ad-more', () => { const [x, y] = under(more); menu([['plus', 'New drawing', fresh], ['open', 'Open or import', importer], K.present ? ['present', 'Present', present] : null, K.shareLink ? ['share', 'Share link', share] : null, ['multi', 'Select everything', () => pick(S.doc.nodes.concat(S.doc.edges).map((o) => o.id))], ['help', 'Help', help]], x, y, more); }); more.setAttribute('aria-haspopup', 'menu');
      T.push(ib('help', 'Keyboard and mouse help', 'is-ic k4', help), more, ui.full); if (K.exportPanel) T.push(ib('exportt', 'Export', 'is-main', exporter, { title: 'GIF, MP4, PNG, SVG, PowerPoint and more' })); T.forEach((b) => top.appendChild(b));

      ui.rail = el('div', 'ad-rail'); ui.rail.setAttribute('role', 'toolbar'); ui.rail.setAttribute('aria-label', 'Things to add'); for (const [k, i, t] of [['shapes', 'box', 'Boxes'], ['icons', 'icons', 'Icons'], ['groups', 'group', 'Containers'], ['outline', 'outline', 'Outline']]) { const b = ib(i, t, '', () => openPanel(k)); b.dataset.p = k; ui.rail.appendChild(b); } const tb = ib('text', 'Text', '', () => { add({ type: 'text', text: 'Text' }, null, { edit: true }); }); ui.rail.insertBefore(tb, ui.rail.lastChild);
      ui.pal = el('div', 'ad-pal'); ui.find = el('input', 'ad-in'); ui.find.type = 'search'; ui.find.placeholder = 'Search boxes and icons'; ui.find.setAttribute('aria-label', 'Search boxes and icons'); ui.find.addEventListener('input', palette); ui.findRow = el('div', 'ad-find1'); ui.findRow.append(svg(I.search, 16), ui.find); ui.palBody = el('div', 'ad-palb'); ui.pal.append(ui.findRow, ui.palBody);

      ui.stage = el('div', 'ad-stage'); const cv = ui.canvas = el('canvas', 'ad-cv'); cv.tabIndex = 0; cv.setAttribute('role', 'application'); cv.setAttribute('aria-label', 'Diagram canvas. With a box selected: arrow keys move it, Enter edits its text, Tab adds a connected box, Escape lets go of it. The Outline panel lists everything as buttons.'); ui.ctx = cv.getContext('2d'); ui.ta = el('textarea', 'ad-ta'); ui.ta.hidden = true; ui.ta.rows = 1; ui.ta.spellcheck = true;
      ui.toast = el('div', 'ad-toast'); ui.toast.setAttribute('role', 'status'); ui.live = el('div', 'ad-vh'); ui.live.setAttribute('aria-live', 'polite'); ui.cap = el('div', 'ad-cap'); ui.cap.hidden = true; ui.chip = el('div', 'ad-chip'); ui.chip.hidden = true; ui.chipText = el('span'); ui.chip.append(ui.chipText, ib('close', 'Show everything', '', showAll)); ui.ctx1 = el('div', 'ad-ctx'); ui.ctx1.hidden = true;
      ui.empty = el('div', 'ad-empty'); ui.empty.append(el('strong', null, 'An empty canvas'), el('span', null, 'Double-click anywhere to add the first box, or start from something close.'), bar(ib('plus', 'Add a box', 'is-main', () => add({ shape: 'round' }, null, { edit: true })), ib('template', 'Templates', '', templates))); ui.empty.hidden = true;
      const z = el('div', 'ad-zoom'); ui.zoom = el('button', 'ad-zv', '100%'); ui.zoom.type = 'button'; ui.zoom.title = 'Back to 100%'; ui.zoom.addEventListener('click', () => zoomAt(S.W / 2, S.H / 2, 1)); const gb = ib('grid', 'Dots and snapping', 'is-ic', () => { const on = !S.grid; S.grid = S.snap = on; store(PREF, { grid: on, snap: on }); gb.setAttribute('aria-pressed', String(on)); moved(); say(on ? 'Dots on; boxes snap to them and to each other.' : 'Dots off; boxes go exactly where you put them.'); }); gb.setAttribute('aria-pressed', String(S.grid));
      z.append(gb, ib('minus', 'Zoom out', 'is-ic', () => zoomAt(S.W / 2, S.H / 2, S.s / 1.25)), ui.zoom, ib('plus', 'Zoom in', 'is-ic', () => zoomAt(S.W / 2, S.H / 2, S.s * 1.25)), ib('fit', 'Fit to the window', 'is-ic', () => fit(true))); ui.stage.append(cv, ui.ta, ui.empty, ui.cap, ui.chip, ui.toast, z, ui.ctx1, ui.live);
      ui.insp = el('div', 'ad-insp'); ui.insp.setAttribute('role', 'region'); ui.insp.setAttribute('aria-label', 'Settings for what is selected');

      const st = ui.story = el('div', 'ad-story'); st.setAttribute('role', 'region'); st.setAttribute('aria-label', 'Story: how the diagram moves'); const h = el('div', 'ad-sth'); ui.play = el('button', 'ad-play'); ui.play.type = 'button'; ui.play.addEventListener('click', play);
      ui.modes = seg('Kind of animation', K.MODES.map((m) => [m[0], m[1]]), 'flow', setMode); ui.modes.classList.add('ad-modes'); K.MODES.forEach((m, i) => { ui.modes.children[i].title = m[2]; }); ui.scrub = el('input', 'ad-scrub'); ui.scrub.type = 'range'; ui.scrub.min = 0; ui.scrub.step = 0.01; ui.scrub.setAttribute('aria-label', 'Place in the animation'); ui.scrub.addEventListener('input', () => { const v = Number(ui.scrub.value); if (playScene().mode === 'flow') { S.motion = false; S.ft = v; clock(true); draw(); } else { closeEdit(true); seek(v); } }); ui.time = el('span', 'ad-time');
      ui.opts = el('details', 'ad-opts'); ui.optBtn = el('summary', 'ad-b', ''); ui.optBtn.append(svg(I.gear), el('span', 'ad-bl', 'Options')); ui.optBody = el('div', 'ad-optb'); ui.opts.append(ui.optBtn, ui.optBody); ui.opts.addEventListener('toggle', () => { if (ui.opts.open) options(); }); h.append(ui.play, ui.modes, ui.scrub, ui.time, ui.opts);
      const m2 = el('div', 'ad-stm'); ui.mean = el('p', 'ad-mean'); ui.acts = el('div', 'ad-sta'); ui.stIn = ib('plus', 'Add to step 1', '', () => stepItems(true)); ui.stOut = ib('minus', 'Take out of step 1', '', () => stepItems(false)); ui.stAdd = ib('plus', 'Add a step from the selection', '', addStep); ui.stIn.hidden = ui.stOut.hidden = true; ui.acts.append(ui.stIn, ui.stOut, ib('wand', 'Write the steps for me', '', writeSteps), ui.stAdd); m2.append(ui.mean, ui.acts);
      ui.steps = el('ol', 'ad-steps'); ui.steps.setAttribute('aria-label', 'Steps'); st.append(h, m2, ui.steps);

      ui.tabs = el('div', 'ad-tabs'); for (const [k, i, t] of [['add', 'plus', 'Add'], ['style', 'style', 'Style'], ['story', 'film', 'Story']]) { const b = ib(i, t, '', () => sheet(k)); b.dataset.v = k; ui.tabs.appendChild(b); }
      const shut = ib('down', 'Close', 'ad-shut', () => sheet(null)); ui.dlg = el('dialog', 'ad-dlg'); ui.dlg.addEventListener('click', (ev) => { if (ev.target === ui.dlg) ui.dlg.close(); }); ui.dlg.addEventListener('close', () => { if (ui.dlg.open) return; ui.dlg.replaceChildren(); ui.imp = null; ui.canvas.focus({ preventScroll: true }); });
      const body = el('div', 'ad-body'); body.append(ui.rail, ui.pal, ui.stage, ui.insp); R.append(top, body, st, shut, ui.tabs, ui.dlg); io.replaceChildren(R);
    }
    function wire() {
      const cv = ui.canvas; cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onUp); cv.addEventListener('pointerleave', () => { if (!S.drag && S.hover) { S.hover = null; S.over = null; draw(); } }); cv.addEventListener('contextmenu', context); cv.addEventListener('auxclick', (ev) => ev.preventDefault()); ui.stage.addEventListener('wheel', onWheel, { passive: false });
      ui.root.addEventListener('keydown', onKey); document.addEventListener('keydown', (ev) => { if (ev.target === document.body && S.active) onKey(ev); }); cv.addEventListener('keyup', (ev) => { if (ev.key === ' ') { S.space = false; cv.style.cursor = 'default'; } }); cv.addEventListener('blur', () => { S.space = false; cv.classList.remove('is-ring'); }); cv.addEventListener('focus', () => cv.classList.toggle('is-ring', !!S.kb)); document.addEventListener('keydown', (ev) => { S.kb = ev.key === 'Tab' && ev.target !== cv && ev.target !== ui.ta; }, true); document.addEventListener('pointerdown', () => { S.kb = false; cv.classList.remove('is-ring'); }, true);
      for (const t of ['copy', 'cut']) document.addEventListener(t, onCopy); document.addEventListener('paste', onPaste); document.addEventListener('pointerdown', (ev) => { S.active = ui.root.contains(ev.target); if (ui.menu && !ui.menu.contains(ev.target)) closeMenu(); if (ui.opts.open && !ui.opts.contains(ev.target)) ui.opts.open = false; }, true);
      ui.ta.addEventListener('input', () => { S.scene = null; placeEdit(); moved(); }); ui.ta.addEventListener('blur', () => closeEdit(true)); ui.ta.addEventListener('keydown', (ev) => { ev.stopPropagation(); if (ev.isComposing) return; const ed = S.edit, o = ed && ed.id !== '#title' && thing(ed.id); if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); closeEdit(true); cv.focus({ preventScroll: true }); } else if (ev.key === 'Escape') { ev.preventDefault(); closeEdit(false); cv.focus({ preventScroll: true }); } else if (ev.key === 'Tab') { ev.preventDefault(); closeEdit(true); cv.focus({ preventScroll: true }); if (o && o.type === 'node' && !ev.shiftKey) addNext(o, null, null, { edit: true }); } });
      ui.stage.addEventListener('dragover', (ev) => { ev.preventDefault(); ui.stage.classList.add('is-drop'); }); ui.stage.addEventListener('dragleave', () => ui.stage.classList.remove('is-drop')); ui.stage.addEventListener('drop', (ev) => { ev.preventDefault(); ui.stage.classList.remove('is-drop'); const f = ev.dataTransfer.files[0], q = local(ev); if (f) openFile(f, toWorld(q[0], q[1])); });
      window.addEventListener('pagehide', () => { if (saveT) save(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && saveT) save(); }); new ResizeObserver(layout).observe(ui.root); new ResizeObserver(resize).observe(ui.stage); new IntersectionObserver((l) => { S.seen = l[l.length - 1].isIntersecting; moved(); }).observe(ui.stage);
      const old = K.onImage; K.onImage = () => { if (old) old(); moved(); };
    }
    async function start0() {
      await K.ready(); let raw = load(SAVE), kept = !!(raw && raw.nodes && raw.nodes.length); if (!kept) { try { raw = K.TEMPLATES && K.TEMPLATES[0] ? K.TEMPLATES[0].doc() : SAMPLE(); } catch (e) { raw = SAMPLE(); } }
      S.doc = K.normalise(raw); S.doc.nodes.forEach((n) => K.fit(n)); if (!kept && ui.root.clientWidth < 660 && K.layout) S.doc = K.layout(Object.assign(S.doc, { dir: 'TB' }), { dir: 'TB' }); layout(); fit(false); story(); inspector(); palette(); moved(); requestAnimationFrame(frame);
      const hand = load(HANDOFF); let link = null; try { link = K.readLink ? await K.readLink('d') : null; } catch (e) { say('That share link could not be read; it may have been cut short.', 'bad'); }
      if (link) loadDoc(link, 'Opened from the link.' + (kept ? ' Undo brings your own drawing back.' : '')); else if (hand && hand.nodes) loadDoc(hand, 'Your diagram is here.' + (kept ? ' Undo brings the last drawing back.' : '')); if (hand) { try { localStorage.removeItem(HANDOFF); } catch (e) { /* storage is off */ } }
      S.ready = true;
    }
    build(); wire(); start0();
    const api = { state: S, ui, toScreen, play, showAll, load: loadDoc, tidy, findings }; K.studio = api; return api;
  }

  A.tools['diagram-studio'] = { mount };
})();
