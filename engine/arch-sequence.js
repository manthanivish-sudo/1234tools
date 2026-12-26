/**
 * Architecture Tools — sequence diagrams: K.sequenceScene(model, opts).
 *
 * The model comes from K.parseSequence(). Columns are as wide as the words
 * between them need, rows as high as theirs. Every message is one step of the
 * film, together with the notes, activation bars and block frames that belong
 * to it; participants and lifelines stay on the screen throughout.
 *
 * opts: { theme, brand, anim, title, subtitle, meta, secs, numbers, flow, key }.
 * The scene also carries marks: [{ id, line, box, step }] for an editor that
 * wants to find the words behind a message.
 */
(function () {
  'use strict';
  const K = window.ArchKit = window.ArchKit || {};

  const FS = 13.5, LH = 17.5, NFS = 12.5, NLH = 16.5, BAR = 10, DIVIDER = 40;
  const TYPE_ICON = { actor: 'user', database: 'database', queue: 'queue', entity: 'file', boundary: 'browser', control: 'gear', collections: 'bucket', browser: 'browser', mobile: 'mobile', cloud: 'cloud', bank: 'bank', server: 'server' };
  const FRAG_COLOUR = { alt: 1, opt: 2, loop: 7, par: 3, critical: 6, break: 6, ref: 8, group: 8 };

  function sequenceScene(model, o) {
    o = o || {};
    const th = K.theme(o.theme, o.brand), P = model.participants, ev = model.events, items = [], marks = [];
    const lift = (bg) => K.mix(bg, th.accent, th.dark ? 0.24 : 0.13), hotNow = new Map();
    const wide = (lines, size, weight) => Math.max.apply(null, [0].concat(lines.map((l) => K.measure(l, size, weight))));
    const col = new Map(P.map((p, i) => [p.id, i]));

    /* ---- participants ---- */
    const heads = P.map((p) => {
      const icon = TYPE_ICON[p.type] && !(p.type === 'actor' && K.guessIcon(p.name) === 'support') ? TYPE_ICON[p.type] : K.guessIcon(p.name) || null;
      const long = wide(p.name.split('\n'), 14.5, 600), word = wide(p.name.split(/\s+/), 14.5, 600);
      const n = { id: 'head:' + p.id, type: 'node', shape: p.type === 'actor' ? 'pill' : 'round', text: p.name, size: 14.5, icon: K.ICONS[icon] ? icon : undefined, color: p.color || (icon && K.ICON_TINT && K.ICON_TINT[K.ICONS[icon][0]]) || 1, x: 0, y: 0, h: 52 };
      if (p.impact && o.key) { n.impact = p.impact; const w = K.wear(n, o.key, th); if (w !== n) { n.tag = w.tag; n.dress = { color: w.color, fill: w.fill, worn: w.worn }; } }
      n.w = Math.max(112, Math.min(Math.max(190, word + 80), Math.ceil(long) + 34 + (n.icon ? 42 : 0) + (p.type === 'actor' ? 8 : 0)), n.tag ? Math.ceil(K.measure(n.tag, 11.6, 400)) + 34 + (n.icon ? 42 : 0) : 0); return K.fit(n);
    });
    const headH = Math.max.apply(null, [52].concat(heads.map((n) => n.h))); heads.forEach((n) => { n.h = headH; });

    /* ---- the words of every event, and the width they ask for ---- */
    let counter = 0, step = 1, on = o.numbers === undefined ? model.autonumber : !!o.numbers; if (on) counter = 1;
    const need = [], want = (i, j, w) => { if (i > j) [i, j] = [j, i]; if (i !== j) need.push([i, j, w]); }; let left0 = 0, right0 = 0;
    const L = P.length - 1, E = ev.map((e) => (e.impact && o.key ? K.wear(Object.assign({}, e), o.key, th) : Object.assign({}, e))), made = new Set();
    for (const e of E) {
      if (e.type === 'number' && o.numbers === undefined) { on = e.from > 0; if (on) counter = e.from; }
      if (e.type === 'msg') {
        e.i = col.get(e.from); e.j = col.get(e.to); const far = Math.abs(e.i - e.j);
        if (on) { e.num = counter; counter += step; }
        e.lines = K.wrap(e.text, e.i === e.j ? 210 : 250 + (far - 1) * 90, FS, 600); e.tw = wide(e.lines, FS, 600) + (e.num ? 26 : 0);
        if (e.create) { if (made.has(e.to) || e.i === e.j) e.create = false; made.add(e.to); }
        if (e.i === e.j) { if (e.i < L) want(e.i, e.i + 1, e.tw + 78); else right0 = Math.max(right0, e.tw + 66); } else want(e.i, e.j, e.tw + 52 + (e.create ? heads[e.j].w / 2 : 0));
      } else if (e.type === 'note') {
        e.is = e.of.map((id) => col.get(id)).sort((a, b) => a - b); e.a = e.is[0]; e.b = e.is[e.is.length - 1];
        e.lines = K.wrap(e.text, e.a === e.b ? 200 : 300, NFS, 400); e.tw = wide(e.lines, NFS, 400) + (e.ref ? 56 : 40); e.h = Math.max(1, e.lines.length) * NLH + (e.ref ? 30 : 16);
        if (e.pos === 'over' && e.a !== e.b) want(e.a, e.b, e.tw - 60);
        else if (e.pos === 'over') { if (e.a) want(e.a - 1, e.a, e.tw / 2 + 28); else left0 = Math.max(left0, e.tw / 2 + 8); if (e.a < L) want(e.a, e.a + 1, e.tw / 2 + 28); else right0 = Math.max(right0, e.tw / 2 + 8); }
        else if (e.pos === 'left') { if (e.a) want(e.a - 1, e.a, e.tw + 40); else left0 = Math.max(left0, e.tw + 22); } else if (e.b < L) want(e.b, e.b + 1, e.tw + 40); else right0 = Math.max(right0, e.tw + 22);
      }
    }
    const gap = []; for (let i = 0; i < L; i++) gap.push(Math.max(140, (heads[i].w + heads[i + 1].w) / 2 + 34));
    need.sort((a, b) => (a[1] - a[0]) - (b[1] - b[0]));
    for (const [i, j, w] of need) { let have = 0; for (let k = i; k < j; k++) have += gap[k]; if (have < w) for (let k = i; k < j; k++) gap[k] += (w - have) / (j - i); }
    const X = [0]; gap.forEach((g, i) => X.push(Math.round(X[i] + g)));

    /* ---- rows ---- */
    const boxTop = model.boxes.some((b) => b.title) ? 34 : model.boxes.length ? 14 : 0;
    let y = headH + 22, last = null, msgs = 0;
    const level = P.map(() => 0), open = P.map(() => []), bars = [], born = P.map(() => 0), died = P.map(() => null), frames = [], stack = [], waiting = [], steps = [], lineYs = [];
    const bgNow = () => (stack.length ? stack[stack.length - 1].bg : th.bg), grow = (a, b) => { if (stack.length) { const f = stack[stack.length - 1]; f.x0 = Math.min(f.x0, a); f.x1 = Math.max(f.x1, b); } };
    /* what arrives with a message; before the first one it waits for it */
    const join = (id) => { if (last) last.items.push(id); else waiting.push(id); }, before = [];
    const edge = (i, dir, lv) => X[i] + (lv > 0 ? (dir > 0 ? BAR / 2 + (lv - 1) * 5 : -BAR / 2) : 0);
    E.forEach((e, at) => {
      if (e.type === 'msg') {
        const id = 'm' + (++msgs), self = e.i === e.j, th0 = e.lines.length * LH; let lvA = level[e.i], lvB = level[e.j];
        for (let k = at + 1; k < E.length && !/^(msg|note|frag|else|end|divider)$/.test(E[k].type); k++) if (E[k].type === 'activate' && E[k].id === e.to) lvB++;
        y += 8; let g, box, tx, ty, side;
        if (self) {
          const h = Math.max(24, th0 - 8), x0 = edge(e.i, 1, lvA), x1 = edge(e.i, 1, lvB), xr = Math.max(x0, x1) + 34; y += Math.max(0, (th0 - h) / 2);
          g = K.polyline([[x0, y], [xr, y], [xr, y + h], [x1, y + h]], 9); tx = xr + 10; ty = y + h / 2; side = 'left'; e.ly = y + h; e.y0 = y;
          box = { x: X[e.i] - 8, y: Math.min(y, ty - th0 / 2) - 4, w: xr + 10 + e.tw - X[e.i] + 14, h: Math.max(h, th0) + 8 }; y += h + Math.max(0, (th0 - h) / 2) + 16;
        } else {
          const d = e.j > e.i ? 1 : -1, x0 = edge(e.i, d, lvA), x1 = e.create ? X[e.j] - d * heads[e.j].w / 2 : edge(e.j, -d, lvB), top = y; y += th0 + (th0 ? 7 : 4);
          if (e.create) y = Math.max(y, top + headH / 2);
          e.ly = e.y0 = y; g = K.polyline([[x0, y], [x1, y]], 0); tx = (x0 + x1) / 2; ty = y - 7 - th0 / 2; side = 'center';
          box = { x: Math.min(x0, x1) - 4, y: ty - th0 / 2 - 6, w: Math.abs(x1 - x0) + 8, h: th0 + 22 }; if (e.create) { born[e.j] = y - headH / 2; y += headH / 2; } y += 18;
        }
        g.mid = { x: tx, y: ty }; grow(self ? X[e.i] - 22 : Math.min(X[e.i], X[e.j]) - 26, self ? box.x + box.w + 4 : Math.max(X[e.i], X[e.j]) + 26);
        lineYs.push([e.ly, id]);
        const A = P[e.i].name, B = P[e.j].name, say = e.text.replace(/\n/g, ' ').trim(), path = self ? 'Within ' + A : A + (e.both ? ' ↔ ' : ' → ') + B;
        last = { id: 's' + msgs, title: say || path, text: say ? path : '', items: before.splice(0).concat(e.create ? ['head:' + e.to] : [], [id], waiting.splice(0)), line: e.line, msg: id, who: [e.i, e.j] }; steps.push(last);
        stack.forEach((f) => f.msgs.push(id));
        const line = { line: e.dash ? 'dashed' : 'solid', a1: e.head, a0: e.both ? 'arrow' : undefined, color: e.color, width: 2 }, ink = e.color ? K.mix(K.colour(e.color, th), th.ink, 0.35) : th.ink, bg = bgNow(), cross = !self && Math.abs(e.i - e.j) > 1;
        items.push({ kind: 'glow', id: 'glow:' + id, of: id, box, quiet: true, draw: (p) => p.path(K.rr(box.x - 4, box.y - 2, box.w + 8, box.h + 4, 9), { fill: lift(bg) }) });
        items.push({ kind: 'msg', id, edge: true, box, draw: (p, u) => K.drawEdge(p, line, g, th, u), over: (p, u) => label(p, e, tx, ty, side, ink, cross ? K.mix(bg, lift(bg), hotNow.get(id) || 0) : null, u),
          flow: (o.flow || 'packet') === 'none' ? null : (T) => one(K.flowOf(g, { type: o.flow || 'packet', rev: e.both ? 2 : 0, color: e.color ? K.colour(e.color, th) : th.accent, halo: bg, width: 2 }, T)) });
        marks.push({ id, line: e.line, box, step: steps.length - 1 });
      } else if (e.type === 'note') {
        y += 4; const id = 'n' + at; let x0, w = e.tw;
        if (e.pos === 'over') { if (e.a === e.b) x0 = X[e.a] - w / 2; else { w = Math.max(w, X[e.b] - X[e.a] + 64); x0 = (X[e.a] + X[e.b]) / 2 - w / 2; } } else x0 = e.pos === 'left' ? X[e.a] - w - 16 : X[e.b] + 16;
        const box = { x: x0, y, w, h: e.h }, c = K.colour(e.ref ? 8 : 4, th), fill = K.mix(th.bg, c, th.dark ? 0.2 : 0.13), y0 = y; y += e.h + 12; grow(x0 - 14, x0 + w + 14); join(id);
        items.push({ kind: 'note', id, box, draw: (p) => {
          if (e.ref) { p.path(K.rr(x0, y0, w, e.h, 6), { fill, stroke: K.mix(c, th.bg, 0.25), width: 1.3 }); tab(p, x0, y0, 'ref', c, th.bg); } else { p.path(K.SHAPES.note.path(x0, y0, w, e.h), { fill, stroke: K.mix(c, th.bg, 0.25), width: 1.2 }); p.path(K.SHAPES.note.extra(x0, y0, w, e.h), { stroke: K.mix(c, th.bg, 0.25), width: 1.2 }); }
          e.lines.forEach((l, i) => p.text(l, x0 + w / 2, y0 + (e.ref ? 22 : 8) + NLH * (i + 0.5), { size: NFS, weight: e.ref ? 600 : 400, fill: th.ink }));
        } });
        if (last && e.text && last.text.length + e.text.length < 150) last.text += (last.text ? '. ' : '') + e.text.replace(/\n/g, ' '); marks.push({ id, line: e.line, box, step: Math.max(0, steps.length - 1) });
      } else if (e.type === 'divider') {
        y += 6; const id = 'd' + at, y0 = y, lines = e.text; y += DIVIDER; before.push(id); const w = lines ? K.measure(lines, 13, 700) + 30 : 0;
        items.push({ kind: 'note', id, wide: true, box: { x: 0, y: y0, w: X[L], h: DIVIDER - 10 }, quiet: true, draw(p) { const b = this.box, m = y0 + 14, c = K.mix(th.line, th.bg, 0.45); p.path('M' + b.x + ' ' + (m - 2) + 'H' + (b.x + b.w) + 'M' + b.x + ' ' + (m + 2) + 'H' + (b.x + b.w), { stroke: c, width: 1.2 }); if (w) { const cx = b.x + b.w / 2; p.path(K.rr(cx - w / 2, m - 13, w, 26, 13), { fill: K.mix(th.bg, th.ink, 0.07), stroke: c, width: 1.2 }); p.text(lines, cx, m, { size: 13, weight: 700, fill: th.ink }); } } });
      } else if (e.type === 'space') y += 22;
      else if (e.type === 'frag') {
        const c = K.colour(e.color || FRAG_COLOUR[e.kind] || 8, th), f = { id: 'f' + at, kind: /^(rect|box|expandable)$/.test(e.kind) ? '' : e.kind, label: e.label, c, x0: 1e9, x1: -1e9, y0: y + 2, rows: [], msgs: [], bg: K.mix(bgNow(), c, (th.dark ? 0.09 : 0.045) * (e.color ? 1.8 : 1)) };
        stack.push(f); frames.push(f); before.push(f.id); f.head = f.kind || f.label ? 30 : 6; y += f.head + 4; items.push({ kind: 'frag', id: f.id, f, quiet: true, box: { x: 0, y: 0, w: 0, h: 0 }, draw: (p) => p.path(K.rr(f.x0, f.y0, f.x1 - f.x0, f.y1 - f.y0, 7), { fill: f.bg, stroke: K.mix(f.c, th.bg, 0.3), width: 1.4 }) }); before.push(f.id + ':t'); items.push({ kind: 'frag', id: f.id + ':t', f, words: true, quiet: true, box: { x: 0, y: 0, w: 0, h: 0 }, draw: (p) => frame(p, f) });
      } else if (e.type === 'else' && stack.length) {
        const f = stack[stack.length - 1], r = { y: y + 2, label: e.label, word: e.word }; f.rows.push(r); y += e.label ? 32 : 12; const id = 'r' + at; before.push(id);
        items.push({ kind: 'frag', id, f, row: r, words: true, quiet: true, box: { x: 0, y: r.y, w: 0, h: 24 }, draw: (p) => { p.path('M' + f.x0 + ' ' + r.y + 'H' + f.x1, { stroke: K.mix(f.c, th.bg, 0.3), width: 1.3, dash: [7, 5] }); if (r.label) guard(p, f.x0 + 12, r.y + 15, r.label, f); } });
      } else if (e.type === 'end' && stack.length) {
        const f = stack.pop(); if (f.x0 > f.x1) { f.x0 = X[0] - 30; f.x1 = (X[1] || X[0]) + 30; }
        f.tw = (f.kind ? K.measure(f.kind, 12, 700) + 30 : 10); const long = Math.max.apply(null, [f.tw + (f.label ? K.measure(f.label, NFS, 600) + 26 : 0)].concat(f.rows.map((r) => (r.label ? K.measure(r.label, NFS, 600) + 34 : 0)))), room = Math.max(f.x1 - f.x0, Math.min(long, 420)); f.x1 = f.x0 + room;
        f.y1 = y + 2; y += 16; grow(f.x0 - 10, f.x1 + 10);
      } else if (e.type === 'activate') { const i = col.get(e.id); if (i === undefined) return; const y0 = last && ev[at - 1] && lineYs.length && E.slice(0, at).reverse().find((q) => q.type === 'msg' || q.type === 'note').type === 'msg' ? lineYs[lineYs.length - 1][0] : y; open[i].push([y0, level[i]]); level[i]++; } else if (e.type === 'deactivate' || e.type === 'destroy') {
        const i = col.get(e.id); if (i === undefined) return; const prev = E.slice(0, at).reverse().find((q) => q.type === 'msg' || q.type === 'note'), y1 = prev && prev.type === 'msg' ? lineYs[lineYs.length - 1][0] : y;
        const shut = () => { const b = open[i].pop(); if (b) { bars.push([i, b[0], Math.max(b[0] + 14, y1), b[1]]); level[i]--; } };
        if (e.type === 'deactivate') { if (open[i].length) shut(); } else { while (open[i].length) shut(); if (died[i] === null) { died[i] = y1; const id = 'x' + i; join(id); if (y < y1 + 22) y = y1 + 22; items.push({ kind: 'note', id, quiet: true, box: { x: X[i] - 9, y: y1 - 9, w: 18, h: 18 }, draw: (p) => p.path('M' + (X[i] - 8) + ' ' + (y1 - 8) + 'L' + (X[i] + 8) + ' ' + (y1 + 8) + 'M' + (X[i] + 8) + ' ' + (y1 - 8) + 'L' + (X[i] - 8) + ' ' + (y1 + 8), { stroke: K.colour(6, th), width: 3 }) }); } }
      }
    });
    if (waiting.length && !steps.length) steps.push({ id: 's0', title: 'Notes', text: '', items: waiting.concat(before), who: [], line: 0 }); else if (steps.length) steps[steps.length - 1].items.push(...before);
    y += 10; const footY = y;
    open.forEach((l, i) => { while (l.length) { const b = l.pop(); bars.push([i, b[0], y - 6, b[1]]); } });

    /* ---- what lies behind the messages ---- */
    const back = [], lo = Math.min(X[0] - heads.concat({ w: 0 })[0].w / 2, X[0] - left0), hi = P.length ? Math.max(X[L] + heads[L].w / 2, X[L] + right0) : 0;
    for (const b of model.boxes) {
      const is = b.ids.map((id) => col.get(id)).filter((i) => i !== undefined); if (!is.length) continue; const a = Math.min.apply(null, is), z = Math.max.apply(null, is), c = b.color && b.color !== '#ffffff' ? b.color : K.colour(8, th);
      const bx = { x: X[a] - heads[a].w / 2 - 14, y: -boxTop, w: X[z] - X[a] + (heads[a].w + heads[z].w) / 2 + 28, h: footY + headH + boxTop + 14 };
      back.push({ kind: 'always', back: true, id: 'box' + back.length, quiet: true, box: bx, draw: (p) => { const tint = K.mix(th.bg, c, th.dark ? 0.16 : 0.11), hh = boxTop + headH + 12; p.path(K.rr(bx.x, bx.y, bx.w, hh, 12) + K.rr(bx.x, bx.y + bx.h - headH - 26, bx.w, headH + 26, 12), { fill: tint }); p.path(K.rr(bx.x, bx.y, bx.w, bx.h, 12), { stroke: K.mix(c, th.bg, 0.45), width: 1.2 }); if (b.title) p.text(b.title, bx.x + bx.w / 2, bx.y + 17, { size: 13, weight: 700, fill: K.mix(th.ink, th.bg, 0.15) }); } });
    }
    P.forEach((p, i) => { const y0 = born[i] + headH, y1 = died[i] === null ? footY : died[i]; back.push({ kind: born[i] ? 'born' : 'always', id: 'life:' + p.id, who: i, quiet: true, box: { x: X[i] - 1, y: y0, w: 2, h: y1 - y0 }, draw: (q) => q.path('M' + X[i] + ' ' + y0 + 'V' + y1, { stroke: K.mix(K.colour(heads[i].color, th), th.bg, 0.4), width: 1.5, dash: [6, 5] }) }); });
    const barItems = [];
    bars.sort((a, b) => a[3] - b[3] || a[1] - b[1]).forEach(([i, y0, y1, lv], n) => {
      /* a bar grows as the messages go down it */
      const cuts = lineYs.filter((l) => l[0] > y0 + 1 && l[0] < y1 - 1), ys = [y0].concat(cuts.map((l) => l[0]), [y1]), x0 = X[i] - BAR / 2 + lv * 5, c = K.colour(heads[i].color, th), fill = K.mix(th.bg, c, th.dark ? 0.45 : 0.3);
      for (let k = 0; k + 1 < ys.length; k++) {
        const a = ys[k], b = ys[k + 1], from = lineYs.filter((l) => l[0] <= a + 1).pop(), id = 'b' + n + '_' + k, s = steps.find((q) => from && q.msg === from[1]) || steps[0]; if (s) s.items.push(id);
        barItems.push({ kind: 'bar', id, who: i, quiet: true, box: { x: x0, y: a, w: BAR, h: b - a }, draw: (p) => { p.path('M' + x0 + ' ' + a + 'H' + (x0 + BAR) + 'V' + (b + (k + 2 < ys.length ? 0.6 : 0)) + 'H' + x0 + 'Z', { fill }); p.path((k ? 'M' + x0 + ' ' + a : 'M' + (x0 + BAR) + ' ' + a + 'H' + x0) + 'V' + b + (k + 2 < ys.length ? 'M' : 'H') + (k + 2 < ys.length ? (x0 + BAR) + ' ' + b : (x0 + BAR)) + 'V' + a, { stroke: c, width: 1.3, cap: 'butt' }); } });
      }
    });
    frames.forEach((f) => { items.forEach((it) => { if (it.f === f) { it.box = it.row ? { x: f.x0, y: it.row.y, w: f.x1 - f.x0, h: 24 } : { x: f.x0, y: f.y0, w: f.x1 - f.x0, h: f.y1 - f.y0 }; } }); });
    const reach = [lo].concat(frames.map((f) => f.x0)), far = [hi].concat(frames.map((f) => f.x1)); items.forEach((it) => { if (it.wide) { const a = Math.min.apply(null, reach), b = Math.max.apply(null, far); it.box.x = a; it.box.w = b - a; } });
    const front = [];
    P.forEach((p, i) => { const top = Object.assign({}, heads[i], heads[i].dress, { x: X[i] - heads[i].w / 2, y: born[i] }), foot = died[i] === null ? Object.assign({}, top, { y: footY }) : null; front.push({ kind: born[i] ? 'born' : 'head', id: 'head:' + p.id, who: i, quiet: true, box: { x: top.x, y: top.y, w: top.w, h: headH }, draw: (q) => K.drawNode(q, top, th) }); if (foot) front.push({ kind: born[i] ? 'born' : 'head', id: 'foot:' + p.id, who: i, quiet: true, box: { x: top.x, y: footY, w: top.w, h: headH }, draw: (q) => K.drawNode(q, foot, th) }); marks.push({ id: 'head:' + p.id, line: p.line, box: { x: top.x, y: top.y, w: top.w, h: headH }, step: -1 }); });
    const of = (k) => items.filter((it) => it.kind === k), fr = of('frag'), all = back.filter((b) => b.back).concat(fr.filter((x) => !x.words), back.filter((b) => !b.back), barItems, fr.filter((x) => x.words), of('glow'), of('msg'), of('note'), front);

    /* ---- the film ---- */
    const n = steps.length, each = o.secs ? Number(o.secs) : n > 24 ? K.clamp(54 / n, 0.9, 2.2) : 2.2;
    steps.forEach((s) => { s.secs = each; });
    const bornStep = new Map(); steps.forEach((s) => s.items.forEach((id) => { if (/^head:/.test(id)) bornStep.set(id.slice(5), 1); }));
    P.forEach((p, i) => { if (born[i]) { const s = steps.find((q) => q.items.indexOf('head:' + p.id) >= 0); if (s) s.items.push('life:' + p.id, 'foot:' + p.id); } });
    const sc = K.scene({ items: all, steps, anim: o.anim, theme: th, title: o.title === undefined ? model.title : o.title || model.title, subtitle: o.subtitle, meta: o.meta, key: K.keyFor(o.key, P, ev), tune });
    sc.marks = marks;
    return sc;

    function tune(sc) {
      const kind = new Map(sc.items.map((it) => [it.id, it])), raw = sc.state, talks = P.map((p, i) => steps.filter((s) => s.who.indexOf(i) >= 0).map((s) => s.msg));
      /* heads and lifelines never leave; in a walkthrough only those not speaking step back */
      sc.state = (id, t) => {
        const it = kind.get(id), k = it && it.kind; let s;
        if (k === 'glow') { s = sc.mode === 'flow' ? 0 : raw(it.of, t).hot; return { a: s, p: 1, hot: 0, fl: 0 }; }
        if (k === 'msg') hotNow.set(id, sc.mode === 'flow' ? 0 : raw(id, t).hot);
        if (sc.mode === 'flow') return raw(id, t);
        if (sc.mode === 'build') {
          if (k === 'head' || k === 'always') return { a: 1, p: 1, hot: 0, fl: 0 };
          s = raw(id, t); if (k === 'msg') s.fl = s.p >= 1 ? Math.max(s.hot, t > sc.steps[sc.steps.length - 1].start ? sc.overview(t) : 0) : 0; return s;
        }
        const lit = (ids) => { let a = 0; for (const m of ids) { a = Math.max(a, raw(m, t).a); if (a > 0.99) break; } return Math.max(0, (a - 0.22) / 0.78); };
        if (k === 'always' && it.who === undefined) return { a: 1, p: 1, hot: 0, fl: 0 };
        if (it && it.who !== undefined) return { a: (k === 'bar' ? 0.35 : 0.5) + (k === 'bar' ? 0.65 : 0.5) * lit(talks[it.who]), p: 1, hot: 0, fl: 0 };
        if (k === 'frag') return { a: 0.35 + 0.65 * lit(it.f.msgs), p: 1, hot: 0, fl: 0 };
        return raw(id, t);
      };
    }

    /* one thing travels with one message */
    function one(f) { if (f.type === 'packet' || f.type === 'pulse') f.k = 1; return f; }
    /* ---- painting ---- */
    function label(p, e, x, y0, side, ink, plate, u) {
      if (!e.lines.length && !e.num) return;
      p.group(K.clamp(u * 2.5, 0, 1), null, () => {
        const w = e.tw, h = e.lines.length * LH, x0 = side === 'left' ? x : x - w / 2, nw = e.num ? 26 : 0;
        if (plate) p.path(K.rr(x0 - 6, y0 - h / 2 - 1, w + 12, h + 2, 5), { fill: plate, plate: true });
        if (e.num) { const r = String(e.num).length > 2 ? 11.5 : 9.5; p.path(K.circle(x0 + 10, e.lines.length ? y0 : e.y0, r), { fill: th.accent }); p.text(String(e.num), x0 + 10, e.lines.length ? y0 : e.y0, { size: 10.5, weight: 700, fill: K.inkOn(th.accent) }); }
        e.lines.forEach((l, i) => p.text(l, side === 'left' ? x0 + nw : x0 + nw + (w - nw) / 2, y0 + (i - (e.lines.length - 1) / 2) * LH, { size: FS, weight: 600, align: side, fill: ink }));
      });
    }
    function tab(p, x, y0, word, c, bg) { const w = K.measure(word, 12, 700) + 20; p.path('M' + (x + 6) + ' ' + y0 + 'H' + (x + w + 7) + 'V' + (y0 + 12) + 'L' + (x + w) + ' ' + (y0 + 21) + 'H' + x + 'V' + (y0 + 6) + 'Q' + x + ' ' + y0 + ' ' + (x + 6) + ' ' + y0 + 'Z', { fill: K.mix(bg, c, th.dark ? 0.4 : 0.22), stroke: K.mix(c, th.bg, 0.25), width: 1.2 }); p.text(word, x + 10, y0 + 10.5, { size: 12, weight: 700, align: 'left', fill: th.ink }); return w; }
    function guard(p, x, y0, words, f) { const max = f.x1 - x - 10; let l = K.wrap(words, Math.max(60, max), NFS, 600); if (l.length > 1) l = [l[0].replace(/.{0,2}$/, '') + '…']; const w = K.measure(l[0] || '', NFS, 600); p.path(K.rr(x - 4, y0 - 9, w + 8, 18, 4), { fill: f.bg, plate: true }); p.text(l[0] || '', x, y0, { size: NFS, weight: 600, align: 'left', fill: K.mix(th.ink, f.c, 0.25) }); }
    function frame(p, f) {
      const w = f.kind ? tab(p, f.x0, f.y0, f.kind, f.c, f.bg) : 0; if (f.label) guard(p, f.x0 + w + 16, f.y0 + 13, f.label, f);
    }
  }

  K.sequenceScene = sequenceScene;
})();
