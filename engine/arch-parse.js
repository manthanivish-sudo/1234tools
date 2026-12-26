/**
 * Architecture Tools — reading diagrams written as text.
 *
 * K.parseFlow(text, { icons, layout }) reads the Mermaid flowchart syntax
 * people really use, or plain lines such as "Customer -> Web shop: places
 * order". K.parseSequence(text) reads sequence diagrams in the
 * sequencediagram.org style or as Mermaid sequenceDiagram.
 *
 * Neither ever throws: a line that is not understood becomes a note with its
 * line number, and the rest of the diagram is still drawn.
 */
(function () {
  'use strict';
  const K = window.ArchKit = window.ArchKit || {};

  const NAMED = { red: '#d92d3a', darkred: '#8b1a1a', crimson: '#c22f49', salmon: '#e2725b', pink: '#e86ca4', lightpink: '#e86ca4', hotpink: '#e0559a', orange: '#d9730d', darkorange: '#c9541d', gold: '#a86a0c', yellow: '#b58a00', lightyellow: '#b58a00', green: '#26804a', lightgreen: '#2f9e5a', limegreen: '#2f9e5a', lime: '#4d9a1a', darkgreen: '#1c5f37', teal: '#0b7f86', cyan: '#0891b2', aqua: '#0891b2', turquoise: '#0b8f9a', blue: '#2457d6', lightblue: '#3b82c4', skyblue: '#3b82c4', steelblue: '#4682b4', navy: '#1e3a7b', darkblue: '#1e3a7b', purple: '#7a3fc0', violet: '#6f45c8', indigo: '#4b3fb5', magenta: '#b8329b', brown: '#8a5a2b', grey: '#64748b', gray: '#64748b', lightgrey: '#7c8798', lightgray: '#7c8798', silver: '#7c8798', black: '#222222', white: '#ffffff' };
  /** "#f9f", "#ff99ff", "rgb(…)" or a colour name → "#rrggbb", or ''. */
  function toHex(s) {
    s = String(s || '').trim().toLowerCase();
    let m = /^#([0-9a-f]{3})$/.exec(s); if (m) return '#' + m[1].split('').map((c) => c + c).join('');
    m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/.exec(s); if (m) return '#' + m[1];
    m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(s); if (m) return '#' + m.slice(1, 4).map((v) => Math.min(255, Number(v)).toString(16).padStart(2, '0')).join('');
    return NAMED[s] || '';
  }
  const light = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); return (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255; };
  const grey = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); return Math.max.apply(null, c) - Math.min.apply(null, c) < 24; };
  /** A pale fill would vanish as a line colour: deepen it, keep its hue. */
  function strong(h) { let k = 0; while (light(h) > 0.62 && k++ < 12) h = K.mix(h, '#101828', 0.09); return h; }

  const ENT = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };
  /** Words as written in a label → plain text with real line breaks. */
  function words(s) {
    s = String(s || '').trim();
    if (/^"[\s\S]*"$/.test(s) && s.length > 1) s = s.slice(1, -1).trim();
    if (/^`[\s\S]*`$/.test(s) && s.length > 1) s = s.slice(1, -1).trim();
    return s.replace(/<br\s*\/?>/gi, '\n').replace(/\\n/g, '\n').replace(/<\/?(b|i|u|em|strong|small|span|div|p|sub|sup|center|code)(\s[^<>]*)?>/gi, '').replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/[&#](lt|gt|amp|quot|apos|nbsp|#39);/g, (m, k) => ENT[k]).replace(/#(\d{2,5});/g, (m, c) => String.fromCharCode(Number(c))).replace(/fa[bsr]?:fa-[a-z0-9-]+\s*/g, '')
      .split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).join('\n').replace(/^\n+|\n+$/g, '');
  }

  /* ------------------------------------------------------------------ */
  /* what a box looks like when nobody said                             */
  /* ------------------------------------------------------------------ */
  const TINT = { People: 8, Integration: 2, Data: 7, Security: 6, AI: 7 };
  function dress(n, icons, plain) {
    const all = n.text + ' ' + (n.sub || ''), shape0 = n.shape;
    if (icons && n.type === 'node' && !/^(diamond|circle|start|end|event)$/.test(n.shape)) {
      const id = K.guessIcon(n.text) || (n.sub ? K.guessIcon(n.sub) : null);
      if (id) {
        if (plain && n.shape === 'round') { if (id === 'user') n.shape = 'actor'; else if (id === 'database') n.shape = 'cylinder'; else if (id === 'queue') n.shape = 'queue'; }
        if (!/^(actor|cylinder|queue)$/.test(n.shape)) n.icon = id;
        if (!n.color && K.ICONS[id]) n.color = TINT[K.ICONS[id][0]];
      }
    }
    if (n.shape === 'cylinder' && !n.color) n.color = 7;
    if (n.shape === 'diamond' && !n.color) n.color = 4;
    if (plain && shape0 === 'round' && /^(start|end|stop|finish|done|begin)$/i.test(n.text)) n.shape = 'pill';
    size(n);
    return all;
  }
  /** A width that holds the words in one or two lines; the height follows. */
  function size(n) {
    const s = K.SHAPES[n.shape] || K.SHAPES.round, fs = n.size || 15;
    n.w = s.w; n.h = s.h;
    if (s.label) { if (s.label === 'below') n.w = Math.max(s.w, Math.min(170, Math.ceil(Math.max.apply(null, (n.text || ' ').split(/\s+/).map((w) => K.measure(w, fs, 600)))) + 8)); return n; }
    const long = (t, z, w) => Math.max.apply(null, [0].concat(String(t || '').split('\n').map((l) => K.measure(l, z, w)))), p = s.pad || [0, 0, 0, 0];
    const longest = Math.max.apply(null, [0].concat((n.text + ' ' + (n.sub || '')).split(/\s+/).map((w) => K.measure(w, fs, 600))));
    let one = Math.max(long(n.text, fs, 600), long(n.sub, fs * 0.8, 400));
    const room = n.shape === 'diamond' ? 150 : 190;
    if (one > room) one = Math.max(longest, room, one / 2.4 > room ? 250 : 0);
    const w = (one + 26 + (n.icon ? 44 : 0)) / (1 - p[0] - p[2]);
    n.w = Math.max(n.shape === 'circle' ? 76 : n.icon ? 160 : n.shape === 'pill' ? 110 : s.w > 150 ? 140 : s.w, Math.min(420, Math.ceil(w / 10) * 10));
    if (n.shape === 'circle') { n.w = Math.max(76, n.w); n.h = n.w; }
    if (n.shape === 'diamond') n.h = Math.max(96, Math.round(n.w * 0.58 / 2) * 2);
    K.fit(n);
    return n;
  }
  /** Boxes of about the same size are made the same size: it reads as one drawing. */
  function even(nodes) {
    const list = nodes.filter((n) => n.type === 'node' && /^(round|rect|sub|data)$/.test(n.shape)); if (list.length < 2) return;
    const top = Math.max.apply(null, list.map((n) => n.w).filter((w) => w <= 230).concat(0)); list.forEach((n) => { if (n.w < top) { n.w = top; n.h = K.SHAPES[n.shape].h; K.fit(n); } });
    const high = Math.max.apply(null, list.map((n) => n.h).filter((h) => h <= 96).concat(0)); list.forEach((n) => { if (n.h < high) n.h = high; });
  }

  /* ------------------------------------------------------------------ */
  /* Mermaid flowchart                                                  */
  /* ------------------------------------------------------------------ */
  /* opener, closers, shape: longest openers first */
  const BRACKETS = [['(((', [')))'], 'circle'], ['([', ['])'], 'pill'], ['((', ['))'], 'circle'], ['[[', [']]'], 'sub'], ['[(', [')]'], 'cylinder'], ['[/', ['/]', '\\]'], 'data'], ['[\\', ['\\]', '/]'], 'data'], ['{{', ['}}'], 'hexagon'], ['[', [']'], 'rect'], ['(', [')'], 'round'], ['{', ['}'], 'diamond'], ['>', [']'], 'chevron']];
  /* the names of the newer A@{ shape: … } form */
  const AT = { rect: 'rect', proc: 'rect', process: 'rect', rounded: 'round', event: 'round', stadium: 'pill', pill: 'pill', terminal: 'pill', 'fr-rect': 'sub', subproc: 'sub', subprocess: 'sub', subroutine: 'sub', cyl: 'cylinder', cylinder: 'cylinder', db: 'cylinder', database: 'cylinder', 'lin-cyl': 'cylinder', disk: 'cylinder', 'h-cyl': 'queue', das: 'queue', circle: 'circle', circ: 'circle', 'dbl-circ': 'circle', 'sm-circ': 'start', start: 'start', 'fr-circ': 'end', stop: 'end', diam: 'diamond', diamond: 'diamond', decision: 'diamond', question: 'diamond', hex: 'hexagon', hexagon: 'hexagon', prepare: 'hexagon', 'lean-r': 'data', 'lean-l': 'data', 'in-out': 'data', 'trap-b': 'data', 'trap-t': 'data', manual: 'data', doc: 'document', document: 'document', docs: 'document', documents: 'document', tri: 'triangle', triangle: 'triangle', cloud: 'cloud', text: 'note', comment: 'note', odd: 'chevron', delay: 'event' };
  const LINK = /^([<xo])?(--+[-xo>]|==+[=xo>]|-\.+-[xo>]?|~~~+)/;
  const LINK_TEXT = /^([<xo])?(--|==|-\.)(?![-=.>])\s*("[^"]*"|(?:(?!--|==|\.-).)+?)\s*(--+[-xo>]|==+[=xo>]|\.+-[xo>]?)/;
  const idChar = /[\p{L}\p{N}_]/u;

  /** Cut a line at ";" outside quotes and brackets. */
  function statements(line) {
    const out = []; let q = false, depth = 0, s = '';
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') q = !q; else if (!q && /[[({]/.test(c)) depth++; else if (!q && /[\])}]/.test(c)) depth = Math.max(0, depth - 1);
      if (c === ';' && !q && !depth && !/[&#]\w+$/.test(s)) { out.push(s); s = ''; } else s += c;
    }
    out.push(s); return out.map((x) => x.trim()).filter(Boolean);
  }

  function mermaidFlow(lines, ctx) {
    const { doc, note } = ctx, nodes = new Map(), groups = new Map(), stack = [], classes = new Map(), wears = [], styles = [], linkStyles = [], order = [];
    let sub = 0;
    const touch = (id, line) => {
      let n = nodes.get(id);
      if (!n) { n = { id, type: 'node', shape: 'rect', text: id, line }; nodes.set(id, n); order.push(n); }
      if (stack.length && !n.parent && id !== stack[stack.length - 1].id) n.parent = stack[stack.length - 1].id;
      return n;
    };
    const setText = (n, raw) => { const t = words(raw), i = t.indexOf('\n'); n.text = i > 0 ? t.slice(0, i) : t; if (i > 0) n.sub = t.slice(i + 1); else delete n.sub; };

    /* one box at the start of s → [node, what is left], or null */
    function box(s, line) {
      let i = 0; while (i < s.length && (idChar.test(s[i]) || (/[-./]/.test(s[i]) && i && idChar.test(s[i + 1] || '') && !/^(-[.-]|-x\s|-o\s)/.test(s.slice(i))))) i++;
      if (!i) return null;
      const id = s.slice(0, i); let n = null; s = s.slice(i);
      const at = /^@\{([^}]*)\}/.exec(s);
      if (at) {
        n = touch(id, line); s = s.slice(at[0].length);
        const sh = /shape\s*:\s*"?([\w-]+)/.exec(at[1]), lb = /label\s*:\s*("[^"]*"|[^,]+)/.exec(at[1]); if (sh) n.shape = AT[sh[1]] || 'rect'; if (lb) setText(n, lb[1]);
      } else {
        for (const [open, closers, shape] of BRACKETS) {
          if (s.slice(0, open.length) !== open) continue;
          let q = false, end = -1, cl = '';
          const quoted = /^\s*"/.test(s.slice(open.length));
          for (let j = open.length; j < s.length && end < 0; j++) { if (s[j] === '"' && quoted) q = !q; if (!q) for (const c of closers) if (s.slice(j, j + c.length) === c) { end = j; cl = c; break; } }
          if (end < 0) continue;
          n = touch(id, line); n.shape = shape; setText(n, s.slice(open.length, end)); s = s.slice(end + cl.length); break;
        }
      }
      if (!n) n = touch(id, line);
      const cl = /^:::([\w-]+(?:,[\w-]+)*)/.exec(s); if (cl) { cl[1].split(',').forEach((c) => wears.push([id, c])); s = s.slice(cl[0].length); }
      return [n, s];
    }
    function boxes(s, line) {
      const list = []; let r = box(s.trimStart(), line); if (!r) return null;
      for (;;) { list.push(r[0]); const m = /^\s*&\s*/.exec(r[1]); if (!m) return [list, r[1]]; const q = box(r[1].slice(m[0].length), line); if (!q) return [list, r[1].slice(m[0].length)]; r = q; }
    }
    const HEADS = { '>': 'arrow', x: 'cross', o: 'dot', '<': 'arrow' };
    function chain(s, line) {
      let a = boxes(s, line); if (!a) return false;
      let rest = a[1], from = a[0]; if (!rest.trim() && ctx.tags.has(line)) from.forEach((n) => { n.impact = ctx.tags.get(line); });
      while (rest.trim()) {
        const t = rest.trimStart(), eid = /^[\w-]+@(?=[<xo]?[-=~])/.exec(t), u = eid ? t.slice(eid[0].length) : t; let m = LINK.exec(u), text = '', body, h0, h1;
        if (m) { body = m[2]; h0 = m[1]; h1 = body.slice(-1); rest = u.slice(m[0].length); const lab = /^\s*\|([^|]*)\|/.exec(rest); if (lab) { text = lab[1]; rest = rest.slice(lab[0].length); } }
        else if ((m = LINK_TEXT.exec(u))) { h0 = m[1]; body = m[2] === '--' ? m[4] : m[2] === '==' ? '==' + m[4].slice(1) : '-' + m[4]; h1 = m[4].slice(-1); text = m[3]; rest = u.slice(m[0].length); }
        else { note(line, 'I could not read “' + t.slice(0, 40) + '” after “' + (from[from.length - 1].text || from[from.length - 1].id) + '”.'); return true; }
        const to = boxes(rest, line); if (!to) { note(line, 'This arrow does not point at anything yet.'); return true; }
        const ghost = body[0] === '~', kind = body.indexOf('.') >= 0 ? 'dotted' : body[0] === '=' ? 'thick' : 'solid';
        const arrow = HEADS[h1], len = kind === 'dotted' ? (body.match(/\./g) || []).length : Math.max(1, body.length - (arrow ? 2 : 2) - (kind === 'solid' && !arrow ? 0 : 0));
        for (const p of from) for (const q of to[0]) {
          const e = { id: 'e' + (doc.edges.length + 1), from: p.id, to: q.id, text: words(text).replace(/\n/g, ' '), line_: line }; if (arrow !== 'arrow') e.a1 = arrow || 'none'; if (h0) e.a0 = HEADS[h0];
          if (kind === 'dotted') { e.line = 'dashed'; } if (kind === 'thick') e.width = 3.5; if (h0 && arrow) e.rev = 2; if (!arrow && !h0) e.flow = 'none';
          if (ghost) e.ghost = true; if (len > 1) ctx.min[e.id] = Math.min(6, len);
          doc.edges.push(e);
        }
        rest = to[1]; from = to[0];
      }
      return true;
    }
    const props = (s) => { const o = {}; s.replace(/\\,/g, ' ').split(/,(?![^(]*\))|;/).forEach((p) => { const i = p.indexOf(':'); if (i > 0) o[p.slice(0, i).trim().toLowerCase()] = p.slice(i + 1).replace(/!important/, '').trim(); }); return o; };
    function paint(n, p) {
      const fill = p.fill === 'none' || p.fill === 'transparent' ? '' : toHex(p.fill || p.background), stroke = toHex(p.stroke), ink = toHex(p.color);
      if (fill && light(fill) < 0.62 && (!grey(fill) || light(fill) < 0.45) && (!ink || light(ink) > 0.6)) { n.color = fill; if (n.type !== 'group') n.fill = 'solid'; } else if (stroke && !grey(stroke)) n.color = strong(stroke); else if (fill && !grey(fill)) n.color = strong(fill); else if (stroke || fill) n.color = 8;
      if (/dash/.test(Object.keys(p).join(' ')) && p['stroke-dasharray'] !== '0') { if (n.type === 'group') n.shape = 'zone'; else n.dash = true; }
    }

    for (const [line, raw] of lines) for (const s of statements(raw)) {
      let m;
      if ((m = /^(?:graph|flowchart(?:-elk)?)\b\s*(TB|TD|BT|RL|LR|[<>^v])?/i.exec(s)) && !ctx.head) { ctx.head = true; const d = (m[1] || 'TB').toUpperCase(); ctx.dir = { TD: 'TB', '>': 'LR', '<': 'RL', '^': 'BT', V: 'TB' }[d] || d; const more = s.slice(m[0].length).trim(); if (more) chain(more, line); continue; }
      if ((m = /^subgraph\b\s*(.*)$/i.exec(s))) {
        let id, title = m[1].trim(), q;
        if ((q = /^([^\s["(]+)\s*\[(.*)\]\s*$/.exec(title))) { id = q[1]; title = q[2]; } else if ((q = /^([^\s["(]+)\s*\((.*)\)\s*$/.exec(title))) { id = q[1]; title = q[2]; } else id = words(title) || 'group';
        if (groups.has(id)) id += '~' + (++sub);
        const g = { id, type: 'group', shape: 'area', text: words(title).replace(/\n/g, ' '), line }; if (stack.length) g.parent = stack[stack.length - 1].id; if (ctx.tags.has(line)) g.impact = ctx.tags.get(line);
        groups.set(id, g); order.push(g); stack.push(g); continue;
      }
      if (/^end$/i.test(s)) { if (stack.length) stack.pop(); else note(line, '“end” without a subgraph to close.'); continue; }
      if (/^direction\s+(TB|TD|BT|RL|LR)$/i.test(s)) continue;
      if ((m = /^classDef\s+([\w,-]+)\s+(.+)$/i.exec(s))) { m[1].split(',').forEach((c) => classes.set(c, props(m[2]))); continue; }
      if ((m = /^class\s+(.+?)\s+([\w-]+)$/i.exec(s))) { m[1].split(',').forEach((id) => wears.push([id.trim(), m[2]])); continue; }
      if ((m = /^style\s+(.+?)\s+([a-z-]+\s*:.+)$/i.exec(s))) { m[1].split(',').forEach((id) => styles.push([id.trim(), props(m[2]), line])); continue; }
      if ((m = /^linkStyle\s+([\d,\s]+|default)\s+(.+)$/i.exec(s))) { linkStyles.push([m[1], props(m[2])]); continue; }
      if (/^(click|href|linkStyle|accTitle|accDescr|title\b)/i.test(s)) { if ((m = /^title\s*:?\s+(.+)$/i.exec(s))) doc.title = words(m[1]); continue; }
      if (!chain(s, line)) note(line, 'I could not read “' + s.slice(0, 50) + '”.');
    }
    if (stack.length) note(stack[stack.length - 1].line, 'The subgraph “' + stack[stack.length - 1].text + '” has no “end”, so it runs to the last line.');
    /* a subgraph named in an arrow is the subgraph, not a new box */
    const byTitle = new Map(); groups.forEach((g) => { if (!groups.has(g.text)) byTitle.set(g.text, g.id); });
    const real = new Map(); nodes.forEach((n, id) => { if (groups.has(id)) real.set(id, id); else if (byTitle.has(id) && n.text === id) real.set(id, byTitle.get(id)); });
    doc.edges.forEach((e) => { if (real.has(e.from)) e.from = real.get(e.from); if (real.has(e.to)) e.to = real.get(e.to); });
    doc.nodes = order.filter((n) => n.type === 'group' || !real.has(n.id));
    const any = (id) => groups.get(id) || nodes.get(id);
    if (classes.has('default')) nodes.forEach((n) => paint(n, classes.get('default')));
    wears.forEach(([id, c]) => { const n = any(id); if (!n) return; const is = ctx.key && K.statusNamed(ctx.key, c.replace(/^impact-/, '')); if (is) n.impact = is.id; else if (classes.has(c)) paint(n, classes.get(c)); });
    styles.forEach(([id, p, line]) => { const n = any(id); if (n) paint(n, p); else note(line, 'There is no box called “' + id + '” to colour.'); });
    linkStyles.forEach(([which, p]) => { const c = toHex(p.stroke); if (!c) return; (which === 'default' ? doc.edges.map((e, i) => i) : which.split(',').map(Number)).forEach((i) => { if (doc.edges[i]) doc.edges[i].color = strong(c); }); });
  }

  /* ------------------------------------------------------------------ */
  /* plain lines                                                        */
  /* ------------------------------------------------------------------ */
  const ARROW = /\s*(<-+>>?|<=+>|<<?-+(?![->])|-+>>?|=+>|→|⇒|⟶|↔|←|-\.+->|\s---?\s)\s*/;
  function cut(s, sep) { const out = []; let q = false, d = 0, t = ''; for (const c of s) { if (c === '"') q = !q; else if (!q && c === '(') d++; else if (!q && c === ')') d--; if (c === sep && !q && d <= 0) { out.push(t); t = ''; } else t += c; } out.push(t); return out; }

  function plainFlow(lines, ctx) {
    const { doc, note } = ctx, known = new Map(), stack = []; let count = 0;
    const slug = (s) => 'b' + (++count) + '-' + s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);
    function named(raw, line, own) {
      let s = raw.trim().replace(/^[-*•]\s+/, ''), sub = '', m; const quoted = /^"([^"]*)"\s*(?:\(([^()]*)\))?$/.exec(s);
      if (quoted) { s = quoted[1]; sub = quoted[2] || ''; } else if ((m = /^\[([^\]]+)\]$/.exec(s))) s = m[1]; else if ((m = /^(.+?)\s*\(([^()]+)\)$/.exec(s))) { s = m[1]; sub = m[2]; }
      s = words(s); if (!s) return null;
      const key = s.toLowerCase().replace(/\s+/g, ' '); let n = known.get(key);
      if (!n) { n = { id: slug(s), type: 'node', shape: /\?$/.test(s) ? 'diamond' : 'round', text: s, line }; known.set(key, n); doc.nodes.push(n); if (stack.length) n.parent = stack[stack.length - 1].g.id; }
      else if (own && stack.length && !n.parent && n.type === 'node') n.parent = stack[stack.length - 1].g.id;
      if (sub) n.sub = words(sub);
      return n;
    }
    const many = (raw, line) => [].concat(...cut(raw, ',').map((x) => x.split(/\s+&\s+/))).map((x) => x.trim()).filter(Boolean).map((x) => named(x, line)).filter(Boolean);
    const own = (n, line) => { if (n && ctx.tags.has(line)) n.impact = ctx.tags.get(line); return n; };
    let blank = false;
    for (const [line, full] of lines) {
      if (!full.trim()) { blank = true; continue; }
      const indent = /^\s*/.exec(full)[0].replace(/\t/g, '  ').length, s = full.trim(); let m;
      if ((m = /^(title|subtitle|meta|footer)\s*:\s*(.+)$/i.exec(s))) { doc[{ footer: 'meta' }[m[1].toLowerCase()] || m[1].toLowerCase()] = words(m[2]); continue; }
      if ((m = /^(?:direction|dir|layout)\s*:?\s*(.+)$/i.exec(s)) && /^(lr|rl|tb|td|bt|down|up|left|right|top|across|left to right|right to left|top to bottom|top down|bottom to top)$/i.test(m[1].trim())) { const d = m[1].trim().toLowerCase(); ctx.dir = /^(rl|left|right to left)$/.test(d) ? 'RL' : /^(bt|up|bottom to top)$/.test(d) ? 'BT' : /^(tb|td|down|top.*)$/.test(d) ? 'TB' : 'LR'; continue; }
      if ((m = /^\[([^\]]*)\]\s*:?\s*(.*)$/.exec(s)) && !ARROW.test(m[2])) {
        while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
        blank = false; if (!m[1].trim() || m[1].trim() === '/') { stack.length = 0; continue; }
        const g = { id: slug(m[1]), type: 'group', shape: 'area', text: words(m[1]), line }; const t = /^(.+?)\s*\(([^()]+)\)$/.exec(g.text); if (t) { g.text = t[1]; g.sub = t[2]; }
        if (ctx.tags.has(line)) g.impact = ctx.tags.get(line); if (stack.length) g.parent = stack[stack.length - 1].g.id; doc.nodes.push(g); known.set(g.text.toLowerCase(), g); stack.push({ g, indent });
        if (m[2]) cut(m[2], ',').forEach((x) => named(x, line, true)); continue;
      }
      /* a heading keeps the lines indented under it, or those that follow until an empty line */
      while (stack.length) { const top = stack[stack.length - 1]; if (indent > top.indent) { top.deep = true; break; } if (top.deep || blank || indent < top.indent) stack.pop(); else break; }
      blank = false;
      if (!ARROW.test(s)) {
        if (s.length > 90 && !/^"/.test(s)) { note(line, 'There is no arrow here, and it is too long for the name of a box. Write “A -> B: what happens”.'); continue; }
        if (!/[\p{L}\p{N}]/u.test(s)) { if (!/^[-=_*]{2,}$/.test(s)) note(line, 'I could not read “' + s.slice(0, 40) + '”.'); continue; }
        const c = cut(s, ':'); if (c.length > 1 && !/^"/.test(s)) { const n = own(named(c[0], line, true), line); if (n && c.slice(1).join(':').trim()) n.sub = words(c.slice(1).join(':')); } else own(named(s, line, true), line);
        continue;
      }
      /* the words after the first colon that follows the last arrow */
      let rest = s, text = ''; const parts = [], arrows = [];
      while ((m = ARROW.exec(rest))) { parts.push(rest.slice(0, m.index)); arrows.push(m[1].trim()); rest = rest.slice(m.index + m[0].length); }
      const c = cut(rest, ':'); parts.push(c[0]); text = words(c.slice(1).join(':')).replace(/\n/g, ' ');
      if (parts.some((p) => !p.trim())) { note(line, parts[0].trim() ? 'This arrow does not point at anything yet.' : 'This arrow has nothing in front of it.'); parts.forEach((p) => { if (p.trim()) many(p, line); }); continue; }
      let from = many(parts[0], line);
      arrows.forEach((a, i) => {
        const to = many(parts[i + 1], line), back = /^(<<?-|←)/.test(a) && !/>/.test(a), both = /^(<.*>|↔)/.test(a);
        for (const p of from) for (const q of to) {
          const e = { id: 'e' + (doc.edges.length + 1), from: back ? q.id : p.id, to: back ? p.id : q.id, text: i === arrows.length - 1 ? text : '', line_: line };
          if (/--|-\./.test(a)) e.line = 'dashed'; if (/=|⇒/.test(a)) e.width = 3.5; if (both) { e.a0 = 'arrow'; e.rev = 2; } if (/^-+$/.test(a)) { e.a1 = 'none'; e.line = 'solid'; e.flow = 'none'; } doc.edges.push(e);
        }
        from = to;
      });
    }
  }

  const OTHER = { sequencediagram: 'a sequence diagram: open it in the Animated Sequence Diagram Maker', classdiagram: 'a class diagram', statediagram: 'a state diagram', 'statediagram-v2': 'a state diagram', erdiagram: 'an entity relationship diagram', gantt: 'a Gantt chart', pie: 'a pie chart', journey: 'a user journey', gitgraph: 'a Git graph', mindmap: 'a mind map', timeline: 'a timeline', quadrantchart: 'a quadrant chart', c4context: 'a C4 diagram' };
  /** Lines with their numbers; comments, front matter and code fences taken out. */
  function rows(text, ctx, hash) {
    const all = String(text === undefined || text === null ? '' : text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').slice(0, 200000).split('\n'), out = [];
    let i = 0, block = false; while (i < all.length && !all[i].trim()) i++;
    if (/^---\s*$/.test(all[i] || '')) { const e = all.findIndex((l, k) => k > i && /^---\s*$/.test(l)); if (e > 0) { for (let k = i + 1; k < e; k++) { const m = /^\s*title\s*:\s*(.+)$/.exec(all[k]); if (m) ctx.title = words(m[1]); } i = e + 1; } }
    for (; i < all.length; i++) {
      let l = all[i];
      if (block) { if (/\}%%/.test(l)) block = false; continue; }
      if (/^\s*%%\{/.test(l)) { if (!/\}%%/.test(l)) block = true; continue; }
      if (/^\s*(```|~~~\s*\w*$)/.test(l)) continue;
      if (/^\s*%%/.test(l) || (hash && /^\s*(#(?![0-9a-f]{6}\b)|\/\/)/i.test(l))) continue;
      l = l.replace(/\s%%(?!\{).*$/, '');
      /* a line may end in the status of what it draws: "Orders #modifying" */
      const tag = ctx.key && /^(.*\S)\s+#([\p{L}\p{N}][\p{L}\p{N}_-]*)\s*;?\s*$/u.exec(l), is = tag && K.statusNamed(ctx.key, tag[2]); if (is) { ctx.tags.set(i + 1, is.id); l = tag[1]; }
      out.push([i + 1, l]);
    }
    return out;
  }

  function parseFlow(text, o) {
    o = Object.assign({ icons: true, layout: true }, o);
    const notes = [], note = (line, message) => { if (notes.length < 50) notes.push({ line, message }); };
    const ctx = { doc: Object.assign(K.blank(), { nodes: [], edges: [] }), note, min: {}, dir: '', head: false, title: '', key: o.key, tags: new Map() };
    const lines = rows(text, ctx, true), first = (lines.find((l) => l[1].trim()) || [0, ''])[1].trim();
    if (ctx.title) ctx.doc.title = ctx.title;
    const kind = OTHER[first.split(/[\s:]/)[0].toLowerCase()];
    let mermaid = /^(graph|flowchart(-elk)?)\b(\s*(TB|TD|BT|RL|LR|[<>^v])\b.*|\s*;?\s*)$/i.test(first) || /^(graph|flowchart)\s+(TB|TD|BT|RL|LR)/i.test(first);
    /* Mermaid lines pasted without their first line */
    if (!mermaid && !kind) mermaid = lines.some((l) => /^\s*subgraph\b/i.test(l[1])) || lines.some((l) => /^\s*[\w-]+(\[[^\]]+\]|\([^)]+\)|\{[^}]+\})\s*(--|==|-\.)/.test(l[1]) || /(-->|---|-\.->|==>)\s*(\|[^|]*\|\s*)?[\w-]+(\[|\{|\(\(|\(\[)/.test(l[1]));
    try {
      if (kind) note(lines.find((l) => l[1].trim())[0], 'This is ' + kind + '. This tool reads flowcharts.');
      else if (mermaid) mermaidFlow(lines, ctx); else plainFlow(lines, ctx);
    } catch (e) { note(0, 'Something in this text could not be read.'); if (o.debug) throw e; }
    const doc = ctx.doc, lineOf = {}; if (o.key) doc.key = o.key; doc.edges.forEach((e) => { if (ctx.tags.has(e.line_)) e.impact = ctx.tags.get(e.line_); });
    if (doc.nodes.length > 1000) { note(0, 'Only the first 1,000 boxes are drawn.'); doc.nodes = doc.nodes.slice(0, 1000); }
    doc.nodes.forEach((n) => { if (n.type === 'node') dress(n, o.icons, !mermaid); }); even(doc.nodes);
    doc.nodes.forEach((n) => { lineOf[n.id] = n.line; delete n.line; }); doc.edges.forEach((e) => { lineOf[e.id] = e.line_; delete e.line_; });
    const ghosts = doc.edges.filter((e) => e.ghost);
    const dir = o.dir || ctx.dir || (mermaid ? 'TB' : 'LR');
    let d = K.normalise(Object.assign({}, doc, { dir: /^(TB|BT)$/.test(dir) ? 'TB' : 'LR' }));
    if (o.layout && K.layout) d = K.layout(d, { dir, min: ctx.min });
    if (ghosts.length) { const g = new Set(ghosts.map((e) => e.id)); d.edges = d.edges.filter((e) => !g.has(e.id)); }
    return { doc: d, notes, lines: lineOf, mermaid, dir, said: !!ctx.dir };
  }

  /* ------------------------------------------------------------------ */
  /* sequence diagrams                                                  */
  /* ------------------------------------------------------------------ */
  const KINDS = 'participant|actor|person|user|database|db|queue|entity|boundary|control|collections|component|service|server|browser|cloud|bank|mobile|robot|materialdesignicons|fontawesome|fontawesome6solid|fontawesome7solid|fontawesome6regular|fontawesome7regular|image|bottomparticipants|participantgroup';
  const KIND_RE = new RegExp('^(?:create\\s+)?(' + KINDS + ')\\b(?!\\s*[-<=:>])\\s*(.*)$', 'i');
  const FRAGS = /^(alt|opt|loop|par|parallel|break|critical|group|ref|seq|strict|neg|ignore|consider|assert|region|expandable[+-]?|rect|box|thread|serial|try)\b(?!\s*[-<=>])\s*(.*)$/i;
  const TAIL_COLOUR = /\s+(#[0-9a-f]{3,8}|#?(?:light|dark)?(?:red|green|blue|yellow|orange|purple|violet|pink|grey|gray|teal|cyan|gold|brown|black|white|navy|crimson|salmon|turquoise|indigo|magenta))(?:\s+(?:#?\w+))?(?:;[\d.]+)?(?:;\w+)?$/i;

  function parseSequence(text, o) {
    const notes = [], note = (line, message) => { if (notes.length < 50) notes.push({ line, message }); };
    const model = { title: '', participants: [], events: [], boxes: [], autonumber: false, mermaid: false };
    const ctx = { title: '', key: o && o.key, tags: new Map() }, lines = rows(text, ctx, true), by = new Map(), frags = [];
    model.title = ctx.title;
    const first = (lines.find((l) => l[1].trim()) || [0, ''])[1].trim(), mer = model.mermaid = /^sequenceDiagram\b/i.test(first) || lines.some((l) => /^\s*sequenceDiagram\s*$/i.test(l[1]));
    if (/^(graph|flowchart)\b/i.test(first) || (OTHER[first.toLowerCase()] && !mer)) { note(lines.find((l) => l[1].trim())[0], 'This is ' + (OTHER[first.toLowerCase()] || 'a flowchart: open it in Text to Diagram') + '. This tool reads sequence diagrams.'); return { model, notes }; }
    const clean = (s) => { s = String(s || '').trim(); const m = /^"([\s\S]*)"$/.exec(s); return m ? m[1].trim() : s; };
    let boxed = null;
    function who(raw, line) {
      const id = clean(raw).replace(/\\n/g, '\n'); if (!id) return null;
      let p = by.get(id);
      if (!p) { const nm = words(id).replace(/\n/g, ' '); p = by.get(nm) || { id, name: nm, type: 'participant', line }; if (!by.has(p.id)) { by.set(p.id, p); model.participants.push(p); if (boxed) boxed.ids.push(p.id); } }
      return p.id;
    }
    function declare(kind, rest, line) {
      kind = kind.toLowerCase(); let color = '', m;
      if (/^(materialdesignicons|fontawesome\w*|image)$/.test(kind)) { rest = rest.replace(/^(\S+)\s+(?=\S)/, ''); kind = 'participant'; }
      if ((m = /@\{([^}]*)\}/.exec(rest))) { const t = /"?type"?\s*:\s*"?(\w+)/.exec(m[1]); if (t) kind = t[1].toLowerCase(); rest = rest.replace(m[0], ''); }
      if ((m = TAIL_COLOUR.exec(rest)) && !/\bas\s*$/i.test(rest.slice(0, m.index))) { color = toHex(m[1].replace(/^#(?![0-9a-f]{3,8}$)/i, '')); rest = rest.slice(0, m.index); }
      rest = rest.replace(/\s+order\s+\d+\s*$/i, '');
      let id, name; const as = /^("[^"]*"|.+?)\s+as\s+("[^"]*"|.+)$/i.exec(rest.trim());
      if (as) { if (mer) { id = clean(as[1]); name = clean(as[2]); } else { name = clean(as[1]); id = clean(as[2]); } } else id = name = clean(rest);
      if (!id) { note(line, 'Give this ' + kind + ' a name.'); return null; }
      let p = by.get(id); if (!p) { p = { id, line }; by.set(id, p); model.participants.push(p); if (boxed) boxed.ids.push(id); }
      p.name = words(name) || id; p.type = { db: 'database', person: 'actor', user: 'actor' }[kind] || kind; if (color && color !== '#ffffff') p.color = strong(color); p.declared = true; if (ctx.tags.has(line)) p.impact = ctx.tags.get(line);
      return p;
    }
    const push = (e, line) => { e.line = line; model.events.push(e); return e; };
    const label = (s) => words(s.replace(/^\[([\s\S]*)\]$/, '$1'));
    let multi = null;   /* a note, box or ref whose words run over several lines */

    for (const [line, full] of lines) {
      let s = full.trim(), m;
      if (multi) {
        if (/^end(\s*(note|ref|box|rbox|abox))?$/i.test(s)) { multi.e.text = words(multi.text.join('\n')); multi = null; continue; }
        multi.text.push(s); continue;
      }
      if (!s) continue;
      if (mer) s = s.replace(/;+$/, '');
      if (/^sequenceDiagram$/i.test(s)) continue;
      if (/^@(start|end)uml/i.test(s) || /^(skinparam|hide|show|scale|!theme|fontfamily|entryspacing|participantspacing|lifelinestyle|activecolor|frame|linear|accTitle|accDescr|links?|properties|details|autoactivation|autoactivate)\b/i.test(s) && !/->|-->/.test(s)) { continue; }
      if (/^bottomparticipants$/i.test(s)) continue;
      if ((m = /^title\s*:?\s+(.+)$/i.exec(s))) { model.title = words(m[1]).replace(/\n/g, ' '); continue; }
      if ((m = /^autonumber\b\s*(.*)$/i.exec(s))) { if (/^(off|stop)/i.test(m[1])) push({ type: 'number', from: 0 }, line); else { model.autonumber = true; push({ type: 'number', from: parseInt(m[1], 10) || 1 }, line); } continue; }
      if ((m = /^={2,}\s*(.*?)\s*={2,}$/.exec(s))) { push({ type: 'divider', text: words(m[1]) }, line); continue; }
      if (/^(space\s*-?\d*|\.\.\.|\|\|\|)$/i.test(s)) { push({ type: 'space' }, line); continue; }
      if ((m = /^participantgroup\s*(#\S+)?\s*(.*)$/i.exec(s))) { boxed = { title: words(m[2].replace(/^\*\*|\*\*$/g, '')), ids: [], color: m[1] ? toHex(m[1]) : '' }; model.boxes.push(boxed); frags.push({ box: true, line }); continue; }
      if (mer && (m = /^box\b\s*(.*)$/i.exec(s))) { const c = /^(rgba?\([^)]*\)|#[0-9a-f]{3,8}|[a-z]+)(\s+|$)/i.exec(m[1]), h = c ? (c[1].toLowerCase() === 'transparent' ? 'none' : toHex(c[1])) : ''; boxed = { title: words(h ? m[1].slice(c[0].length) : m[1]), ids: [], color: h === 'none' ? '' : h }; model.boxes.push(boxed); frags.push({ box: true, line }); continue; }
      /* a message? looked for before the keywords, so that "loop -> loop" still works */
      const msg = message(s, line); if (msg) continue;
      if ((m = /^(?:(note|box|abox|rbox|state)\s+)?(left of|right of|over|across)\s*([^:]*?)\s*(?::\s*(.*))?$/i.exec(s)) && (m[1] || m[4] !== undefined)) {
        let of = m[3].replace(/#[0-9a-z]+(;[\w.]+)*$/i, '').split(',').map((x) => x.trim()).filter(Boolean).map((x) => who(x, line)).filter(Boolean);
        const where = m[2].toLowerCase(); if (where === 'across') of = model.participants.map((p) => p.id);
        if (!of.length) { note(line, 'Say who this note belongs to, for example “note over Customer: text”.'); continue; }
        const e = push({ type: 'note', pos: where === 'left of' ? 'left' : where === 'right of' ? 'right' : 'over', of, text: words(m[4] || '') }, line);
        if (m[4] === undefined) multi = { e, text: [], line }; continue;
      }
      if (/^note\b/i.test(s)) { note(line, 'Write a note as “note over A: text”, “note left of A: text” or “note right of A: text”.'); continue; }
      if ((m = /^(create\s+)?(activate|deactivate|destroy|deactivateafter|destroyafter|destroysilent)\s+(.+?)(\s+#\S+)?$/i.exec(s))) { const id = who(m[3], line), k = m[2].toLowerCase().replace(/after|silent/, ''); push({ type: k, id }, line); continue; }
      if (mer && (m = /^create\s+(participant|actor)\s+(.+)$/i.exec(s))) { const p = declare(m[1], m[2], line); if (p) p.created = true; continue; }
      if (/^end(\s*(alt|opt|loop|par|group|critical|break|rect|box|ref|note))?$/i.test(s)) { const f = frags.pop(); if (!f) note(line, '“end” without an alt, loop or other block to close.'); else if (f.box) boxed = null; else push({ type: 'end' }, line); continue; }
      if ((m = /^(else|and|option|catch|finally)\b\s*(.*)$/i.exec(s))) { const f = frags[frags.length - 1]; if (!f || f.box) note(line, '“' + m[1] + '” belongs inside an alt, par or critical block.'); else push({ type: 'else', label: label(m[2]), word: m[1].toLowerCase() }, line); continue; }
      if ((m = /^ref\s+over\s+([^:]+?)\s*(?::\s*(.*))?$/i.exec(s))) { const of = m[1].split(',').map((x) => who(x, line)).filter(Boolean), e = push({ type: 'note', ref: true, pos: 'over', of, text: words(m[2] || '') }, line); if (m[2] === undefined) multi = { e, text: [], line }; continue; }
      if ((m = FRAGS.exec(s))) {
        const kind = m[1].toLowerCase().replace(/[+-]$/, ''); let lab = m[2], color = ''; const c = /^(#[0-9a-z]+|rgba?\([^)]*\))(?:\s+#[0-9a-z]+)*\s*/i.exec(lab); if (c) { color = toHex(/^#[0-9a-f]{3,8}$/i.test(c[1]) ? c[1] : c[1].replace(/^#/, '')); lab = lab.slice(c[0].length); }
        if (kind === 'rect' && !color) { color = toHex(lab); if (color) lab = ''; }
        frags.push({ line, kind }); push({ type: 'frag', kind: kind === 'parallel' ? 'par' : kind, label: label(lab), color }, line); continue;
      }
      if ((m = KIND_RE.exec(s))) { declare(m[1], m[2], line); continue; }
      note(line, 'I could not read “' + s.slice(0, 50) + '”. A message looks like “Alice -> Bob: Hello”.');
    }
    if (multi) { multi.e.text = words(multi.text.join('\n')); note(multi.line, 'This note has no “end note”, so it runs to the last line.'); }
    frags.reverse().forEach((f) => { if (!f.box) { note(f.line, '“' + f.kind + '” has no “end”, so it runs to the last line.'); push({ type: 'end' }, 0); } });
    model.boxes = model.boxes.filter((b) => b.ids.length); model.events.forEach((e) => { if (e.type === 'msg' && ctx.tags.has(e.line)) e.impact = ctx.tags.get(e.line); });
    return { model, notes };

    function message(s, line) {
      let m, from, to, op, rest = '', star = false;
      const NAME = '("[^"]*"|[^"]+?)';
      if (mer) {
        m = new RegExp('^' + NAME + '\\s*(<<-->>|<<->>|-->>|->>|-->|->|--x|-x|--\\)|-\\))\\s*([+-]?)\\s*("[^"]*"|[^:]+?)\\s*(?::\\s*(.*))?$').exec(s); if (!m || /:/.test(m[1])) return false;
        from = m[1]; op = m[2]; to = m[4]; rest = m[5] || '';
        const dash = op.indexOf('--') >= 0, e = { type: 'msg', from: who(from, line), to: who(to, line), text: words(rest), dash, head: /x$/.test(op) ? 'cross' : /\)$/.test(op) ? 'open' : /->$/.test(op) && !/>>$/.test(op) ? 'none' : 'arrow', both: op[0] === '<' };
        const p = by.get(e.to); if (p.created && !p.made) { p.made = true; e.create = true; }
        push(e, line); if (m[3] === '+') push({ type: 'activate', id: e.to }, line); if (m[3] === '-') push({ type: 'deactivate', id: e.from }, line);
        return true;
      }
      m = new RegExp('^' + NAME + '\\s*(<<?-(?:\\[[^\\]]*\\])?-?(?:>>?)?|x<?-(?:\\[[^\\]]*\\])?-?|o?-(?:\\[[^\\]]*\\])?-?(?:\\(\\d+\\))?(?:>>|>|\\\\\\\\?|\\/\\/?)[xo]?)\\s*(\\*|\\+\\+|--)?\\s*(.*)$').exec(s); if (!m || /:/.test(m[1].replace(/"[^"]*"/, '')) || /^(note|title)\b/i.test(m[1])) return false;
      from = m[1].replace(/^\[$/, 'Outside'); op = m[2]; star = m[3] === '*'; let tail = m[4];
      const t = /^("[^"]*"|[^:]*?)\s*(\+\+|--)?\s*(?::\s*(.*))?$/.exec(tail); if (!t) return false; to = t[1]; rest = t[3] || '';
      if (!clean(to)) { note(line, 'This arrow does not point at anyone yet.'); who(from, line); return true; }
      if (to.trim() === ']') to = 'Outside';
      const colour = /\[(#?[\w]+)/.exec(op), back = /^(<|x)/.test(op) && !/>/.test(op), body = op.replace(/\[[^\]]*\]/, '');
      const a = who(from, line), b = who(to, line), e = { type: 'msg', from: back ? b : a, to: back ? a : b, text: words(rest), dash: body.indexOf('--') >= 0, head: /x$|^x/.test(body) ? 'cross' : /<<|>>/.test(body) ? 'open' : 'arrow', both: /^<.*>/.test(body) };
      if (colour) { const h = toHex(colour[1]) || toHex(colour[1].replace(/^#/, '')); if (h && h !== '#ffffff') e.color = strong(h); }
      if (star) { e.create = true; const p = by.get(b); if (p.made || p.declared && model.events.some((q) => q.from === b || q.to === b)) e.create = false; p.made = true; }
      push(e, line); const after = m[3] === '++' || t[2] === '++' ? 'activate' : m[3] === '--' || t[2] === '--' ? 'deactivate' : ''; if (after) push({ type: after, id: after === 'activate' ? e.to : e.from }, line);
      return true;
    }
  }

  Object.assign(K, { parseFlow, parseSequence, colourOf: toHex, ICON_TINT: TINT });
})();
