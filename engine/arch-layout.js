/**
 * Architecture Tools — automatic layout: K.layout(doc, { dir }).
 *
 * Boxes go in layers along the flow: loops are opened, every box gets the
 * layer after the last box that points at it, long connectors are given a
 * lane of their own, crossings are reduced, and then each layer is moved
 * sideways so that chains run straight. A container is laid out first and is
 * then one large box in its parent, with its connectors still aimed at the
 * boxes inside. Swimlanes share one set of layers. Parts that are not
 * connected are laid out apart and packed.
 *
 * The same document always gives the same picture, and boxes never overlap:
 * the last step that moves anything keeps the gaps as hard limits.
 */
(function () {
  'use strict';
  const K = window.ArchKit = window.ArchKit || {};

  const GAP = 40, SIDE = 24, TITLE = 44, LANE_HEAD = 128, LANEV_HEAD = 40;

  /* ------------------------------------------------------------------ */
  /* one connected part: items with a size along (m) and across (c)     */
  /* ------------------------------------------------------------------ */
  /** Which links must be turned round so that nothing goes in a circle. */
  function backLinks(n, L) {
    const out = Array.from({ length: n }, () => []), indeg = new Array(n).fill(0), rev = new Array(L.length).fill(false), mark = new Array(n).fill(0);
    L.forEach((l, i) => { out[l.a].push(i); indeg[l.b]++; });
    const visit = (root) => {
      const stack = [[root, 0]]; mark[root] = 1;
      while (stack.length) {
        const top = stack[stack.length - 1], [v] = top;
        if (top[1] >= out[v].length) { mark[v] = 2; stack.pop(); continue; }
        const i = out[v][top[1]++], w = L[i].b;
        if (mark[w] === 1) rev[i] = true; else if (!mark[w]) { mark[w] = 1; stack.push([w, 0]); }
      }
    };
    for (let v = 0; v < n; v++) if (!indeg[v] && !mark[v]) visit(v);
    for (let v = 0; v < n; v++) if (!mark[v]) visit(v);
    return rev;
  }
  /** Longest-path layers, then boxes with little behind them move up to what they feed. */
  function layersOf(n, E) {
    const out = Array.from({ length: n }, () => []), inn = Array.from({ length: n }, () => []), deg = new Array(n).fill(0), rank = new Array(n).fill(0), topo = [];
    E.forEach((e) => { out[e.a].push(e); inn[e.b].push(e); deg[e.b]++; });
    for (let v = 0; v < n; v++) if (!deg[v]) topo.push(v);
    for (let i = 0; i < topo.length; i++) for (const e of out[topo[i]]) { rank[e.b] = Math.max(rank[e.b], rank[e.a] + e.len); if (!--deg[e.b]) topo.push(e.b); }
    for (let i = topo.length - 1; i >= 0; i--) { const v = topo[i]; if (out[v].length > inn[v].length) rank[v] = Math.max(rank[v], Math.min.apply(null, out[v].map((e) => rank[e.b] - e.len))); }
    const lo = Math.min.apply(null, rank); return rank.map((r) => r - lo);
  }

  /** Least squares on a line: wanted places d with weights w, at least s[i] between i and i + 1. */
  function separate(d, w, s) {
    const off = [0]; for (let i = 1; i < d.length; i++) off.push(off[i - 1] + s[i - 1]);
    const blocks = [];
    for (let i = 0; i < d.length; i++) {
      let b = { n: 1, w: w[i], v: d[i] - off[i] };
      while (blocks.length && blocks[blocks.length - 1].v > b.v) { const a = blocks.pop(); b = { n: a.n + b.n, w: a.w + b.w, v: (a.v * a.w + b.v * b.w) / (a.w + b.w) }; }
      blocks.push(b);
    }
    const x = []; for (const b of blocks) for (let i = 0; i < b.n; i++) x.push(b.v + off[x.length]);
    return x;
  }

  function layered(N, L, o) {
    const n = N.length;
    if (n === 1) return { at: [{ m: 0, c: 0 }], M: N[0].m, C: N[0].c };
    const rev = backLinks(n, L);
    const E = L.map((l, i) => (rev[i] ? { a: l.b, b: l.a, oa: l.ob, ob: l.oa, len: 1, lab: l.lab, back: true } : { a: l.a, b: l.b, oa: l.oa, ob: l.ob, len: l.len || 1, lab: l.lab }));
    const rank = layersOf(n, E), R = Math.max.apply(null, rank) + 1;

    /* vertices: the items, then one stand-in per layer a long link passes */
    const V = N.map((x, i) => ({ m: x.m, c: x.c, r: rank[i], hint: x.hint, big: x.big })), S = [];
    for (const e of E) {
      let u = e.a, ou = e.oa; const span = rank[e.b] - rank[e.a];
      for (let k = 1; k < span; k++) { V.push({ m: 0, c: e.lab ? 26 : 14, r: rank[e.a] + k, dummy: true, back: e.back }); S.push({ u, v: V.length - 1, ou, ov: 0, w: k === 1 ? 2 : 8 }); u = V.length - 1; ou = 0; }
      S.push({ u, v: e.b, ou, ov: e.ob, w: span > 1 ? 2 : e.back ? 1 : 3 });
    }
    const up = V.map(() => []), dn = V.map(() => []);
    S.forEach((s) => { dn[s.u].push(s); up[s.v].push(s); });

    /* ---- order inside the layers ---- */
    let lay = Array.from({ length: R }, () => []);
    const pos = new Array(V.length).fill(0), seen = new Array(V.length).fill(false);
    const starts = N.map((x, i) => i).sort((a, b) => rank[a] - rank[b] || (N[a].hint === undefined || N[b].hint === undefined ? 0 : N[a].hint - N[b].hint) || a - b);
    for (const s0 of starts) { const st = [s0]; while (st.length) { const v = st.pop(); if (seen[v]) continue; seen[v] = true; lay[V[v].r].push(v); for (let i = dn[v].length - 1; i >= 0; i--) st.push(dn[v][i].v); } }
    const index = () => lay.forEach((l) => { l.forEach((v, i) => { pos[v] = i; }); });
    const last = (l) => l.sort((a, b) => (V[a].back ? 1 : 0) - (V[b].back ? 1 : 0) || pos[a] - pos[b]);
    index(); lay.forEach(last); index();
    const at = (v, off) => pos[v] + (V[v].c > 1 ? Math.max(-0.49, Math.min(0.49, off / V[v].c)) : 0);
    const segsAt = Array.from({ length: R }, () => []); S.forEach((s) => segsAt[V[s.u].r].push(s));
    function crossings() {
      let t = 0;
      for (const list of segsAt) {
        if (list.length < 2) continue;
        const q = list.map((s) => [at(s.u, s.ou), at(s.v, s.ov)]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        for (let i = 1; i < q.length; i++) for (let j = 0; j < i; j++) if (q[j][1] > q[i][1] + 1e-9 && q[j][0] < q[i][0] - 1e-9) t++;
      }
      return t;
    }
    const pair = (a, b, list, end, eo) => { let t = 0; for (const s of list[a]) for (const q of list[b]) { const x = at(s[end], s[eo]), y = at(q[end], q[eo]); if (x > y + 1e-9) t++; else if (x < y - 1e-9) t--; } return t; };
    function swapPass() {
      let any = false;
      for (const l of lay) for (let i = 1; i < l.length; i++) {
        const a = l[i - 1], b = l[i]; if (V[a].back !== V[b].back) continue;
        if (pair(a, b, up, 'u', 'ou') + pair(a, b, dn, 'v', 'ov') > 0) { l[i - 1] = b; l[i] = a; pos[a] = i; pos[b] = i - 1; any = true; }
      }
      return any;
    }
    const small = V.length < 500;
    let best = lay.map((l) => l.slice()), bestX = crossings();
    for (let it = 0; it < (small ? 14 : 4) && bestX; it++) {
      const down = it % 2 === 0;
      for (let k = 1; k < R; k++) {
        const r = down ? k : R - 1 - k, l = lay[r], key = new Map();
        l.forEach((v, i) => { const q = down ? up[v] : dn[v]; key.set(v, q.length ? q.reduce((t, s) => t + (down ? at(s.u, s.ou) : at(s.v, s.ov)), 0) / q.length : i); });
        l.sort((a, b) => (V[a].back ? 1 : 0) - (V[b].back ? 1 : 0) || key.get(a) - key.get(b) || pos[a] - pos[b]);
        l.forEach((v, i) => { pos[v] = i; });
      }
      if (small) for (let k = 0; k < 6 && swapPass(); k++);
      const c = crossings(); if (c < bestX) { bestX = c; best = lay.map((l) => l.slice()); }
    }
    lay = best; index();

    /* ---- places across the flow ---- */
    const gapOf = (a, b) => (V[a].c + V[b].c) / 2 + (V[a].dummy || V[b].dummy ? (V[a].dummy && V[b].dummy ? 14 : 24) : GAP + (V[a].big || V[b].big ? 10 : 0));
    const x = new Array(V.length).fill(0), seps = lay.map((l) => l.slice(1).map((v, i) => gapOf(l[i], v)));
    lay.forEach((l, r) => { let p = 0; l.forEach((v, i) => { if (i) p += seps[r][i - 1]; x[v] = p; }); const mid = p / 2; l.forEach((v) => { x[v] -= mid; }); });
    const settle = (r, useUp, useDn) => {
      const l = lay[r], d = [], w = [];
      for (const v of l) {
        let t = 0, k = 0;
        if (useUp) for (const s of up[v]) { t += s.w * (x[s.u] + s.ou - s.ov); k += s.w; }
        if (useDn) for (const s of dn[v]) { t += s.w * (x[s.v] + s.ov - s.ou); k += s.w; }
        d.push(k ? t / k : x[v]); w.push(k || 0.05);
      }
      separate(d, w, seps[r]).forEach((v, i) => { x[l[i]] = v; });
    };
    const rounds = small ? 16 : 5;
    for (let it = 0; it < rounds; it++) {
      const both = it >= 4;
      for (let r = 0; r < R; r++) settle(r, true, both);
      for (let r = R - 1; r >= 0; r--) settle(r, both, true);
    }
    if (V.length < 900) straighten();

    /* Move whole straight runs sideways while that shortens the bends. */
    function straighten() {
      const bend = (s) => x[s.v] + s.ov - x[s.u] - s.ou;
      const run = (v0, no) => { const set = new Set([v0]), st = [v0]; while (st.length) { const v = st.pop(); for (const list of [up[v], dn[v]]) for (const s of list) { if (s === no || Math.abs(bend(s)) > 0.5) continue; const q = s.u === v ? s.v : s.u; if (!set.has(q)) { set.add(q); st.push(q); } } } return set; };
      const free = (set, by) => { for (const v of set) { const l = lay[V[v].r], i = pos[v], s = seps[V[v].r]; if (by < 0 && i && !set.has(l[i - 1]) && x[v] + by - x[l[i - 1]] < s[i - 1] - 0.01) return false; if (by > 0 && i < l.length - 1 && !set.has(l[i + 1]) && x[l[i + 1]] - x[v] - by < s[i] - 0.01) return false; } return true; };
      const gain = (set, by) => { let t = 0; for (const v of set) { for (const s of up[v]) if (!set.has(s.u)) { const b = bend(s); t += s.w * (cost(b + by) - cost(b)); } for (const s of dn[v]) if (!set.has(s.v)) { const b = bend(s); t += s.w * (cost(b - by) - cost(b)); } } return t; };
      const cost = (b) => { b = Math.abs(b); return b < 0.5 ? 0 : b + 14; };   /* a small step looks worse than its length says */
      for (let it = 0; it < 8; it++) {
        let moved = false;
        for (const s of S) {
          const b = bend(s); if (Math.abs(b) <= 0.5) continue;
          let top = -0.5, pick = null;
          for (const [set, by] of [[run(s.u, s), b], [run(s.v, s), -b], [new Set([s.u]), b], [new Set([s.v]), -b]]) { if (set.has(s.u) && set.has(s.v)) continue; const g = gain(set, by); if (g < top && free(set, by)) { top = g; pick = [set, by]; } }
          if (pick) { for (const v of pick[0]) x[v] += pick[1]; moved = true; }
        }
        if (!moved) break;
      }
    }

    /* ---- places along the flow: room for the words on the connectors ---- */
    const base = o.lr ? 76 : 62, thick = new Array(R).fill(0), room = new Array(R).fill(base), bends = new Array(R).fill(0);
    for (const v of V) thick[v.r] = Math.max(thick[v.r], v.m);
    for (const e of E) if (e.lab && rank[e.b] - rank[e.a] === 1) room[rank[e.a]] = Math.max(room[rank[e.a]], e.lab);
    for (const s of S) if (Math.abs(x[s.v] + s.ov - x[s.u] - s.ou) > 14) bends[V[s.u].r]++;
    const start = [0]; for (let r = 1; r < R; r++) start[r] = start[r - 1] + thick[r - 1] + room[r - 1] + Math.min(60, Math.max(0, bends[r - 1] - 4) * 7);
    let lo = 1e9, hi = -1e9; V.forEach((v, i) => { lo = Math.min(lo, x[i] - v.c / 2); hi = Math.max(hi, x[i] + v.c / 2); });
    return { at: N.map((q, i) => ({ m: start[rank[i]] + (thick[rank[i]] - q.m) / 2, c: x[i] - q.c / 2 - lo })), M: start[R - 1] + thick[R - 1], C: hi - lo };
  }

  /* ------------------------------------------------------------------ */
  /* the whole document                                                 */
  /* ------------------------------------------------------------------ */
  function layout(input, opts) {
    opts = opts || {};
    const want = String(opts.dir || input.dir || 'LR').toUpperCase(), flip = want === 'RL' || want === 'BT', DIR = want === 'TB' || want === 'BT' || want === 'TD' ? 'TB' : 'LR';
    const doc = Object.assign({}, input, { dir: flip ? '' : DIR, nodes: input.nodes.map((n) => K.fit(Object.assign({}, n))), edges: input.edges.map((e) => { const c = Object.assign({}, e); delete c.fs; delete c.ts; delete c.lp; return c; }) });
    if (!doc.nodes.length) return doc;
    const by = new Map(doc.nodes.map((n) => [n.id, n])), kids = new Map([['', []]]);
    const parentOf = (n) => (n.parent && by.has(n.parent) && by.get(n.parent).type === 'group' ? n.parent : '');
    doc.nodes.forEach((n) => { if (n.type === 'group') kids.set(n.id, []); });
    doc.nodes.forEach((n) => { kids.get(parentOf(n)).push(n); });
    const edges = doc.edges.filter((e) => by.has(e.from) && by.has(e.to)), min = opts.min || {};
    const loops = new Map(); edges.forEach((e) => { if (e.from === e.to) loops.set(e.from, e.text || ' '); });
    const chainOf = new Map(); doc.nodes.forEach((n) => { const c = [n.id]; let p = parentOf(n), k = 0; while (p && k++ < 40) { c.push(p); p = parentOf(by.get(p)); } c.push(''); chainOf.set(n.id, c); });
    let seat = null;   /* where everything was after the first pass, to order the second one */

    const labelRoom = (e, lr) => { if (!e.text) return 0; const l = K.wrap(e.text, 190, 12.5, 600), w = Math.max.apply(null, l.map((s) => K.measure(s, 12.5, 600))); return lr ? Math.ceil(w) + 56 : l.length * 16 + 56; };

    /* the children of a container (or of the page) as items: { ids inside, w, h, spots } */
    function itemsOf(list) {
      const items = [], pools = {};
      for (const n of list) {
        if (n.type === 'group' && (n.shape === 'lane' || n.shape === 'lanev')) { if (!pools[n.shape]) { pools[n.shape] = { lanes: [], kind: n.shape }; items.push(pools[n.shape]); } pools[n.shape].lanes.push(n); } else items.push({ n });
      }
      return items.map((it) => {
        if (it.lanes) return pool(it.lanes, it.kind);
        if (it.n.type === 'group') return container(it.n);
        const n = it.n, b = K.nodeBox(Object.assign({}, n, { x: 0, y: 0 })), more = loops.has(n.id);
        const w = b.w + (more ? 44 : 0), h = b.h + (more ? 40 : 0);
        return { w, h, spots: new Map([[n.id, { x: -b.x, y: -b.y, w: n.w, h: n.h, ox: -b.x, oy: -b.y, W: w, H: h }]]) };
      });
    }
    function container(g) {
      const inner = arrange(kids.get(g.id), DIR === 'LR', g.id);
      const title = K.measure(g.text || '', g.size || 14, 700) + (g.sub ? K.measure(g.sub, (g.size || 14) * 0.82, 400) + 10 : 0) + (g.icon || g.img ? 28 : 0) + 34;
      const top = g.text || g.sub || g.icon ? TITLE : SIDE, W = Math.ceil(Math.max(inner.w + 2 * SIDE, title, 150)), H = Math.ceil(Math.max(inner.h + top + SIDE, 96));
      const spots = new Map([[g.id, { x: 0, y: 0, w: W, h: H }]]), dx = (W - inner.w) / 2;
      inner.spots.forEach((s, id) => spots.set(id, Object.assign({}, s, { x: s.x + dx, y: s.y + top })));
      return { w: W, h: H, spots, big: true };
    }

    /** Links between items, from the connectors of the boxes inside them. */
    function linksOf(items, owner, lr) {
      const home = new Map(); items.forEach((it, i) => it.spots.forEach((s, id) => home.set(id, i)));
      const out = [], pull = items.map(() => []);
      for (const e of edges) {
        const a = home.get(e.from), b = home.get(e.to);
        if (a === undefined && b === undefined) continue;
        if (a === undefined || b === undefined) { const i = a === undefined ? b : a, far = seat && seat.get(a === undefined ? e.from : e.to); if (chainOf.get(a === undefined ? e.from : e.to).indexOf(owner) < 0 || owner === '') pull[i].push(far ? (lr ? far.y + far.h / 2 : far.x + far.w / 2) : 0); continue; }
        if (a === b) continue;
        const off = (i, id) => { const s = items[i].spots.get(id); return lr ? s.y + s.h / 2 - items[i].h / 2 : s.x + s.w / 2 - items[i].w / 2; };
        out.push({ a, b, oa: off(a, e.from), ob: off(b, e.to), lab: labelRoom(e, lr), len: Math.max(1, Math.min(6, Number(min[e.id]) || 1)) });
      }
      return { links: out, pull };
    }

    function arrange(list, lr, owner) {
      if (!list.length) return { w: 0, h: 0, spots: new Map() };
      const items = itemsOf(list), { links, pull } = linksOf(items, owner, lr);
      const root = items.map((x, i) => i), find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
      links.forEach((l) => { const a = find(l.a), b = find(l.b); if (a !== b) root[Math.max(a, b)] = Math.min(a, b); });
      const parts = new Map(); items.forEach((x, i) => { const r = find(i); if (!parts.has(r)) parts.set(r, []); parts.get(r).push(i); });
      const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
      const done = Array.from(parts.values()).map((idx) => {
        const at = new Map(idx.map((v, i) => [v, i]));
        const res = layered(idx.map((i) => ({ m: lr ? items[i].w : items[i].h, c: lr ? items[i].h : items[i].w, big: items[i].big, hint: seat && pull[i].length ? mean(pull[i]) : undefined })), links.filter((l) => at.has(l.a)).map((l) => Object.assign({}, l, { a: at.get(l.a), b: at.get(l.b) })), { lr });
        const ext = [].concat(...idx.map((i) => pull[i]));
        return { idx, res, ext: ext.length > 0, hint: seat && ext.length ? mean(ext) : undefined };
      });
      /* parts with a line to the outside stand one beside the other across the flow; the rest fill rows */
      const linked = done.filter((d) => d.ext), rest = done.filter((d) => !d.ext), placed = [];
      if (linked.every((d) => d.hint !== undefined)) linked.sort((a, b) => a.hint - b.hint);
      const gap = GAP + (owner ? 0 : 20); let M = 0, C = 0;
      if (linked.length) {
        const cols = Math.ceil(linked.length / 8), per = Math.ceil(linked.length / cols); let m0 = 0;
        for (let k = 0; k < cols; k++) { const col = linked.slice(k * per, (k + 1) * per), wide = Math.max.apply(null, col.map((d) => d.res.M)); let c0 = 0; for (const d of col) { placed.push([d, m0 + (wide - d.res.M) / 2, c0]); c0 += d.res.C + GAP; } C = Math.max(C, c0 - GAP); m0 += wide + 60; }
        M = m0 - 60;
      }
      if (rest.length) {
        let area = 0, wide = M; for (const d of rest) { area += (d.res.M + gap) * (d.res.C + gap); wide = Math.max(wide, d.res.M); }
        const limit = Math.max(wide, Math.sqrt(area * (lr ? 1.8 : 0.9))); let m = 0, c = C ? C + gap : 0, high = 0;
        for (const d of rest) { if (m && m + d.res.M > limit) { m = 0; c += high + gap; high = 0; } placed.push([d, m, c]); m += d.res.M + gap; high = Math.max(high, d.res.C); M = Math.max(M, m - gap); C = Math.max(C, c + d.res.C); }
      }
      const spots = new Map();
      for (const [d, m0, c0] of placed) d.idx.forEach((i, k) => { const p = d.res.at[k], X = lr ? m0 + p.m : c0 + p.c, Y = lr ? c0 + p.c : m0 + p.m; items[i].spots.forEach((s, id) => spots.set(id, Object.assign({}, s, { x: s.x + X, y: s.y + Y }))); });
      return { w: lr ? M : C, h: lr ? C : M, spots };
    }

    /** Swimlanes: one set of layers for all of them, each box in its own lane. */
    function pool(lanes, kind) {
      const lr = kind === 'lane', PADC = 30, items = [], laneOf = [];
      lanes.forEach((g, k) => itemsOf(kids.get(g.id)).forEach((it) => { items.push(it); laneOf.push(k); }));
      const { links } = linksOf(items, '\n', lr), n = items.length;
      const rev = backLinks(n, links), E = links.map((l, i) => (rev[i] ? { a: l.b, b: l.a, len: 1, lab: l.lab } : l));
      let rank = n ? layersOf(n, E) : [];
      /* boxes nobody points at are spread along their lane */
      const joined = new Set([].concat(...links.map((l) => [l.a, l.b]))), next = lanes.map(() => 0); rank = rank.map((r, i) => (joined.has(i) ? r : next[laneOf[i]]++));
      const R = n ? Math.max.apply(null, rank) + 1 : 1, m = (i) => (lr ? items[i].w : items[i].h), c = (i) => (lr ? items[i].h : items[i].w);
      const cells = lanes.map(() => Array.from({ length: R }, () => [])); items.forEach((x, i) => cells[laneOf[i]][rank[i]].push(i));
      const place = items.map((x, i) => laneOf[i]);
      for (let it = 0; it < 4; it++) cells.forEach((row) => row.forEach((cell) => {
        const want = new Map(cell.map((i) => { const l = links.filter((q) => q.a === i || q.b === i).map((q) => place[q.a === i ? q.b : q.a]); return [i, l.length ? l.reduce((a, b) => a + b, 0) / l.length : place[i]]; }));
        cell.sort((a, b) => want.get(a) - want.get(b) || a - b); cell.forEach((i, k) => { place[i] = laneOf[i] + (k - (cell.length - 1) / 2) * 0.1; });
      }));
      const thick = new Array(R).fill(0), room = new Array(R).fill(lr ? 70 : 60); items.forEach((x, i) => { thick[rank[i]] = Math.max(thick[rank[i]], m(i)); });
      E.forEach((e) => { if (e.lab && rank[e.b] - rank[e.a] === 1) room[rank[e.a]] = Math.max(room[rank[e.a]], e.lab); });
      const head = lr ? LANE_HEAD : LANEV_HEAD, start = [head + 28]; for (let r = 1; r < R; r++) start[r] = start[r - 1] + thick[r - 1] + room[r - 1];
      const long = Math.ceil(Math.max(start[R - 1] + thick[R - 1] + 28, lr ? 520 : 320)), spots = new Map(); let c0 = 0;
      lanes.forEach((g, k) => {
        const tall = cells[k].map((cell) => cell.reduce((t, i) => t + c(i) + 34, 0) - (cell.length ? 34 : 0));
        const size = Math.ceil(Math.max(lr ? 110 : 190, Math.max.apply(null, tall) + 2 * PADC));
        spots.set(g.id, lr ? { x: 0, y: c0, w: long, h: size } : { x: c0, y: 0, w: size, h: long });
        cells[k].forEach((cell, r) => { let q = c0 + (size - tall[r]) / 2; for (const i of cell) { const X = lr ? start[r] + (thick[r] - m(i)) / 2 : q, Y = lr ? q : start[r] + (thick[r] - m(i)) / 2; items[i].spots.forEach((s, id) => spots.set(id, Object.assign({}, s, { x: s.x + X, y: s.y + Y }))); q += c(i) + 34; } });
        c0 += size;
      });
      return { w: lr ? long : c0, h: lr ? c0 : long, spots, big: true };
    }

    let res = arrange(kids.get(''), DIR === 'LR', '');
    if (kids.size > 1) { seat = res.spots; res = arrange(kids.get(''), DIR === 'LR', ''); }
    res.spots.forEach((s, id) => {
      /* turning the picture round moves a box with its label, not the label to the other side */
      const n = by.get(id), ox = s.ox || 0, oy = s.oy || 0, x = want === 'RL' ? res.w - s.x + 2 * ox - (s.W || s.w) : s.x, y = want === 'BT' ? res.h - s.y + 2 * oy - (s.H || s.h) : s.y;
      n.x = Math.round(x); n.y = Math.round(y); if (n.type === 'group') { n.w = Math.round(s.w); n.h = Math.round(s.h); }
    });
    /* turned round, a container's title room would be at the bottom: keep it at the top */
    if (want === 'BT') doc.nodes.forEach((g) => { if (g.type !== 'group' || g.shape === 'lane' || g.shape === 'lanev') return; const all = doc.nodes.filter((n) => n.id !== g.id && chainOf.get(n.id).indexOf(g.id) > 0); all.forEach((n) => { n.y += TITLE - SIDE; }); });
    return doc;
  }

  K.layout = layout;
})();
