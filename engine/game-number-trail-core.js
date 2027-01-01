/**
 * Number Trail: the puzzles, the scoring and the saved progress, with no page
 * in it. engine/game-number-trail.js draws the game from this file, and
 * build/tests/games/number-trail.js holds it to its rules.
 *
 * A trail is a square grid with a few numbered cells and a few walls. The
 * player starts on 1 and draws one unbroken line through every cell once,
 * meeting the numbers in order and finishing on the last one.
 *
 *   make(n, diff, seed)  builds a trail. A random path through every cell
 *     (the "backbite" shuffle of a snake) is the answer; numbers are placed
 *     along it; then a solver looks for a second answer. Each one it finds is
 *     ruled out with a wall it would have to cross, or a number it would
 *     reach out of turn, until the path is the only answer left. The work is
 *     counted in steps, never in time, and the numbers come from the kit's
 *     seeded generator, so a seed gives the same trail on every device: that
 *     is what makes the daily trail everybody's, and a shared link the
 *     sender's own puzzle.
 *
 * Progress is a plain object. Points, streaks, stamps and badges are all
 * worked out from its records rather than counted up beside them, so two
 * saves can be merged without counting a solve twice, and an imported file
 * is rebuilt field by field (clean) instead of being trusted.
 */
(function () {
  'use strict';
  if (typeof window === 'undefined') return;
  const C = window.TrailCore = {};
  /* part of every seed: change it and every daily trail, level and shared link changes */
  const VERSION = 'nt1';

  const DIFFS = C.DIFFS = {
    /* gap: cells per number at the start; walls: share of walls among the fixes;
       trim: try to take numbers away again; extra: walls drawn at the start, per cell */
    e: { name: 'Easy', gap: 4, walls: 0.35, trim: 0, extra: 0.04, mult: 1, par: 1.1 },
    m: { name: 'Medium', gap: 6, walls: 0.5, trim: 0, extra: 0.06, mult: 1.5, par: 1.5 },
    h: { name: 'Hard', gap: 8, walls: 0.65, trim: 3, extra: 0.06, mult: 2, par: 2.1 },
    x: { name: 'Expert', gap: 11, walls: 0.8, trim: 6, extra: 0.05, mult: 3, par: 2.8 }
  };
  C.SIZES = [4, 5, 6, 7, 8, 9, 10];

  /* ---------- the grid ---------- */

  function neighbours(n) {
    const out = [];
    for (let c = 0; c < n * n; c++) {
      const r = Math.floor(c / n), k = c % n, a = [];
      if (r > 0) a.push(c - n);
      if (k < n - 1) a.push(c + 1);
      if (r < n - 1) a.push(c + n);
      if (k > 0) a.push(c - 1);
      out.push(a);
    }
    return out;
  }
  const edge = C.edge = function (a, b) { return a < b ? a + '-' + b : b + '-' + a; };
  /** The cells each cell opens onto, walls taken out. */
  function open(n, walls) {
    const shut = new Set(walls);
    return neighbours(n).map(function (list, c) { return list.filter(function (d) { return !shut.has(edge(c, d)); }); });
  }

  /** A random path through every cell: a snake, then end moves that keep it whole. */
  function fullPath(n, rng) {
    const N = n * n, near = neighbours(n);
    let p = [];
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) p.push(r * n + (r % 2 ? n - 1 - k : k));
    const at = new Array(N);
    const index = function (from, to) { for (let i = from; i <= to; i++) at[p[i]] = i; };
    const flip = function (i, j) {
      const a = i, b = j;
      while (i < j) { const t = p[i]; p[i] = p[j]; p[j] = t; i++; j--; }
      index(a, b);
    };
    index(0, N - 1);
    for (let s = 0; s < N * 14; s++) {
      const tail = rng.int(2) === 1, end = tail ? p[N - 1] : p[0];
      const v = near[end][rng.int(near[end].length)], i = at[v];
      if (tail) { if (i < N - 2) flip(i + 1, N - 1); }
      else if (i > 1) flip(0, i - 1);
    }
    return p;
  }

  /* ---------- the solver ---------- */

  /**
   * Answers to a trail, up to `limit`, giving up after `budget` steps.
   * → { found: [paths], steps, gaveUp }
   */
  const solve = C.solve = function (puz, limit, budget) {
    const n = puz.n, N = n * n, num = puz.num, near = open(n, puz.walls), last = puz.last;
    const used = new Uint8Array(N), seen = new Int32Array(N), stack = new Int32Array(N);
    const path = [], found = [];
    let steps = 0, mark = 0, gaveUp = false;
    const start = num.indexOf(1), goal = num.indexOf(last);

    /* can the cells still empty be finished from here? */
    function alive(h, next) {
      const left = N - path.length;
      if (!left) return true;
      let doors = 0;
      for (let c = 0; c < N; c++) {
        if (used[c]) continue;
        const a = near[c];
        let d = 0, touch = false;
        for (let i = 0; i < a.length; i++) { if (!used[a[i]]) d++; else if (a[i] === h) { d++; touch = true; } }
        if (c === goal) { if (d < 1) return false; }
        else {
          if (d < 2) return false;
          if (touch && d === 2 && ++doors > 1) return false; /* two cells that can only be entered from here */
        }
      }
      /* everything empty joined up, and the next number reachable without treading on a later one */
      mark++;
      let top = 0, n1 = 0, hit = false;
      stack[top++] = h; seen[h] = mark;
      while (top) {
        const c = stack[--top], a = near[c];
        for (let i = 0; i < a.length; i++) {
          const d = a[i];
          if (used[d] || seen[d] === mark) continue;
          if (num[d] && num[d] === next) hit = true;
          if (num[d]) continue;
          seen[d] = mark; stack[top++] = d;
        }
      }
      if (!hit) return false;
      mark++; top = 0;
      stack[top++] = h; seen[h] = mark;
      while (top) {
        const a = near[stack[--top]];
        for (let i = 0; i < a.length; i++) { const d = a[i]; if (!used[d] && seen[d] !== mark) { seen[d] = mark; stack[top++] = d; n1++; } }
      }
      return n1 === left;
    }
    function walk(h, next) {
      if (path.length === N) { found.push(path.slice()); return; }
      if (++steps > budget) { gaveUp = true; return; }
      const a = near[h];
      for (let i = 0; i < a.length; i++) {
        const d = a[i];
        if (used[d] || (num[d] && num[d] !== next) || (d === goal && path.length !== N - 1)) continue;
        used[d] = 1; path.push(d);
        const nx = num[d] ? next + 1 : next;
        if (alive(d, nx)) walk(d, nx);
        path.pop(); used[d] = 0;
        if (gaveUp || found.length >= limit) return;
      }
    }
    used[start] = 1; path.push(start);
    if (alive(start, 2)) walk(start, 2);
    return { found: found, steps: steps, gaveUp: gaveUp };
  };

  /* ---------- making a trail ---------- */

  const BUDGET = 6000;
  function number(n, path, stops) {
    const num = new Array(n * n).fill(0);
    stops.slice().sort(function (a, b) { return a - b; }).forEach(function (i, k) { num[path[i]] = k + 1; });
    return num;
  }

  const cache = new Map();
  C.make = function (n, diff, seed) {
    const key = VERSION + '|' + n + diff + '|' + seed;
    if (cache.has(key)) return cache.get(key);
    const D = DIFFS[diff], N = n * n, rng = window.GameKit.seeded(key);
    const path = fullPath(n, rng), near = neighbours(n);
    const at = new Array(N); path.forEach(function (c, i) { at[c] = i; });
    const walls = [], shut = new Set();
    const wall = function (a, b) { const e = edge(a, b); if (!shut.has(e)) { shut.add(e); walls.push(e); } };

    /* numbers spread along the path, a little uneven */
    let stops = [0, N - 1];
    const want = Math.max(3, Math.round(N / D.gap));
    for (let k = 1; k < want - 1; k++) {
      const i = Math.round(k * (N - 1) / (want - 1)) + rng.int(3) - 1;
      if (i > 0 && i < N - 1 && stops.indexOf(i) < 0) stops.push(i);
    }
    for (let k = 0; k < Math.round(N * D.extra); k++) {
      const c = rng.int(N), d = near[c][rng.int(near[c].length)];
      if (Math.abs(at[c] - at[d]) > 1) wall(c, d);
    }
    const puzzle = function () { return { n: n, num: number(n, path, stops), walls: walls, last: stops.length }; };
    /* a number in the middle of the longest stretch without one */
    const split = function () {
      const s = stops.slice().sort(function (a, b) { return a - b; });
      let best = 0, where = -1;
      for (let i = 1; i < s.length; i++) if (s[i] - s[i - 1] > best) { best = s[i] - s[i - 1]; where = (s[i] + s[i - 1]) >> 1; }
      if (best > 1) stops.push(where);
    };
    let steps = 0;
    for (let guard = 0; guard < 400; guard++) {
      const r = solve(puzzle(), 2, BUDGET);
      steps = r.steps;
      const other = r.found.find(function (f) { return f.some(function (c, i) { return c !== path[i]; }); });
      if (!other) {
        if (!r.gaveUp) break;
        /* too open to search: close it up, on the harder settings with walls so the numbers stay few */
        if (D.trim && walls.length < N * 0.45) {
          for (let k = 0; k < 3; k++) { const c = rng.int(N), d = near[c][rng.int(near[c].length)]; if (Math.abs(at[c] - at[d]) > 1) wall(c, d); }
        } else split();
        continue;
      }
      let i = 0;
      while (other[i] === path[i]) i++;
      /* a number the other answer would meet out of turn, if one can be found near where they part */
      let done = false;
      if (rng.next() >= D.walls) {
        const pos = new Array(N); other.forEach(function (c, k) { pos[c] = k; });
        const from = stops.filter(function (s) { return s < i; }).reduce(function (a, b) { return Math.max(a, b); }, 0);
        const to = stops.filter(function (s) { return s >= i; }).reduce(function (a, b) { return Math.min(a, b); }, N - 1);
        const spots = [];
        for (let k = from + 1; k < to; k++) if (pos[path[k]] < pos[path[from]] || pos[path[k]] > pos[path[to]]) spots.push(k);
        if (spots.length) { stops.push(spots[rng.int(spots.length)]); done = true; }
      }
      if (!done) wall(path[i - 1], other[i]);
    }
    /* harder trails give fewer numbers away: drop those the walls already make needless */
    if (D.trim) {
      const tries = rng.shuffle(stops.filter(function (s) { return s > 0 && s < N - 1; }));
      let cut = 0;
      for (let k = 0; k < tries.length && cut < D.trim && stops.length > 3; k++) {
        const keep = stops;
        stops = stops.filter(function (s) { return s !== tries[k]; });
        const r = solve(puzzle(), 2, BUDGET);
        if (r.gaveUp || r.found.length !== 1) stops = keep; else { cut++; steps = r.steps; }
      }
    }
    const out = puzzle();
    out.walls = walls.slice();
    out.answer = path; out.diff = diff; out.seed = String(seed); out.steps = steps;
    if (cache.size > 40) cache.delete(cache.keys().next().value);
    cache.set(key, out);
    return out;
  };

  /* ---------- playing ---------- */

  /** Why a step onto `c` is not allowed, or '' when it is. */
  C.blocked = function (puz, trail, c) {
    const n = puz.n, h = trail[trail.length - 1];
    if (trail.indexOf(c) >= 0) return 'used';
    const dr = Math.abs(Math.floor(h / n) - Math.floor(c / n)), dc = Math.abs(h % n - c % n);
    if (dr + dc !== 1) return 'far';
    if (puz.walls.indexOf(edge(h, c)) >= 0) return 'wall';
    const k = puz.num[c];
    if (k) {
      const next = trail.reduce(function (m, t) { return Math.max(m, puz.num[t]); }, 0) + 1;
      if (k !== next) return 'order';
      if (k === puz.last && trail.length !== n * n - 1) return 'early';
    }
    return '';
  };
  /** A finished, lawful trail (checked from the rules, not against the answer). */
  C.solved = function (puz, trail) {
    if (trail.length !== puz.n * puz.n || puz.num[trail[0]] !== 1) return false;
    for (let i = 1; i < trail.length; i++) if (C.blocked(puz, trail.slice(0, i), trail[i])) return false;
    return true;
  };
  /** The next right step, or how many cells to take back first. */
  C.hint = function (puz, trail) {
    let i = 0;
    while (i < trail.length && trail[i] === puz.answer[i]) i++;
    return i < trail.length ? { back: trail.length - i } : { cell: puz.answer[i] };
  };

  /* ---------- which trail: daily, journey, free ---------- */

  C.FIRST_DAY = '2026-12-01'; /* the oldest daily trail in the calendar */
  C.DAILY = [
    { id: 0, name: 'Stroll', n: 5, d: 'e' },
    { id: 1, name: 'Walk', n: 6, d: 'm' },
    { id: 2, name: 'Climb', n: 8, d: 'h' }
  ];
  C.CHAPTERS = [
    { name: 'Garden Path', plan: ['4e', '4e', '4m', '4m', '5e'] },
    { name: 'Village Lane', plan: ['5e', '5e', '5m', '5m', '5h'] },
    { name: 'River Walk', plan: ['5h', '6e', '6e', '6e', '6m'] },
    { name: 'Forest Track', plan: ['6e', '6m', '6m', '6m', '6h'] },
    { name: 'Coast Path', plan: ['6h', '7e', '7e', '7e', '7m'] },
    { name: 'Old Town', plan: ['7e', '7m', '7m', '6x', '7m'] },
    { name: 'Hill Climb', plan: ['7h', '7h', '8e', '8e', '7x'] },
    { name: 'Canyon', plan: ['8e', '8m', '8m', '7x', '8m'] },
    { name: 'High Ridge', plan: ['8h', '8m', '9e', '8x', '9m'] },
    { name: 'The Summit', plan: ['8x', '9m', '9h', '10e', '10m'] }
  ];
  C.PER_CHAPTER = 15;
  C.LEVELS = C.CHAPTERS.length * C.PER_CHAPTER;
  /** Journey level 1..150: each step of a chapter's plan holds for three levels. */
  C.level = function (k) {
    const i = k - 1, ch = Math.floor(i / C.PER_CHAPTER), at = i % C.PER_CHAPTER;
    const code = C.CHAPTERS[ch].plan[Math.floor(at / 3)];
    return { chapter: ch, at: at + 1, n: parseInt(code, 10), d: code.slice(-1), seed: 'J' + k };
  };
  const two = function (x) { return String(x).padStart(2, '0'); };
  /** The visitor's own calendar day, as YYYY-MM-DD. */
  C.day = function (date) { const d = date || new Date(); return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); };
  const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
  const dayNo = C.dayNo = function (s) { const m = DAY.exec(s); return m ? Math.round(Date.UTC(+m[1], m[2] - 1, +m[3]) / 864e5) : NaN; };
  C.dayFrom = function (no) { return new Date(no * 864e5).toISOString().slice(0, 10); };
  const realDay = function (s) { return DAY.test(s) && C.dayFrom(dayNo(s)) === s; };

  /** 'd:2027-01-01:1' | 'j:12' | 'f:7m:K7MPQ2' → what to build, or null. */
  C.parse = function (id) {
    const p = String(id || '').split(':');
    if (p[0] === 'd' && realDay(p[1]) && C.DAILY[p[2]] && p.length === 3) {
      const t = C.DAILY[p[2]];
      return { id: id, kind: 'd', day: p[1], which: t.id, n: t.n, d: t.d, seed: 'D' + p[1] + '-' + t.id };
    }
    if (p[0] === 'j' && /^[1-9]\d{0,2}$/.test(p[1] || '') && +p[1] <= C.LEVELS && p.length === 2) {
      const L = C.level(+p[1]);
      return { id: id, kind: 'j', level: +p[1], n: L.n, d: L.d, seed: L.seed };
    }
    const f = /^(\d{1,2})([emhx])$/.exec(p[1] || '');
    if (p[0] === 'f' && f && C.SIZES.indexOf(+f[1]) >= 0 && /^[A-Z0-9]{1,16}$/.test(p[2] || '') && p.length === 3) {
      return { id: id, kind: 'f', n: +f[1], d: f[2], seed: 'F' + p[2], code: p[2] };
    }
    return null;
  };
  C.build = function (what) { return C.make(what.n, what.d, what.seed); };
  /** '#play=<id>&beat=<seconds>' → { id, beat } or null; anything malformed is ignored. */
  C.readLink = function (hash) {
    const q = {};
    String(hash || '').replace(/^#/, '').split('&').forEach(function (kv) { const i = kv.indexOf('='); if (i > 0) { try { q[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); } catch (e) { /* not ours */ } } });
    if (!C.parse(q.play)) return null;
    const b = Math.floor(Number(q.beat));
    return { id: q.play, beat: b >= 1 && b <= 86400 ? b : 0 };
  };
  C.link = function (id, secs) { return '#play=' + id + (secs ? '&beat=' + secs : ''); };

  /* ---------- stars and points ---------- */

  /** A fair time for the size, in seconds: only ever a bonus, never a star. */
  C.par = function (n, d) { return Math.round(n * n * DIFFS[d].par); };
  /** Cells you may take back and still earn the clean-trail star. */
  C.allowance = function (n) { return n; };
  /** r: { n, d, hints, back, secs, calm } → { stars, clean, points, parts } */
  C.score = function (r, daily) {
    const clean = r.back <= C.allowance(r.n), noHint = !r.hints;
    const base = Math.round(r.n * r.n * DIFFS[r.d].mult);
    const parts = [['Trail finished', base]];
    if (noHint) parts.push(['No hints', Math.round(base * 0.2)]);
    if (clean) parts.push(['Clean trail', Math.round(base * 0.2)]);
    const par = C.par(r.n, r.d);
    if (!r.calm && r.secs > 0 && r.secs < par) parts.push(['Quick feet', Math.max(1, Math.round(base * 0.25 * (1 - r.secs / par)))]);
    let points = parts.reduce(function (s, p) { return s + p[1]; }, 0);
    if (daily) { const b = Math.round(points * 0.5); parts.push(['Daily trail', b]); points += b; }
    return { stars: 1 + (noHint ? 1 : 0) + (clean ? 1 : 0), clean: clean, points: points, parts: parts };
  };

  /* ---------- player levels ---------- */

  const TITLES = ['Stroller', 'Walker', 'Rambler', 'Explorer', 'Scout', 'Pathfinder', 'Navigator', 'Ranger', 'Trailblazer', 'Mountaineer', 'Legend'];
  C.needFor = function (level) { return 60 * level * (level - 1); };
  C.rank = function (points) {
    let L = 1;
    while (points >= C.needFor(L + 1)) L++;
    const t = L < 3 ? 0 : Math.min(TITLES.length - 1, Math.floor(L / 3));
    return { level: L, title: TITLES[t], from: C.needFor(L), to: C.needFor(L + 1) };
  };

  /* ---------- the saved progress ---------- */

  C.blank = function () {
    return {
      v: 1,
      j: {},        /* level → [stars, best seconds, points] */
      d: {},        /* day → { s: [stars ×3], t: [seconds ×3], p: [points ×3], on: solved on the day itself } */
      days: [],     /* every day a trail was finished, any mode */
      size: {},     /* size → [trails finished, best seconds, all seconds] */
      free: 0,      /* points from free play and Beat the clock */
      c: { solves: 0, nohint: 0, clean: 0, calm: 0, expert: 0, rush: 0, rushes: 0, shared: 0, beaten: 0, breath: 0, rest: 0, back: 0, printed: 0 },
      b: {}         /* badge → day earned */
    };
  };
  const int = function (x, max) { const v = Math.floor(Number(x)); return v > 0 ? Math.min(v, max) : 0; };
  /** Any object → a well-formed progress record. Unknown fields go; nothing is trusted. */
  C.clean = function (raw) {
    const p = C.blank(), r = raw && typeof raw === 'object' ? raw : {};
    const own = function (o) { return o && typeof o === 'object' && !Array.isArray(o) ? Object.keys(o).slice(0, 20000) : []; };
    const arr = function (a) { return Array.isArray(a) ? a : []; };
    own(r.j).forEach(function (k) {
      const a = arr(r.j[k]), L = C.parse('j:' + k);
      if (!L || !int(a[0], 3)) return;
      p.j[k] = [int(a[0], 3), int(a[1], 86400), Math.min(int(a[2], 1e6), C.maxPoints(L.n, L.d, false))];
    });
    own(r.d).forEach(function (k) {
      if (!realDay(k) || k < C.FIRST_DAY) return;
      const o = r.d[k] || {}, s = arr(o.s), t = arr(o.t), q = arr(o.p);
      const e = { s: [0, 0, 0], t: [0, 0, 0], p: [0, 0, 0], on: o.on ? 1 : 0 };
      C.DAILY.forEach(function (D, i) {
        e.s[i] = int(s[i], 3);
        if (e.s[i]) { e.t[i] = int(t[i], 86400); e.p[i] = Math.min(int(q[i], 1e6), C.maxPoints(D.n, D.d, true)); }
      });
      if (e.s[0] + e.s[1] + e.s[2]) p.d[k] = e;
    });
    p.days = Array.from(new Set(arr(r.days).slice(0, 20000).filter(function (d) { return typeof d === 'string' && realDay(d); }))).sort();
    own(r.size).forEach(function (k) {
      const a = arr(r.size[k]);
      if (C.SIZES.indexOf(+k) >= 0 && int(a[0], 1e6)) p.size[+k] = [int(a[0], 1e6), int(a[1], 86400), int(a[2], 1e10)];
    });
    p.free = int(r.free, 1e8);
    Object.keys(p.c).forEach(function (k) { p.c[k] = int(r.c && r.c[k], 1e6); });
    C.BADGES.forEach(function (b) { const d = r.b && r.b[b.id]; if (typeof d === 'string' && realDay(d)) p.b[b.id] = d; });
    return p;
  };
  C.maxPoints = function (n, d, daily) { return C.score({ n: n, d: d, hints: 0, back: 0, secs: 0.001, calm: false }, daily).points; };

  const best = function (a, b) { return a && b ? Math.min(a, b) : a || b; };
  /** Two saves → one, each record at its best. Merging the same save twice changes nothing. */
  C.merge = function (x, y) {
    const a = C.clean(x), b = C.clean(y), m = C.clean(a);
    Object.keys(b.j).forEach(function (k) {
      const p = a.j[k], q = b.j[k];
      m.j[k] = p ? [Math.max(p[0], q[0]), best(p[1], q[1]), Math.max(p[2], q[2])] : q;
    });
    Object.keys(b.d).forEach(function (k) {
      const p = a.d[k], q = b.d[k];
      m.d[k] = p ? {
        s: p.s.map(function (v, i) { return Math.max(v, q.s[i]); }), t: p.t.map(function (v, i) { return best(v, q.t[i]); }),
        p: p.p.map(function (v, i) { return Math.max(v, q.p[i]); }), on: p.on || q.on
      } : q;
    });
    m.days = Array.from(new Set(a.days.concat(b.days))).sort();
    Object.keys(b.size).forEach(function (k) {
      const p = a.size[k], q = b.size[k];
      if (!p) { m.size[k] = q; return; }
      const more = q[0] > p[0] ? q : p;
      m.size[k] = [more[0], best(p[1], q[1]), more[2]];
    });
    m.free = Math.max(a.free, b.free);
    Object.keys(m.c).forEach(function (k) { m.c[k] = Math.max(a.c[k], b.c[k]); });
    Object.keys(b.b).forEach(function (k) { m.b[k] = a.b[k] && a.b[k] < b.b[k] ? a.b[k] : b.b[k]; });
    return m;
  };

  C.points = function (p) {
    let s = p.free;
    Object.keys(p.j).forEach(function (k) { s += p.j[k][2]; });
    Object.keys(p.d).forEach(function (k) { s += p.d[k].p[0] + p.d[k].p[1] + p.d[k].p[2]; });
    return s;
  };
  C.stars = function (p) { return Object.keys(p.j).reduce(function (s, k) { return s + p.j[k][0]; }, 0); };
  C.topLevel = function (p) { return Object.keys(p.j).reduce(function (m, k) { return Math.max(m, +k); }, 0); };
  /** Levels open up to three past the furthest one finished, so one hard trail never ends the journey. */
  C.unlocked = function (p) { return Math.min(C.LEVELS, C.topLevel(p) + 3); };

  /**
   * The daily streak, worked out from the days a daily trail was finished on
   * its own day. Every fifth day of a streak earns a rest day (two at most);
   * a missed day uses one up by itself and the streak carries on.
   * → { now, best, rest, today, used: [days covered] }
   */
  C.REST_EVERY = 5; C.REST_MAX = 2;
  C.streak = function (p, today) {
    const end = dayNo(today), on = Object.keys(p.d).filter(function (k) { return p.d[k].on && dayNo(k) <= end; }).map(dayNo).sort(function (a, b) { return a - b; });
    let now = 0, top = 0, rest = 0, prev = null, used = [];
    const bridge = function (to) { /* the missed days between prev and `to` */
      for (let d = prev + 1; d < to; d++) {
        if (rest > 0) { rest--; used.push(C.dayFrom(d)); } else { now = 0; rest = 0; used = []; return; }
      }
    };
    on.forEach(function (d) {
      if (prev !== null) bridge(d);
      now++; prev = d; top = Math.max(top, now);
      if (now % C.REST_EVERY === 0) rest = Math.min(C.REST_MAX, rest + 1);
    });
    if (prev !== null && prev < end) bridge(end);
    return { now: now, best: top, rest: rest, today: prev === end, used: used };
  };

  /* the trail card: a stamp for each day played, ten to a card, never lost */
  C.PER_CARD = 10;
  C.card = function (p) { const n = p.days.length; return { days: n, full: Math.floor(n / C.PER_CARD), stamps: n % C.PER_CARD }; };

  /* ---------- badges ---------- */

  const fullDays = function (p) { return Object.keys(p.d).filter(function (k) { return p.d[k].s.every(Boolean); }).length; };
  const sized = function (k) { return function (p) { return p.size[k] ? p.size[k][0] : 0; }; };
  const count = function (k) { return function (p) { return p.c[k]; }; };
  const streakBest = function (p, today) { return C.streak(p, today).best; };
  const daysPlayed = function (p) { return p.days.length; };
  const levelsDone = function (p) { return Object.keys(p.j).length; };
  C.BADGES = [
    ['first', '👣', 'First Steps', 'Finish your first trail', 1, count('solves')],
    ['ten', '🥾', 'Warmed Up', 'Finish 10 trails', 10, count('solves')],
    ['fifty', '🎒', 'Seasoned Walker', 'Finish 50 trails', 50, count('solves')],
    ['two50', '🏅', 'Long Distance', 'Finish 250 trails', 250, count('solves')],
    ['thousand', '🏆', 'Thousand Trails', 'Finish 1,000 trails', 1000, count('solves')],
    ['own10', '🧠', 'Own Way', 'Finish 10 trails without a hint', 10, count('nohint')],
    ['own100', '🧭', 'Inner Compass', 'Finish 100 trails without a hint', 100, count('nohint')],
    ['clean10', '✨', 'Clean Lines', 'Finish 10 clean trails', 10, count('clean')],
    ['clean100', '💎', 'Flawless', 'Finish 100 clean trails', 100, count('clean')],
    ['size8', '🗺️', 'Big Map', 'Finish an 8×8 trail', 1, sized(8)],
    ['size10', '🌍', 'Whole World', 'Finish a 10×10 trail', 1, sized(10)],
    ['expert', '🦉', 'Wise Owl', 'Finish an Expert trail', 1, count('expert')],
    ['expert25', '🐉', 'Dragon Tamer', 'Finish 25 Expert trails', 25, count('expert')],
    ['daily', '☀️', 'Good Morning', 'Finish a daily trail on its day', 1, function (p) { return Object.keys(p.d).filter(function (k) { return p.d[k].on; }).length; }],
    ['full', '🌟', 'Full House', 'Finish all three trails of one day', 1, fullDays],
    ['full10', '🌠', 'Ten Full Days', 'Finish all three trails on 10 days', 10, fullDays],
    ['streak3', '🔥', 'Three in a Row', 'Reach a 3-day streak', 3, streakBest],
    ['streak7', '🔥', 'A Whole Week', 'Reach a 7-day streak', 7, streakBest],
    ['streak30', '🌋', 'A Whole Month', 'Reach a 30-day streak', 30, streakBest],
    ['streak100', '☄️', 'Hundred Days', 'Reach a 100-day streak', 100, streakBest],
    ['days10', '📮', 'First Full Card', 'Play on 10 different days', 10, daysPlayed],
    ['days50', '🎟️', 'Regular', 'Play on 50 different days', 50, daysPlayed],
    ['days200', '🎖️', 'Old Friend', 'Play on 200 different days', 200, daysPlayed],
    ['lev15', '🌱', 'Out of the Garden', 'Finish 15 journey levels', 15, levelsDone],
    ['lev75', '⛰️', 'Halfway Up', 'Finish 75 journey levels', 75, levelsDone],
    ['lev150', '🏔️', 'The Summit', 'Finish all 150 journey levels', 150, levelsDone],
    ['stars100', '⭐', 'Star Collector', 'Collect 100 journey stars', 100, C.stars],
    ['stars450', '👑', 'Every Star', 'Collect all 450 journey stars', 450, C.stars],
    ['rush5', '⏱️', 'Quick Feet', 'Finish 5 trails in one Beat the clock run', 5, count('rush')],
    ['rush12', '⚡', 'Lightning', 'Finish 12 trails in one Beat the clock run', 12, count('rush')],
    ['calm10', '🍃', 'Slow and Steady', 'Finish 10 trails in calm mode', 10, count('calm')],
    ['breath', '🌬️', 'Deep Breath', 'Take a breathing pause', 1, count('breath')],
    ['rest', '🛋️', 'Well Rested', 'Stop for the day when the break reminder asks', 1, count('rest')],
    ['back', '🤗', 'Welcome Back', 'Play again after a week or more away', 1, count('back')],
    ['shared', '💌', 'Pass It On', 'Send a trail to a friend', 1, count('shared')],
    ['beaten', '🤝', 'Good Game', 'Beat a time a friend sent you', 1, count('beaten')]
  ].map(function (b) { return { id: b[0], icon: b[1], name: b[2], how: b[3], need: b[4], have: b[5] }; });
  /** Gives any badge now earned its date; returns the new ones. */
  C.award = function (p, today) {
    return C.BADGES.filter(function (b) {
      if (p.b[b.id] || b.have(p, today) < b.need) return false;
      p.b[b.id] = today;
      return true;
    });
  };

  /* ---------- perks: looks for the trail and its walker ---------- */

  const lvl = function (k) { return { text: 'Reach level ' + k, test: function (p) { return C.rank(C.points(p)).level >= k; } }; };
  const cards = function (k) { return { text: k === 1 ? 'Fill a trail card' : 'Fill ' + k + ' trail cards', test: function (p) { return C.card(p).full >= k; } }; };
  const stars = function (k) { return { text: 'Collect ' + k + ' journey stars', test: function (p) { return C.stars(p) >= k; } }; };
  const badges = function (k) { return { text: 'Earn ' + k + ' badges', test: function (p) { return Object.keys(p.b).length >= k; } }; };
  const open0 = { text: 'Yours from the start', test: function () { return true; } };
  /* two colours make a blend along the line; every one keeps the number labels readable */
  C.COLOURS = [
    ['gold', 'Gold', ['#f0b429', '#f0b429'], open0], ['sky', 'Sky', ['#38a5f5', '#38a5f5'], open0],
    ['coral', 'Coral', ['#ff7a66', '#ff7a66'], lvl(3)], ['leaf', 'Leaf', ['#3fb56b', '#3fb56b'], lvl(5)],
    ['violet', 'Violet', ['#9a7bff', '#9a7bff'], lvl(8)], ['sunset', 'Sunset', ['#ff5f7e', '#ffb02e'], cards(1)],
    ['ocean', 'Ocean', ['#2a7de1', '#2fd0c8'], stars(60)], ['meadow', 'Meadow', ['#2fae66', '#e5cf3a'], cards(3)],
    ['aurora', 'Aurora', ['#22c49a', '#a26bff'], badges(15)], ['berry', 'Berry', ['#e0459b', '#7c5cff'], lvl(15)]
  ].map(function (c) { return { id: c[0], name: c[1], c: c[2], rule: c[3] }; });
  C.WALKERS = [
    ['dot', '', 'Dot', open0], ['paw', '🐾', 'Paws', open0], ['snail', '🐌', 'Snail', lvl(2)], ['duck', '🦆', 'Duck', lvl(4)],
    ['butterfly', '🦋', 'Butterfly', lvl(6)], ['cat', '🐈', 'Cat', cards(2)], ['elephant', '🐘', 'Elephant', stars(100)],
    ['rocket', '🚀', 'Rocket', badges(10)], ['dragon', '🐉', 'Dragon', badges(20)], ['unicorn', '🦄', 'Unicorn', cards(5)]
  ].map(function (w) { return { id: w[0], icon: w[1], name: w[2], rule: w[3] }; });
  C.perks = function (p) {
    return C.COLOURS.concat(C.WALKERS).filter(function (x) { return x.rule.test(p); }).map(function (x) { return x.id; });
  };

  /* ---------- recording a finished trail ---------- */

  /**
   * what: C.parse's result; r: { hints, back, secs, calm, beat }. Changes p and
   * returns { stars, points (newly added), parts, badges, perks, levelUp, best }.
   * A trail done again pays only what it adds to its own record.
   */
  C.record = function (p, what, r, today) {
    const before = C.points(p), lev = C.rank(before).level, had = C.perks(p);
    const s = C.score({ n: what.n, d: what.d, hints: r.hints, back: r.back, secs: r.secs, calm: r.calm }, what.kind === 'd');
    const secs = Math.max(1, Math.round(r.secs));
    if (what.kind === 'j') {
      const o = p.j[what.level] || [0, 0, 0];
      p.j[what.level] = [Math.max(o[0], s.stars), best(o[1], secs), Math.max(o[2], s.points)];
    } else if (what.kind === 'd') {
      const o = p.d[what.day] || (p.d[what.day] = { s: [0, 0, 0], t: [0, 0, 0], p: [0, 0, 0], on: 0 }), i = what.which;
      o.s[i] = Math.max(o.s[i], s.stars); o.t[i] = best(o.t[i], secs); o.p[i] = Math.max(o.p[i], s.points);
      if (what.day === today) o.on = 1;
    } else p.free += s.points;
    const z = p.size[what.n] || [0, 0, 0], record = !!z[1] && secs < z[1];
    p.size[what.n] = [z[0] + 1, best(z[1], secs), z[2] + secs];
    p.c.solves++;
    if (!r.hints) p.c.nohint++;
    if (s.clean) p.c.clean++;
    if (r.calm) p.c.calm++;
    if (what.d === 'x') p.c.expert++;
    if (r.beat && secs < r.beat) p.c.beaten++;
    const fresh = C.played(p, today), won = C.award(p, today);
    const after = C.points(p);
    return {
      stars: s.stars, clean: s.clean, parts: s.parts, points: after - before, badges: won, best: record, firstToday: fresh,
      levelUp: C.rank(after).level > lev ? C.rank(after) : null,
      perks: C.perks(p).filter(function (x) { return had.indexOf(x) < 0; })
    };
  };
  /** Stamps today's place on the trail card; true the first time today. */
  C.played = function (p, today) {
    if (p.days.indexOf(today) >= 0) return false;
    const last = p.days[p.days.length - 1];
    if (last && dayNo(today) - dayNo(last) >= 8) p.c.back++;
    p.days.push(today); p.days.sort();
    return true;
  };

  /* ---------- Beat the clock ---------- */

  C.RUSH = { start: 60, skip: 10 };
  /** The k-th trail (from 0) of a run and the seconds it puts back on the clock. */
  C.rushStep = function (k) {
    const steps = [[4, 'e', 8], [4, 'm', 8], [5, 'e', 14], [5, 'm', 14], [6, 'e', 20], [6, 'm', 22], [7, 'e', 26], [7, 'm', 30]];
    const s = steps[Math.min(steps.length - 1, Math.floor(k / 2))];
    return { n: s[0], d: s[1], bank: s[2] };
  };
  C.rushPoints = function (solved) { let s = 0; for (let k = 0; k < solved; k++) { const t = C.rushStep(k); s += Math.round(t.n * t.n * DIFFS[t.d].mult); } return s; };

  /** Books a finished run; returns what the win panel shows. */
  C.rushEnd = function (p, solved, today) {
    const before = C.points(p), had = C.perks(p), lev = C.rank(before).level, top = p.c.rush;
    p.c.rushes++; p.c.rush = Math.max(p.c.rush, solved);
    p.free += C.rushPoints(solved); p.c.solves += solved;
    if (solved) C.played(p, today);
    const won = C.award(p, today), after = C.points(p);
    return { solved: solved, record: solved > top, points: after - before, badges: won, levelUp: C.rank(after).level > lev ? C.rank(after) : null, perks: C.perks(p).filter(function (x) { return had.indexOf(x) < 0; }) };
  };
  /** Counts something that is not a finished trail (a share, a breathing pause). */
  C.note = function (p, key, today) { p.c[key]++; return C.award(p, today); };

  /* ---------- the save file ---------- */

  C.FILE = '1234tools-number-trail';
  C.pack = function (p, when) { return JSON.stringify({ app: C.FILE, v: 1, saved: when, progress: C.clean(p) }); };
  /** The text of a save file → progress, or an Error in plain words. */
  C.unpack = function (text) {
    let o;
    if (String(text || '').length > 4e6) throw new Error('That file is too large to be a Number Trail save.');
    try { o = JSON.parse(String(text || '').trim()); } catch (e) { throw new Error('That is not a Number Trail save. Choose the .json file this page made, or paste all of its text.'); }
    if (!o || o.app !== C.FILE || !o.progress) throw new Error('That file was not made by Number Trail.');
    if (o.v !== 1) throw new Error('That save was made by a newer version of the game. Refresh this page and try again.');
    return { progress: C.clean(o.progress), saved: typeof o.saved === 'string' ? o.saved.slice(0, 30) : '' };
  };
})();
