/**
 * Number Trail: draw one line through every cell of the grid, meeting the
 * numbers in order. The puzzles, points, streak, badges and the save file
 * are in engine/game-number-trail-core.js (pure, tested in Node and in the
 * browser); this file is the page.
 *
 * Ways to play: three daily trails (the same for everyone, from the date), a
 * 150-level journey, free play from a code, and Beat the clock. Progress is
 * kept on this device under one key and goes nowhere else: it can be saved
 * to a file, loaded on another device, and merged with what is there. A
 * shared link carries the trail's name and, if the sender ticks it, their
 * time, after the # of the address, which browsers do not send to servers.
 *
 * Kindness is part of the rules: stars never depend on speed, a missed day
 * uses a rest day before it ends a streak, the trail card never resets, calm
 * mode hides the clock, and the break reminder only speaks between trails.
 */
(function () {
  'use strict';
  window.GAME_TOOLS = window.GAME_TOOLS || {};
  window.GAME_TOOLS['number-trail'] = {
    order: 0,
    wide: true,
    title: 'Number Trail',
    short: 'Number Trail',
    pageTitle: 'Number Trail: Daily Number Path Puzzle — Free | 1234Tools',
    description: 'A number path puzzle: draw one line through every square, in number order. Three new trails a day, 150 levels, free play up to 10×10, badges and streaks. Free, no sign-up.',
    keywords: ['number path puzzle', 'number trail', 'daily number puzzle', 'connect the numbers in order', 'one line puzzle', 'fill every square puzzle', 'path puzzle game', 'brain game', 'daily brain teaser', 'logic puzzle online', 'unlimited path puzzles'],
    glyph: 'i-number-trail',
    glyphSvg: '<symbol id="i-number-trail" viewBox="0 0 24 24">\n  <path d="M3.5 3.5h17v17h-17z"/>\n  <path d="M7 7h5v5H7v5h10V7"/>\n  <circle cx="7" cy="7" r="1.5" class="fill"/>\n  <circle cx="17" cy="7" r="1.5" class="fill"/>\n</symbol>',
    scripts: ['/engine/game-kit.js', '/engine/game-number-trail-core.js', '/engine/game-number-trail.js'],
    privacy: 'Trails are made by your own browser and nothing is uploaded. Your points, levels, badges and settings are saved on this device only. A link you share carries the trail, and your time if you leave that box ticked, and nothing else about you.',
    how: [
      'Start on the 1. Drag a finger or the mouse from cell to cell, or use the arrow keys.',
      'Pass through every cell exactly once and meet the numbers in order: 1, 2, 3 and so on. The last number is always the last cell.',
      'Thick lines are walls. The trail cannot cross them.',
      'Drag back along the trail, tap an earlier part of it, or press Undo to take cells back.',
      'Stuck? Press Hint. It takes back any part that cannot work and adds one right step.',
      'Finish to earn up to three stars: one for finishing, one for using no hints, one for a clean trail with little taken back. Speed never costs a star.',
      'Come back tomorrow for three new daily trails, or carry on with the journey.'
    ],
    manual: {
      setup: [
        'Choose Daily for today’s three trails, Journey for 150 levels that grow from 4×4 to 10×10, Free play for any size and difficulty, or Beat the clock for a timed run.',
        'Press Full screen above the board to fill the whole screen; press it again, or Esc, to come back.',
        'Open My trail to choose a colour and a walker, switch on calm mode, or turn the sound off.',
        'To carry on from another device, open My trail there, press Save to a file, and load that file here.'
      ],
      play: [
        'Drag from the 1 through the cells. A tap on a cell in a straight line from the end of the trail draws up to it.',
        'With a keyboard: arrow keys move, Backspace takes one cell back, H gives a hint, R starts the trail again, N opens the next one, and L reads out what is around you.',
        'When a trail is finished, press Next, or Share to send a friend the same trail with your time to beat.'
      ],
      tv: [
        'Press Show on TV (new window) and drag the new window to the TV or projector.',
        'On the TV window press Full screen. The trail grows there as you draw it here, so a class or a family can solve it together.',
        'Keep this page as the remote.'
      ],
      troubleshooting: [
        { q: 'The last number will not let me in.', a: 'It is always the final cell. Fill every other cell first, then step onto it.' },
        { q: 'My progress has gone.', a: 'It is kept in this browser on this device. Clearing the site’s data, a private window or another browser starts empty. Load your save file to bring it back, and save a new one now and then.' },
        { q: 'The page scrolls when I drag.', a: 'Start the drag on the board itself. Outside the board a drag scrolls the page as usual.' }
      ]
    },
    uses: [
      ['With the morning tea', 'the Stroll, a 5×5 trail, before the day starts'],
      ['In class', 'one trail on the board solved together, or a printed sheet for early finishers'],
      ['Family group chat', 'send the Climb with your time and see who beats it']
    ],
    tips: [
      'Look at the corners first. A corner cell has only two ways in and out, so the trail must use both.',
      'The same is true beside a wall: a cell with two open sides is already decided.',
      'Do not cut the board in two. If the trail leaves cells on both sides, one side will never be reached.',
      'Work back from the last number as well as forward from the 1.',
      'Each trail has exactly one answer, so you never need to guess.',
      'A missed day does not end a streak if you have a rest day. You earn one for every five days in a row and can hold two.',
      'Save your progress to a file before you change phone or clear the browser.'
    ],
    faq: [
      { q: 'Is there really only one answer?', a: 'Yes. When a trail is made, a solver searches for a second answer and walls or numbers are added until there is none. The game still checks your trail by the rules.' },
      { q: 'How many trails are there?', a: 'Three new ones every day, 150 journey levels, and as many as you like in Free play, in seven sizes from 4×4 to 10×10 and four difficulties.' },
      { q: 'Where are my scores and levels kept?', a: 'On this device, in this browser. There is no account. Under My trail you can save everything to a file and load it on another device, where it is merged with what is there or replaces it.' },
      { q: 'What happens if I miss a day?', a: 'If you have a rest day it is used by itself and the streak carries on. You earn one for every five days in a row and can hold two. Without one the streak starts again, but your points, badges and trail card stay.' },
      { q: 'What do points do?', a: 'They raise your player level, which opens new trail colours and walkers. Points, badges and looks have no money value, and nothing in the game is for sale.' },
      { q: 'Will it make me smarter?', a: 'We do not claim that. Puzzles exercise planning and patience, and people get better at the puzzles they practise, but studies have not shown that brain games make you better at everything else. Play because you enjoy it.' },
      { q: 'Is this the same as LinkedIn’s Zip?', a: 'No. Number Trail is an independent game and has no link with LinkedIn. It belongs to the same family of puzzles, where one path fills a grid and meets numbers in order.' },
      { q: 'Can I print trails?', a: 'Yes. Free play has a Print option for 1, 2, 4 or 6 trails to a page, with the answers on a separate sheet.' },
      { q: 'Does it work offline?', a: 'Yes. After the first visit the page opens and makes new trails without a connection, and it can be installed as its own app from the Install button or the browser’s menu.' }
    ],
    related: ['/games/icebreaker-cards/', '/utilities/dice-roller/', '/utilities/random-number-generator/'],
    landings: [
      {
        slug: 'daily-number-puzzle',
        title: 'Daily Number Puzzle',
        description: 'Three new number path puzzles every day, easy to hard, the same for everyone. Keep a streak with rest days, earn badges and send a friend your time. Free, no sign-up.',
        lede: 'Three new trails every day: a 5×5 Stroll, a 6×6 Walk and an 8×8 Climb. Everyone gets the same ones, so you can compare with a friend.',
        preset: { mode: 'daily' },
        about: [
          'Finish any one of the three and the day counts towards your streak. Finish all three for a full day. Missed one? The calendar keeps past days, and a rest day can hold your streak for you.',
          'Press Add a daily reminder to put the puzzle in your own calendar app at the time you choose. We do not send notifications and do not ask for an email address.'
        ],
        faq: [
          { q: 'When do the new puzzles appear?', a: 'At midnight by your own device’s clock. The trails are made from the date, so everyone playing the same date has the same three.' },
          { q: 'Can I play older days?', a: 'Yes. The calendar goes back to 1 December 2026. Older days give points and stars but do not change your streak.' }
        ]
      },
      {
        slug: 'number-path-puzzles-for-kids',
        title: 'Number Path Puzzles for Kids',
        description: 'Gentle 4×4 number path puzzles for children: start at 1, visit every square, finish on the last number. No clock, no adverts in the game, nothing to sign up for. Free.',
        lede: 'Small 4×4 trails with the clock switched off. Start at 1, visit every square, finish on the last number.',
        preset: { mode: 'free', n: 4, d: 'e', calm: true },
        about: [
          'This page opens on the smallest board in calm mode, so there is no timer and no hurry. Hints are always there, and finishing is enough for a star.',
          'When 4×4 is easy, choose 5×5, or follow the Journey, which grows a little at a time. For a class, use Print to make a sheet with the answers on a separate page.'
        ],
        faq: [
          { q: 'What age is it for?', a: 'A child who can count to ten can play the 4×4 boards. The bigger boards suit older children and adults.' },
          { q: 'Is it safe for children to use alone?', a: 'The game has no chat, no account and no purchases, and it uploads nothing. The Share buttons open other websites, so stay nearby for those.' }
        ]
      },
      {
        slug: 'printable-number-path-puzzles',
        title: 'Printable Number Path Puzzles',
        description: 'Print number path puzzles with answers: 1, 2, 4 or 6 to a page, from 4×4 to 10×10, easy to expert. For classrooms, care homes, travel and waiting rooms. Free, no sign-up.',
        lede: 'Choose a size, a difficulty and how many to a page, then print. The answers come on their own sheet.',
        preset: { mode: 'free', n: 6, d: 'm', print: true },
        about: [
          'Each trail has one answer and its own code, printed under it. Type the code into Free play to open the same trail on a screen.',
          'For a class, four easy 5×5 trails to a page work well. For strong solvers, print one 10×10 to a page.'
        ],
        faq: [
          { q: 'Can I save them as a PDF?', a: 'Yes. Press Print and choose Save as PDF in the print window.' },
          { q: 'Will I get different puzzles each time?', a: 'Yes. Every print makes new trails. To print one again, keep its code.' }
        ]
      },
      {
        slug: 'hard-number-path-puzzles',
        title: 'Hard Number Path Puzzles',
        description: 'Expert 8×8 number path puzzles with few numbers and one answer each, and boards up to 10×10. Play as many as you like in your browser. Free, no sign-up.',
        lede: 'Expert trails give you only a few numbers and leave the walls to do the talking. One answer each, as many as you like.',
        preset: { mode: 'free', n: 8, d: 'x' },
        about: [
          'This page opens on an 8×8 Expert trail. Go up to 10×10 when you want a longer sit.',
          'Every trail is checked by a solver to have one answer, so it can be worked out by logic alone.'
        ],
        faq: [
          { q: 'What makes a trail hard?', a: 'Fewer numbers. Each number tells you where you are on the path, so an Expert trail has long stretches where only the walls and the edges help.' },
          { q: 'Do hints spoil the score?', a: 'A hint costs one star and a small bonus on that trail, nothing more. You can use as many as you need.' }
        ]
      }
    ]
  };

  if (typeof document === 'undefined') return;
  const K = window.GameKit, C = window.TrailCore;
  const SLUG = 'number-trail';
  const PAGE = 'https://www.1234tools.com/games/number-trail/';
  const NS = 'http://www.w3.org/2000/svg';
  const MODES = [['daily', 'Daily'], ['journey', 'Journey'], ['free', 'Free play'], ['rush', 'Beat the clock'], ['me', 'My trail']];
  const CHEERS = ['Lovely line.', 'You found the way.', 'Every square, every number.', 'Neatly done.', 'That was patient work.', 'One line, no gaps.', 'Well walked.', 'Good eye.'];
  const WHY = {
    wall: 'There is a wall there.', order: 'Meet the numbers in order.', early: 'The last number is the final cell. Fill the others first.',
    used: 'The trail has already been there.', far: 'The trail moves one cell at a time.'
  };
  const el = K ? K.el : null;
  const svgEl = function (tag, at) { const n = document.createElementNS(NS, tag); Object.keys(at || {}).forEach((k) => n.setAttribute(k, at[k])); return n; };
  const clock = (s) => { const t = Math.max(0, Math.floor(s)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  const starText = (n) => '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n);
  const plural = (n, one, many) => n.toLocaleString('en-GB') + ' ' + (n === 1 ? one : many || one + 's');
  const niceDay = (d, long) => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', long ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short', year: 'numeric' });
  const look = (list, id) => list.find((x) => x.id === id) || list[0];

  /* ---------- drawing a board (the page, the TV and the printer) ---------- */

  const U = 20; /* one cell, in drawing units */
  let gradients = 0;
  const mid = (n, c) => [(c % n) * U + U / 2, Math.floor(c / n) * U + U / 2];
  /** v: { n, num, walls, trail, colour: [a, b], icon, plain } into an <svg>. */
  function drawBoard(svg, v) {
    const n = v.n, size = n * U;
    svg.setAttribute('viewBox', '-1.5 -1.5 ' + (size + 3) + ' ' + (size + 3));
    svg.textContent = '';
    const trail = v.trail || [], on = new Set(trail);
    svg.appendChild(svgEl('rect', { x: 0, y: 0, width: size, height: size, class: 'nt-bg' }));
    if (!v.plain) trail.forEach((c) => svg.appendChild(svgEl('rect', { x: (c % n) * U, y: Math.floor(c / n) * U, width: U, height: U, class: 'nt-on' })));
    let d = '';
    for (let i = 1; i < n; i++) d += 'M0 ' + i * U + 'H' + size + 'M' + i * U + ' 0V' + size;
    svg.appendChild(svgEl('path', { d: d, class: 'nt-grid' }));
    if (trail.length > 1) {
      const id = 'nt-g' + (++gradients), g = svgEl('linearGradient', { id: id, gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: size, y2: size });
      v.colour.forEach((c, i) => g.appendChild(svgEl('stop', { offset: i, 'stop-color': c })));
      svg.appendChild(g);
      svg.appendChild(svgEl('polyline', { points: trail.map((c) => mid(n, c).join()).join(' '), class: 'nt-line', stroke: 'url(#' + id + ')' }));
    }
    svg.appendChild(svgEl('path', { d: v.walls.map((w) => {
      const p = w.split('-').map(Number), a = p[0], r = Math.floor(a / n), k = a % n;
      return p[1] === a + 1 ? 'M' + (k + 1) * U + ' ' + r * U + 'v' + U : 'M' + k * U + ' ' + (r + 1) * U + 'h' + U;
    }).join(''), class: 'nt-wall' }));
    svg.appendChild(svgEl('rect', { x: 0, y: 0, width: size, height: size, class: 'nt-edge' }));
    v.num.forEach((k, c) => {
      if (!k) return;
      const at = mid(n, c), g = svgEl('g', { class: 'nt-num' + (on.has(c) ? ' is-on' : '') });
      g.appendChild(svgEl('circle', { cx: at[0], cy: at[1], r: 6.4 }));
      const t = svgEl('text', { x: at[0], y: at[1] + 2.7, 'text-anchor': 'middle' });
      t.textContent = k; g.appendChild(t); svg.appendChild(g);
    });
    if (trail.length && !v.plain) {
      const h = trail[trail.length - 1], at = mid(n, h);
      if (v.icon && !v.num[h]) {
        const t = svgEl('text', { x: at[0], y: at[1] + 4, 'text-anchor': 'middle', class: 'nt-walker' });
        t.textContent = v.icon; svg.appendChild(t);
      } else svg.appendChild(svgEl('circle', { cx: at[0], cy: at[1], r: v.num[h] ? 7.9 : 3.4, class: v.num[h] ? 'nt-ring' : 'nt-head' }));
    }
  }

  function renderStage(body, s) {
    body.textContent = '';
    if (!s || !s.n) { body.appendChild(el('p', 'game-stage-wait', 'The trail will appear here.')); return; }
    const wrap = el('div', 'nt-stage');
    wrap.appendChild(el('p', 'nt-st-title', s.title));
    const svg = svgEl('svg', { class: 'nt-svg', role: 'img', 'aria-label': s.title });
    drawBoard(svg, s);
    wrap.appendChild(svg);
    wrap.appendChild(el('p', 'nt-st-line', s.line));
    body.appendChild(wrap);
  }

  /* ---------- the page ---------- */

  function mount(root, stage) {
    const io = root.querySelector('.tool-io');
    const store = K.store(SLUG, 1), preset = K.preset(root);
    const saved = store.get({}) || {};
    let p = C.clean(saved.p);
    const o = Object.assign({ colour: 'gold', walker: 'dot', calm: false, buzz: true, brk: 20, n: 6, d: 'm' }, saved.o || {});
    const view = Object.assign({}, o); /* a landing page's own start does not change the visitor's settings */
    if (C.SIZES.indexOf(preset.n) >= 0) view.n = preset.n;
    if (C.DIFFS[preset.d]) view.d = preset.d;
    if (preset.calm) view.calm = true;
    if (C.SIZES.indexOf(view.n) < 0) view.n = 6;
    if (!C.DIFFS[view.d]) view.d = 'm';
    let wip = saved.w && typeof saved.w === 'object' && !Array.isArray(saved.w) ? saved.w : {};
    let freeId = C.parse(saved.free) ? saved.free : '';
    /* a visit starts on a puzzle: the last of these three, or today's */
    let mode = preset.mode || (['daily', 'journey', 'free'].indexOf(saved.m) >= 0 ? saved.m : 'daily');
    let S = null, run = null, side = {}, ticker = 0, played = 0, asked = 0, month = '', chapter = 0, pending = null, breathing = 0;
    const today = () => C.day();
    let dayShown = today();

    /* ----- frame ----- */
    const bar = el('div', 'nt-bar');
    const tabs = el('div', 'game-seg nt-tabs'); tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Ways to play');
    const tabBtns = MODES.map((m) => { const b = K.button(m[1], null, () => setMode(m[0])); tabs.appendChild(b); return [m[0], b]; });
    const cols = el('div', 'nt-cols');
    const play = el('section', 'game-panel nt-play'); play.setAttribute('aria-label', 'The trail');
    const sideBox = el('section', 'game-panel nt-side');
    const me = el('section', 'nt-me');
    const head = el('div', 'nt-head');
    const title = el('h2', 'nt-title'), timeEl = el('span', 'nt-time'); timeEl.setAttribute('role', 'timer');
    const fullB = K.button('Full screen', 'btn-ghost nt-fullb', () => setFull(!io.classList.contains('nt-full')));
    const tools = el('div', 'nt-tools'); tools.appendChild(timeEl); tools.appendChild(fullB);
    head.appendChild(title); head.appendChild(tools);
    const banner = el('p', 'nt-banner'); banner.hidden = true;
    const board = el('div', 'nt-board'); board.tabIndex = 0; board.setAttribute('role', 'application');
    const svg = svgEl('svg', { class: 'nt-svg', 'aria-hidden': 'true' });
    board.appendChild(svg);
    const msg = el('p', 'game-msg nt-msg'); msg.setAttribute('role', 'status');
    const acts = el('div', 'game-row nt-acts');
    const undoB = K.button('Undo', 'btn-ghost', () => undo(), 'Backspace');
    const clearB = K.button('Clear', 'btn-ghost', () => clear(), 'R');
    const hintB = K.button('Hint', 'btn-ghost', () => hint(), 'H');
    const skipB = K.button('Skip  (−' + C.RUSH.skip + ' s)', 'btn-ghost', () => skip());
    [undoB, clearB, hintB, skipB].forEach((b) => acts.appendChild(b));
    const win = el('div', 'nt-win'); win.hidden = true;
    [head, banner, board, msg, acts, win].forEach((x) => play.appendChild(x));
    cols.appendChild(play); cols.appendChild(sideBox);
    [bar, tabs, cols, me].forEach((x) => io.appendChild(x));

    /* ----- the whole screen: real full screen where the browser has it, the whole window on an iPhone ----- */
    function setFull(on) {
      io.classList.toggle('nt-full', on); document.documentElement.classList.toggle('nt-noscroll', on);
      fullB.textContent = on ? 'Exit' : 'Full screen'; fullB.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
      const d = document, at = d.fullscreenElement || d.webkitFullscreenElement;
      if (on !== !!at) K.fullscreen(io);
      if (on) io.scrollTop = 0; else fullB.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
    ['fullscreenchange', 'webkitfullscreenchange'].forEach((t) => document.addEventListener(t, () => {
      if (!document.fullscreenElement && !document.webkitFullscreenElement && io.classList.contains('nt-full')) setFull(false);
    }));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && io.classList.contains('nt-full')) { e.preventDefault(); setFull(false); } });
    /* the install card (assets/pwa.js) may come up between trails, never over one being drawn */
    function installCard(ok) {
      document.documentElement.toggleAttribute('data-install-hold', !ok);
      document.dispatchEvent(new Event(ok ? 'mvr:install-ok' : 'mvr:install-hold'));
    }

    /* ----- saving ----- */
    function save() {
      store.set({ p: p, o: o, w: wip, m: preset.mode ? (saved.m || 'daily') : mode, free: freeId });
    }
    function saves() { save(); const s = store.get(null); return !!(s && s.p); }
    function keep() {
      if (!S || S.rush) return;
      const id = S.what.id;
      delete wip[id];
      if (!S.done && S.trail.length > 1) wip[id] = { t: S.trail, h: S.hints, b: S.back, ms: Math.round(elapsed()), beat: S.beat };
      const ids = Object.keys(wip);
      if (ids.length > 12) delete wip[ids[0]];
      save();
    }
    /* another tab finished a trail: take its record */
    window.addEventListener('storage', (e) => {
      if (e.key !== 'mvr-games-' + SLUG + '-v1' || !e.newValue) return;
      const s = store.get({}) || {};
      p = C.clean(s.p); wip = s.w || {}; drawBar(); drawSide();
    });

    /* ----- the clock: runs from the first step, stops when the page is hidden ----- */
    function elapsed() { return S.ms + (S.t0 ? performance.now() - S.t0 : 0); }
    function start() { if (S && !S.t0 && !S.done) { S.t0 = performance.now(); } }
    function stop() { if (S && S.t0) { const d = performance.now() - S.t0; S.ms += d; played += d; S.t0 = 0; } }
    function left() { return run ? run.left - (run.t0 ? (performance.now() - run.t0) / 1000 : 0) : 0; }
    function runPause() { if (run && run.t0) { run.left = left(); run.t0 = 0; } }
    function tick() {
      if (run && run.on) {
        const s = left();
        timeEl.textContent = clock(Math.ceil(s)); timeEl.classList.toggle('is-low', s <= 10);
        if (s <= 0) endRun();
        return;
      }
      if (!S) return;
      timeEl.classList.remove('is-low');
      timeEl.textContent = view.calm || S.rush ? '' : clock(elapsed() / 1000);
    }
    let lastSent = '';
    function tickAll() { tick(); if (timeEl.textContent !== lastSent) { lastSent = timeEl.textContent; publish(); } }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { stop(); runPause(); keep(); return; }
      if (run && run.on && !run.t0) run.t0 = performance.now();
      if (S && S.trail.length > 1 && mode !== 'me') start();
      if (today() !== dayShown) { dayShown = today(); drawBar(); if (mode === 'daily' && (!S || S.trail.length < 2 || S.done)) openDaily(); else drawSide(); }
    });
    window.addEventListener('pagehide', () => { stop(); keep(); });

    /* ----- opening a trail ----- */
    function open(what, beat) {
      if (S) { stop(); keep(); }
      installCard(false);
      const puz = C.build(what), w = wip[what.id];
      S = { what: what, puz: puz, trail: [puz.num.indexOf(1)], hints: 0, back: 0, ms: 0, t0: 0, done: false, beat: beat || 0, cleared: null, rush: what.kind === 'r' };
      if (w && Array.isArray(w.t) && w.t[0] === S.trail[0]) {
        for (let i = 1; i < w.t.length && !C.blocked(puz, S.trail, w.t[i]); i++) S.trail.push(w.t[i]);
        S.hints = Math.max(0, w.h | 0); S.back = Math.max(0, w.b | 0); S.ms = Math.max(0, +w.ms || 0); S.beat = S.beat || (w.beat | 0);
      }
      win.hidden = true; win.textContent = ''; acts.hidden = false; board.classList.remove('is-done');
      title.textContent = nameOf(what);
      banner.hidden = !S.beat;
      if (S.beat) banner.textContent = 'A friend sent you this trail. Their time: ' + clock(S.beat) + '. Yours starts with your first step.';
      say(S.trail.length > 1 ? 'Carry on where you left off.' : 'Start at 1. Draw through every cell, in number order.');
      draw(); drawSide();
    }
    function nameOf(w) {
      const size = w.n + '×' + w.n;
      if (w.kind === 'd') return C.DAILY[w.which].name + ' · ' + size + ' · ' + (w.day === today() ? 'Today' : niceDay(w.day));
      if (w.kind === 'j') return 'Level ' + w.level + ' · ' + C.CHAPTERS[C.level(w.level).chapter].name;
      if (w.kind === 'r') return 'Trail ' + (run.solved + 1) + ' · ' + size;
      return size + ' ' + C.DIFFS[w.d].name;
    }
    function openDaily(day) {
      const d = day || today(), e = p.d[d];
      const i = e ? [0, 1, 2].find((k) => !e.s[k]) : 0;
      month = d.slice(0, 7);
      open(C.parse('d:' + d + ':' + (i === undefined ? 0 : i)));
    }
    function openLevel(k) { chapter = C.level(k).chapter; open(C.parse('j:' + k)); }
    function newFree() { freeId = 'f:' + view.n + view.d + ':' + K.newSeed(6); open(C.parse(freeId)); save(); }
    function nextLevel() { for (let k = 1; k <= C.LEVELS; k++) if (!p.j[k]) return Math.min(k, C.unlocked(p)); return 1; }
    function setMode(m, quiet) {
      if (run && run.on && m !== 'rush') endRun(true);
      stop(); keep(); endBreath();
      mode = m; if (!quiet) save();
      tabBtns.forEach((t) => t[1].setAttribute('aria-pressed', String(t[0] === m)));
      cols.hidden = m === 'me'; me.hidden = m !== 'me';
      if (m === 'me') { drawMe(); return; }
      if (quiet) return;
      if (m === 'daily') openDaily();
      else if (m === 'journey') openLevel(nextLevel());
      else if (m === 'free') { const f = C.parse(freeId); if (f && f.n === view.n && f.d === view.d) open(f); else newFree(); }
      else readyRun();
    }
    function next() {
      const w = S.what;
      if (w.kind === 'd') {
        const e = p.d[w.day], i = e ? [0, 1, 2].find((k) => !e.s[k]) : -1;
        if (i >= 0) open(C.parse('d:' + w.day + ':' + i)); else setMode('journey');
      } else if (w.kind === 'j') { if (w.level < C.LEVELS) openLevel(w.level + 1); else setMode('free'); }
      else if (w.kind === 'f') newFree();
      board.focus({ preventScroll: true });
    }

    /* ----- moving ----- */
    function say(text) { msg.textContent = text; }
    function step(c, loud) {
      if (S.done || (run && !run.on && S.rush)) return false;
      const why = C.blocked(S.puz, S.trail, c);
      if (why) { if (loud || why === 'order' || why === 'early') say(WHY[why]); return false; }
      S.trail.push(c); S.cleared = null; start();
      const k = S.puz.num[c], N = S.puz.n * S.puz.n;
      K.sound.tone(280 * Math.pow(2, S.trail.length / N * 1.4), k ? 150 : 55, k ? 'triangle' : 'sine', k ? 0.16 : 0.05);
      if (k && view.buzz && navigator.vibrate) { try { navigator.vibrate(12); } catch (e) { /* not allowed here */ } }
      if (S.trail.length === N) finish(); else say(left2(N - S.trail.length));
      return true;
    }
    const left2 = (k) => plural(k, 'cell') + ' to go.' + (S.back ? ' Taken back: ' + S.back + ' of ' + C.allowance(S.puz.n) + ' for a clean trail.' : '');
    function cutTo(len) {
      if (S.done || len < 1 || len >= S.trail.length) return;
      S.back += S.trail.length - len; S.trail.length = len; S.cleared = null;
      say(left2(S.puz.n * S.puz.n - len));
    }
    function undo() {
      if (!S || S.done) return;
      if (S.cleared) { S.trail = S.cleared.t; S.back = S.cleared.b; S.cleared = null; say('The trail is back.'); }
      else cutTo(S.trail.length - 1);
      draw(); keep();
    }
    function clear() {
      if (!S || S.done || S.trail.length < 2) return;
      const was = { t: S.trail.slice(), b: S.back };
      cutTo(1); S.cleared = was;
      say('Cleared. Undo brings it back.');
      draw(); keep();
    }
    function hint() {
      if (!S || S.done || S.rush) return;
      let h = C.hint(S.puz, S.trail), took = 0;
      if (h.back) { took = h.back; S.trail.length -= h.back; h = C.hint(S.puz, S.trail); }
      S.hints++;
      if (step(h.cell) && !S.done) say((took ? 'Took back ' + plural(took, 'cell') + ' that could not finish, then added one step.' : 'One step added. You were on the right path.'));
      draw(); keep();
    }

    /* pointer: every cell the finger crossed, even on a fast drag */
    let drag = null;
    const spot = (e) => { const r = svg.getBoundingClientRect(), s = S.puz.n * U, k = (s + 3) / r.width; return [((e.clientX - r.left) * k - 1.5) / U, ((e.clientY - r.top) * k - 1.5) / U]; };
    const cellAt = (x, y) => { const n = S.puz.n; return x < 0 || y < 0 || x >= n || y >= n ? -1 : Math.floor(y) * n + Math.floor(x); };
    function visit(c) {
      const t = S.trail;
      if (c < 0 || c === t[t.length - 1] || S.done) return;
      if (c === t[t.length - 2]) cutTo(t.length - 1); else step(c);
    }
    board.addEventListener('pointerdown', (e) => {
      if (!S || S.done || (e.pointerType === 'mouse' && e.button !== 0)) return;
      K.sound.unlock();
      const at = spot(e), c = cellAt(at[0], at[1]);
      if (c < 0) return;
      const i = S.trail.indexOf(c), n = S.puz.n;
      if (i >= 0) cutTo(i + 1);
      else {
        /* a tap in a straight line from the end draws up to it */
        const h = S.trail[S.trail.length - 1], dr = Math.floor(c / n) - Math.floor(h / n), dc = c % n - h % n;
        if (dr && dc) say('Tap a cell in a straight line from the end of the trail, or drag.');
        else { const by = dr ? Math.sign(dr) * n : Math.sign(dc); for (let x = h; x !== c && !S.done;) { x += by; if (!step(x, true)) break; } }
      }
      drag = at;
      try { board.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer in a test */ }
      draw();
    });
    board.addEventListener('pointermove', (e) => {
      if (!drag || !S || S.done) return;
      const was = S.trail.length + ':' + S.trail[S.trail.length - 1];
      (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]).forEach((m) => {
        const to = spot(m), far = Math.max(1, Math.ceil(Math.hypot(to[0] - drag[0], to[1] - drag[1]) / 0.2));
        for (let i = 1; i <= far; i++) visit(cellAt(drag[0] + (to[0] - drag[0]) * i / far, drag[1] + (to[1] - drag[1]) * i / far));
        drag = to;
      });
      if (S.trail.length + ':' + S.trail[S.trail.length - 1] !== was) draw();
    });
    const lift = () => { if (drag) { drag = null; keep(); } };
    board.addEventListener('pointerup', lift); board.addEventListener('pointercancel', lift);

    /* keys */
    const place = (c) => 'Row ' + (Math.floor(c / S.puz.n) + 1) + ', column ' + (c % S.puz.n + 1) + (S.puz.num[c] ? ', number ' + S.puz.num[c] : '');
    const ways = () => { const n = S.puz.n; return [['ArrowUp', -n, 'Up'], ['ArrowRight', 1, 'Right'], ['ArrowDown', n, 'Down'], ['ArrowLeft', -1, 'Left']]; };
    function toward(key) {
      const n = S.puz.n, h = S.trail[S.trail.length - 1], w = ways().find((x) => x[0] === key);
      if ((key === 'ArrowRight' && h % n === n - 1) || (key === 'ArrowLeft' && h % n === 0)) return -1;
      const c = h + w[1];
      return c < 0 || c >= n * n ? -1 : c;
    }
    function lookAround() {
      const next = S.puz.num[S.trail.reduce((m, c) => (S.puz.num[c] > S.puz.num[m] ? c : m), S.trail[0])] + 1;
      return place(S.trail[S.trail.length - 1]) + '. ' + ways().map((w) => {
        const c = toward(w[0]), why = c < 0 ? 'edge' : C.blocked(S.puz, S.trail, c);
        return w[2] + ': ' + (why === 'used' ? 'trail' : why === 'wall' || why === 'edge' ? why : S.puz.num[c] ? 'number ' + S.puz.num[c] : 'open');
      }).join(', ') + '.' + (next <= S.puz.last ? ' Number ' + next + ' is at ' + place(S.puz.num.indexOf(next)).replace(/, number.*/, '').toLowerCase() + '.' : '');
    }
    board.addEventListener('keydown', (e) => {
      if (!S || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (/^Arrow/.test(k)) {
        e.preventDefault();
        if (S.done) return;
        K.sound.unlock();
        const c = toward(k), t = S.trail;
        if (c < 0) say('That is the edge.');
        else if (c === t[t.length - 2]) cutTo(t.length - 1);
        else step(c, true);
        draw(); keep();
        if (!S.done) K.announce(root, place(S.trail[S.trail.length - 1]));
      } else if (k === 'Backspace' || k === 'u') { e.preventDefault(); undo(); }
      else if (k === 'h') hint();
      else if (k === 'r') clear();
      else if (k === 'l') K.announce(root, lookAround());
      else if (k === 'n' && S.done && !S.rush) next();
    });

    /* ----- drawing ----- */
    const colour = () => look(C.COLOURS, o.colour).c;
    function draw() {
      if (!S) return;
      drawBoard(svg, { n: S.puz.n, num: S.puz.num, walls: S.puz.walls, trail: S.trail, colour: colour(), icon: look(C.WALKERS, o.walker).icon });
      board.setAttribute('aria-label', 'Trail board, ' + S.puz.n + ' by ' + S.puz.n + '. Arrow keys move, Backspace takes back, H for a hint, L to hear what is around you. ' + place(S.trail[S.trail.length - 1]) + '.');
      undoB.disabled = S.done || (S.trail.length < 2 && !S.cleared); clearB.disabled = S.done || S.trail.length < 2;
      hintB.disabled = S.done; hintB.hidden = S.rush; skipB.hidden = !S.rush; skipB.disabled = !run || !run.on;
      tick(); publish();
    }
    function publish() {
      if (!S) return;
      stage.update({ n: S.puz.n, num: S.puz.num, walls: S.puz.walls, trail: S.trail, colour: colour(), icon: look(C.WALKERS, o.walker).icon, title: title.textContent,
        line: [timeEl.textContent, S.done ? 'Finished!' : S.trail.length + ' of ' + S.puz.n * S.puz.n + ' cells'].filter(Boolean).join('  ·  ') });
    }
    function drawBar() {
      const pts = C.points(p), r = C.rank(pts), st = C.streak(p, today());
      bar.textContent = '';
      const lv = el('div', 'nt-lv');
      lv.appendChild(el('strong', null, 'Level ' + r.level + ' · ' + r.title));
      const m = el('progress'); m.max = r.to - r.from; m.value = pts - r.from; m.setAttribute('aria-label', 'Points towards level ' + (r.level + 1));
      lv.appendChild(m);
      bar.appendChild(lv);
      [['🔥', st.now, 'Daily streak: ' + plural(st.now, 'day')], ['⭐', C.stars(p), 'Journey stars'], ['🎖️', Object.keys(p.b).length, 'Badges'], ['', pts.toLocaleString('en-GB') + ' pts', 'Points']].forEach((x) => {
        const s = el('span', 'nt-chip', (x[0] ? x[0] + ' ' : '') + x[1]); s.title = x[2]; s.setAttribute('aria-label', x[2] + ': ' + x[1]); s.setAttribute('role', 'img'); bar.appendChild(s);
      });
    }

    /* ----- finishing ----- */
    function news(r) {
      const ul = el('ul', 'nt-news');
      const add = (icon, a, b) => { const li = el('li'); li.appendChild(el('span', 'nt-ic', icon)); li.appendChild(el('strong', null, a)); li.appendChild(document.createTextNode(' ' + b)); ul.appendChild(li); };
      if (r.levelUp) add('🎉', 'Level ' + r.levelUp.level + '.', 'Your title: ' + r.levelUp.title + '.');
      r.badges.forEach((b) => add(b.icon, b.name + '.', b.how + '.'));
      r.perks.forEach((id) => { const c = C.COLOURS.find((x) => x.id === id), w = C.WALKERS.find((x) => x.id === id); add(w ? w.icon : '🎨', (w ? 'New walker: ' : 'New colour: ') + (w || c).name + '.', 'Choose it in My trail.'); });
      return ul.children.length ? ul : null;
    }
    function finish() {
      if (!C.solved(S.puz, S.trail)) return;
      stop(); S.done = true;
      if (S.rush) { rushSolved(); return; }
      const secs = Math.max(1, Math.floor(S.ms / 1000)), w = S.what;
      const r = C.record(p, w, { hints: S.hints, back: S.back, secs: secs, calm: view.calm, beat: S.beat }, today());
      S.secs = secs; S.stars = r.stars;
      keep(); save(); drawBar(); drawSide();
      K.sound.fanfare(); installCard(true);
      board.classList.add('is-done'); acts.hidden = true; banner.hidden = true; say('');
      win.textContent = ''; win.hidden = false;
      const st = el('p', 'nt-stars', starText(r.stars)); st.setAttribute('role', 'img'); st.setAttribute('aria-label', r.stars + ' of 3 stars');
      win.appendChild(el('h3', null, CHEERS[K.randInt(CHEERS.length)])); win.appendChild(st);
      const facts = [];
      if (!view.calm) facts.push('Time ' + clock(secs) + (r.best ? ', your best at this size' : ''));
      facts.push(r.points ? '+' + r.points + ' points' : 'No new points: your earlier record here is as good or better');
      if (w.kind === 'd' && w.day === today()) { const k = C.streak(p, today()); facts.push(k.now > 1 ? k.now + '-day streak' : 'Your streak starts today'); }
      win.appendChild(el('p', 'nt-facts', facts.join(' · ')));
      const miss = []; if (S.hints) miss.push('no hints'); if (!r.clean) miss.push('no more than ' + C.allowance(S.puz.n) + ' cells taken back');
      if (miss.length) win.appendChild(el('p', 'game-msg', 'For every star: ' + miss.join(', and ') + '.'));
      if (S.beat) win.appendChild(el('p', 'nt-beat', secs < S.beat ? 'You beat your friend’s ' + clock(S.beat) + ' by ' + plural(S.beat - secs, 'second') + '.' : secs === S.beat ? 'A tie at ' + clock(secs) + '!' : 'Your friend took ' + clock(S.beat) + '. Send the trail back or try another.'));
      const nw = news(r); if (nw) win.appendChild(nw);
      const row = el('div', 'game-row');
      const more = K.button(w.kind === 'd' && p.d[w.day].s.every(Boolean) ? 'On to the journey' : 'Next trail', 'btn-primary game-big nt-next', () => next());
      row.appendChild(more);
      row.appendChild(K.button('Share', 'btn-ghost', (e) => { e.currentTarget.hidden = true; win.appendChild(shareBox()); }));
      row.appendChild(K.button('Play it again', 'btn-ghost', () => { open(w); board.focus({ preventScroll: true }); }));
      win.appendChild(row);
      if (o.brk && played - asked >= o.brk * 60000) { asked = played; win.appendChild(breakBox()); }
      draw();
      K.announce(root, 'Finished. ' + r.stars + ' of 3 stars. ' + facts.join('. '));
      if (document.activeElement === board || document.activeElement === hintB) more.focus({ preventScroll: true });
      const gap = win.getBoundingClientRect();
      if (gap.top > innerHeight - 120) win.scrollIntoView({ block: 'nearest', behavior: K.reducedMotion() ? 'auto' : 'smooth' });
    }

    /* ----- sharing: plain links the visitor's own click opens ----- */
    function shareBox() {
      const w = S.what, box = el('div', 'nt-share');
      const tick2 = el('label', 'game-check'), cb = el('input'); cb.type = 'checkbox'; cb.checked = !view.calm;
      tick2.appendChild(cb); tick2.appendChild(el('span', null, 'Include my time as a challenge'));
      const text = el('p', 'nt-sharetext');
      const row = el('div', 'nt-sharerow');
      const note = el('p', 'game-msg'); note.setAttribute('role', 'status');
      const sent = () => { const won = C.note(p, 'shared', today()); save(); drawBar(); if (won.length) note.textContent = 'Badge earned: ' + won.map((b) => b.name).join(', ') + '.'; };
      const words = () => 'Number Trail · ' + (w.kind === 'd' ? C.DAILY[w.which].name + ' ' + w.n + '×' + w.n + ' · ' + niceDay(w.day) : nameOf(w)) + '\n' + starText(S.stars) + (cb.checked ? ' ' + clock(S.secs) : '') + '\n' + (cb.checked ? 'Can you beat my time?' : 'Same trail, your turn.');
      const url = (ch) => PAGE + (ch ? '?utm_source=' + ch + '&utm_medium=share&utm_campaign=games&utm_content=number-trail' : '') + C.link(w.id, cb.checked ? S.secs : 0);
      const enc = encodeURIComponent, links = [];
      const a = (name, ch, href) => { const n = el('a', 'btn-ghost', name); n.target = '_blank'; n.rel = 'noopener'; n.addEventListener('click', sent); row.appendChild(n); links.push([n, ch, href]); };
      if (navigator.share) row.appendChild(K.button('Share…', 'btn-primary', () => picture().then((blob) => {
        const d = { text: words() + '\n' + url('native') }, f = blob && new File([blob], 'number-trail.png', { type: 'image/png' });
        if (f && navigator.canShare && navigator.canShare({ files: [f] })) d.files = [f];
        return navigator.share(d).then(sent);
      }).catch(() => { /* closed without sharing */ })));
      a('WhatsApp', 'whatsapp', (t, u) => 'https://wa.me/?text=' + enc(t + '\n' + u));
      a('Telegram', 'telegram', (t, u) => 'https://t.me/share/url?url=' + enc(u) + '&text=' + enc(t));
      a('X', 'x', (t, u) => 'https://x.com/intent/post?text=' + enc(t) + '&url=' + enc(u));
      a('Facebook', 'facebook', (t, u) => 'https://www.facebook.com/sharer/sharer.php?u=' + enc(u));
      a('LinkedIn', 'linkedin', (t, u) => 'https://www.linkedin.com/sharing/share-offsite/?url=' + enc(u));
      a('Email', 'email', (t, u) => 'mailto:?subject=' + enc('A number trail for you') + '&body=' + enc(t + '\n\n' + u));
      row.appendChild(K.button('Copy', 'btn-ghost', () => K.copy(words() + '\n' + url('')).then(() => { note.textContent = 'Copied. Paste it anywhere.'; sent(); })));
      row.appendChild(K.button('Save picture', 'btn-ghost', () => picture().then((b) => { if (b) K.download(b, 'number-trail-' + w.id.replace(/[^a-z0-9]+/gi, '-') + '.png'); note.textContent = 'The picture shows the empty trail, so it gives nothing away.'; })));
      const fill = () => { text.textContent = words(); links.forEach((l) => { l[0].href = l[2](words(), url(l[1])); }); };
      cb.addEventListener('change', fill); fill();
      [tick2, text, row, note].forEach((x) => box.appendChild(x));
      return box;
    }
    /** A square picture of the unsolved trail with the result under it. */
    function picture() {
      const W = 1080, c = document.createElement('canvas'), g = c.getContext('2d'), z = S.puz, n = z.n;
      c.width = W; c.height = 1350;
      const font = (px, w) => { g.font = (w || 700) + ' ' + px + 'px Sora, "Segoe UI", system-ui, sans-serif'; };
      g.fillStyle = '#0a0e1a'; g.fillRect(0, 0, W, 1350);
      g.fillStyle = '#f7c948'; g.textAlign = 'center'; font(74, 800); g.fillText('Number Trail', W / 2, 118);
      g.fillStyle = '#f4f6fb'; font(36, 600); g.fillText(nameOf(S.what).replace('Today', niceDay(today())), W / 2, 178);
      const B = 860, x0 = (W - B) / 2, y0 = 220, u = B / n;
      g.fillStyle = '#ffffff'; g.fillRect(x0, y0, B, B);
      g.strokeStyle = '#c9cfdd'; g.lineWidth = 2;
      for (let i = 1; i < n; i++) { g.beginPath(); g.moveTo(x0, y0 + i * u); g.lineTo(x0 + B, y0 + i * u); g.moveTo(x0 + i * u, y0); g.lineTo(x0 + i * u, y0 + B); g.stroke(); }
      g.strokeStyle = '#0b1020'; g.lineWidth = Math.max(8, u * 0.1); g.lineCap = 'round';
      z.walls.forEach((w) => { const q = w.split('-').map(Number), r = Math.floor(q[0] / n), k = q[0] % n; g.beginPath(); if (q[1] === q[0] + 1) { g.moveTo(x0 + (k + 1) * u, y0 + r * u); g.lineTo(x0 + (k + 1) * u, y0 + (r + 1) * u); } else { g.moveTo(x0 + k * u, y0 + (r + 1) * u); g.lineTo(x0 + (k + 1) * u, y0 + (r + 1) * u); } g.stroke(); });
      g.strokeRect(x0, y0, B, B);
      g.textBaseline = 'middle'; font(Math.round(u * 0.36), 800);
      z.num.forEach((k, i) => { if (!k) return; const x = x0 + (i % n + 0.5) * u, y = y0 + (Math.floor(i / n) + 0.5) * u; g.fillStyle = '#0b1020'; g.beginPath(); g.arc(x, y, u * 0.32, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.fillText(k, x, y + u * 0.02); });
      g.textBaseline = 'alphabetic'; g.fillStyle = '#f7c948'; font(64, 700); g.fillText(starText(S.stars) + (view.calm ? '' : '  ' + clock(S.secs)), W / 2, 1175);
      g.fillStyle = '#f4f6fb'; font(38, 600); g.fillText('Can you find the way?', W / 2, 1240);
      g.fillStyle = '#b7bfd2'; font(32, 500); g.fillText('1234tools.com/games/number-trail', W / 2, 1296);
      return new Promise((done) => c.toBlob(done, 'image/png'));
    }

    /* ----- breaks and breathing ----- */
    function breakBox() {
      const b = el('div', 'nt-break');
      b.appendChild(el('p', null, 'You have been playing for ' + Math.round(played / 60000) + ' minutes. A good moment to stretch and look at something far away.'));
      const row = el('div', 'game-row');
      row.appendChild(K.button('Breathing pause', 'btn-ghost', () => breathe()));
      row.appendChild(K.button('Enough for today', 'btn-ghost', () => {
        C.note(p, 'rest', today()); save(); drawBar(); win.textContent = ''; win.appendChild(el('h3', null, 'See you next time.')); win.appendChild(el('p', null, 'Everything is saved on this device.'));
        win.appendChild(K.button('Keep playing after all', 'btn-ghost', () => next()));
      }));
      row.appendChild(K.button('Keep playing', 'btn-ghost', () => b.remove()));
      b.appendChild(row);
      return b;
    }
    const pause = el('div', 'nt-breath'); pause.hidden = true;
    const orb = el('div', 'nt-orb'), orbText = el('p', 'nt-orbtext'); orbText.setAttribute('role', 'status');
    pause.appendChild(orb); pause.appendChild(orbText);
    pause.appendChild(K.button('Stop', 'btn-ghost', () => endBreath()));
    io.appendChild(pause);
    function breathe() {
      endBreath(); stop();
      const t0 = performance.now(), IN = 4, OUT = 6, ROUNDS = 6;
      pause.hidden = false; pause.scrollIntoView({ block: 'center', behavior: K.reducedMotion() ? 'auto' : 'smooth' });
      let shown = '';
      const beat = () => {
        const s = (performance.now() - t0) / 1000, k = Math.floor(s / (IN + OUT)), at = s % (IN + OUT), inn = at < IN;
        if (k >= ROUNDS) {
          endBreath(); const won = C.note(p, 'breath', today()); save(); drawBar();
          if (mode === 'me') drawMe();
          const t = 'One minute done.' + (won.length ? ' Badge earned: ' + won.map((b) => b.name).join(', ') + '.' : ''); say(t); K.announce(root, t); return;
        }
        orb.style.transform = 'scale(' + (inn ? 0.55 + 0.45 * at / IN : 1 - 0.45 * (at - IN) / OUT).toFixed(3) + ')';
        const t = inn ? 'Breathe in' : 'Breathe out'; if (t !== shown) { shown = t; orbText.textContent = t; }
        breathing = requestAnimationFrame(beat);
      };
      beat();
    }
    function endBreath() { cancelAnimationFrame(breathing); breathing = 0; pause.hidden = true; }

    /* ----- Beat the clock ----- */
    function readyRun() {
      run = { on: false, solved: 0, left: C.RUSH.start, t0: 0, seed: K.newSeed(6) };
      rushOpen(); timeEl.textContent = clock(C.RUSH.start);
      say('Press Start when you are ready.');
    }
    function rushOpen() { const s = C.rushStep(run.solved); open({ id: 'r', kind: 'r', n: s.n, d: s.d, seed: 'R' + run.seed + run.solved + '-' + (run.skips || 0) }); }
    function startRun() {
      readyRun(); run.on = true; run.t0 = performance.now(); K.sound.unlock();
      drawSide(); draw(); say('Go! Each trail you finish puts time back.'); board.focus({ preventScroll: true });
    }
    function rushSolved() {
      const bank = C.rushStep(run.solved).bank;
      run.left = left() + bank; run.t0 = performance.now(); run.solved++;
      K.sound.ding(); rushOpen(); say('+' + bank + ' seconds. ' + plural(run.solved, 'trail') + ' finished.');
    }
    function skip() { if (!run || !run.on) return; run.left -= C.RUSH.skip; run.skips = (run.skips || 0) + 1; if (left() <= 0) { endRun(); return; } rushOpen(); say('Skipped.'); }
    function endRun(quiet) {
      if (!run || !run.on) return;
      run.on = false; run.t0 = 0; S.done = true;
      const r = C.rushEnd(p, run.solved, today()); save(); drawBar();
      timeEl.textContent = '0:00'; timeEl.classList.remove('is-low');
      if (quiet) return;
      K.sound.ding(); installCard(true); acts.hidden = true; win.hidden = false; win.textContent = ''; say('');
      win.appendChild(el('h3', null, r.record ? 'A new personal best.' : 'Time. Good run.'));
      win.appendChild(el('p', 'nt-facts', plural(r.solved, 'trail') + ' finished · +' + r.points + ' points · best ' + p.c.rush));
      const nw = news(r); if (nw) win.appendChild(nw);
      win.appendChild(K.button('Run again', 'btn-primary game-big', () => startRun()));
      drawSide(); K.announce(root, 'Time. ' + plural(r.solved, 'trail') + ' finished.');
    }

    /* ----- the panel beside the board ----- */
    const seg = (label, list, now, pick) => {
      const s = el('div', 'game-seg'); s.setAttribute('role', 'group'); s.setAttribute('aria-label', label);
      list.forEach((x) => { const b = K.button(x[1], null, () => pick(x[0])); b.setAttribute('aria-pressed', String(x[0] === now)); s.appendChild(b); });
      const f = el('div', 'game-field'); f.appendChild(el('span', 'game-field-label', label)); f.appendChild(s); return f;
    };
    function drawSide() {
      sideBox.textContent = '';
      if (mode === 'daily') sideDaily(); else if (mode === 'journey') sideJourney(); else if (mode === 'free') sideFree(); else if (mode === 'rush') sideRush();
      if (mode !== 'me') sideBox.appendChild(stage.bar());
    }
    function sideDaily() {
      const day = S && S.what.kind === 'd' ? S.what.day : today(), e = p.d[day], st = C.streak(p, today());
      sideBox.appendChild(el('h3', null, day === today() ? niceDay(day, true) : 'Trails of ' + niceDay(day)));
      const list = el('div', 'nt-three');
      C.DAILY.forEach((D) => {
        const b = K.button('', 'nt-pick', () => open(C.parse('d:' + day + ':' + D.id)));
        b.appendChild(el('strong', null, D.name)); b.appendChild(el('span', null, D.n + '×' + D.n + ' · ' + C.DIFFS[D.d].name));
        const got = e && e.s[D.id];
        const s = el('span', 'nt-mini', got ? starText(got) : 'New'); if (got) s.setAttribute('aria-label', got + ' of 3 stars'); b.appendChild(s);
        b.setAttribute('aria-pressed', String(!!S && S.what.kind === 'd' && S.what.which === D.id));
        list.appendChild(b);
      });
      sideBox.appendChild(list);
      const rest = st.rest ? ' ' + plural(st.rest, 'rest day') + ' in hand.' : '';
      sideBox.appendChild(el('p', 'nt-streak', st.now ? '🔥 ' + st.now + '-day streak.' + (st.today ? ' Today is done.' : ' Any one trail today keeps it going.') + rest : 'Finish any one trail today to start a streak.'));
      sideBox.appendChild(calendar(day));
      const rem = el('details', 'nt-more'); rem.appendChild(el('summary', null, 'Add a daily reminder'));
      const t = el('input'); t.type = 'time'; t.value = '08:00';
      rem.appendChild(K.field('Time', t, 'This makes a calendar file for your own calendar app. We do not send notifications.').wrap);
      rem.appendChild(K.button('Get the calendar file', 'btn-ghost', () => K.download(new Blob([ics(t.value || '08:00')], { type: 'text/calendar' }), 'number-trail-reminder.ics')));
      sideBox.appendChild(rem);
    }
    function ics(time) {
      const d = today().replace(/-/g, ''), t = time.replace(':', '') + '00', now = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
      return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//1234Tools//Number Trail//EN', 'BEGIN:VEVENT', 'UID:number-trail-daily-' + K.newSeed(8) + '@1234tools.com', 'DTSTAMP:' + now, 'DTSTART:' + d + 'T' + t, 'DURATION:PT10M', 'RRULE:FREQ=DAILY', 'SUMMARY:Number Trail', 'DESCRIPTION:Three new trails today.', 'URL:' + PAGE, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Number Trail', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
    }
    function calendar(day) {
      const box = el('div', 'nt-cal'), y = +month.slice(0, 4), m = +month.slice(5), first = C.FIRST_DAY.slice(0, 7), last = today().slice(0, 7);
      const go = (by) => { const d = new Date(Date.UTC(y, m - 1 + by, 1)); month = d.toISOString().slice(0, 7); drawSide(); };
      const h = el('div', 'nt-calhead');
      const a = K.button('‹', 'btn-ghost', () => go(-1)), b = K.button('›', 'btn-ghost', () => go(1));
      a.setAttribute('aria-label', 'Earlier month'); b.setAttribute('aria-label', 'Later month'); a.disabled = month <= first; b.disabled = month >= last;
      h.appendChild(a); h.appendChild(el('strong', null, new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }))); h.appendChild(b);
      box.appendChild(h);
      const g = el('div', 'nt-days'), blanks = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7, N = new Date(Date.UTC(y, m, 0)).getUTCDate(), rest = new Set(C.streak(p, today()).used);
      for (let i = 0; i < blanks; i++) g.appendChild(el('span'));
      for (let i = 1; i <= N; i++) {
        const d = month + '-' + String(i).padStart(2, '0'), e = p.d[d], got = e ? e.s.filter(Boolean).length : 0;
        const x = K.button(String(i), 'nt-day' + (got ? ' got-' + got : '') + (rest.has(d) ? ' is-rest' : '') + (d === today() ? ' is-today' : ''), () => openDaily(d));
        x.disabled = d < C.FIRST_DAY || d > today();
        x.setAttribute('aria-pressed', String(d === day));
        x.setAttribute('aria-label', niceDay(d) + (got ? ', ' + got + ' of 3 finished' : '') + (rest.has(d) ? ', rest day used' : ''));
        g.appendChild(x);
      }
      box.appendChild(g);
      return box;
    }
    function sideJourney() {
      const ch = C.CHAPTERS[chapter], top = C.unlocked(p), h = el('div', 'nt-calhead');
      const a = K.button('‹', 'btn-ghost', () => { chapter--; drawSide(); }), b = K.button('›', 'btn-ghost', () => { chapter++; drawSide(); });
      a.setAttribute('aria-label', 'Chapter before'); b.setAttribute('aria-label', 'Next chapter'); a.disabled = !chapter; b.disabled = chapter === C.CHAPTERS.length - 1;
      h.appendChild(a); h.appendChild(el('strong', null, (chapter + 1) + '. ' + ch.name)); h.appendChild(b); sideBox.appendChild(h);
      const g = el('div', 'nt-levels');
      for (let i = 1; i <= C.PER_CHAPTER; i++) {
        const k = chapter * C.PER_CHAPTER + i, r = p.j[k], x = K.button('', 'nt-level', () => openLevel(k));
        x.appendChild(el('strong', null, String(k))); x.appendChild(el('span', 'nt-mini', k > top ? 'locked' : r ? starText(r[0]) : C.level(k).n + '×' + C.level(k).n));
        x.disabled = k > top; x.setAttribute('aria-pressed', String(!!S && S.what.level === k));
        x.setAttribute('aria-label', 'Level ' + k + (k > top ? ', locked' : r ? ', ' + r[0] + ' of 3 stars' : ', not finished'));
        g.appendChild(x);
      }
      sideBox.appendChild(g);
      const got = Object.keys(p.j).filter((k) => C.level(+k).chapter === chapter).reduce((s, k) => s + p.j[k][0], 0);
      sideBox.appendChild(el('p', 'game-msg', got + ' of ' + C.PER_CHAPTER * 3 + ' stars in this chapter. Three levels past your furthest are always open, so one hard trail never stops you.'));
    }
    function setFree(k, v) { view[k] = v; if (!preset.mode) { o[k] = v; } newFree(); }
    function sideFree() {
      sideBox.appendChild(seg('Size', C.SIZES.map((n) => [n, n + '×' + n]), view.n, (n) => setFree('n', n)));
      sideBox.appendChild(seg('Difficulty', Object.keys(C.DIFFS).map((d) => [d, C.DIFFS[d].name]), view.d, (d) => setFree('d', d)));
      sideBox.appendChild(K.button('New trail', 'btn-primary', () => newFree()));
      const w = S && S.what.kind === 'f' ? S.what : null, code = el('input'); code.type = 'text'; code.maxLength = 24; code.autocomplete = 'off'; code.spellcheck = false;
      if (w) code.value = w.n + w.d.toUpperCase() + '-' + w.code;
      const f = K.field('Trail code', code, 'The same code makes the same trail on any device. Type one and press Open.'); f.wrap.classList.add('nt-code');
      sideBox.appendChild(f.wrap);
      const go = () => { const m = /^(\d{1,2})\s*([emhx])[\s-]*([a-z0-9]{1,16})$/i.exec(code.value.trim()), id = m && 'f:' + m[1] + m[2].toLowerCase() + ':' + m[3].toUpperCase(), q = id && C.parse(id); if (!q) { say('That code is not complete. It looks like 7M-K7MPQ2.'); return; } view.n = q.n; view.d = q.d; freeId = id; open(q); save(); };
      code.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
      sideBox.appendChild(K.button('Open', 'btn-ghost', go));
      const pr = el('details', 'nt-more'); pr.open = !!(preset.print || side.print); pr.addEventListener('toggle', () => { side.print = pr.open; if (!pr.open) preset.print = false; });
      pr.appendChild(el('summary', null, 'Print trails'));
      const how = el('select'); [1, 2, 4, 6].forEach((k) => { const x = el('option', null, plural(k, 'trail') + ' to a page'); x.value = k; how.appendChild(x); }); how.value = side.per || 4;
      const pages = el('select'); [1, 2, 3, 5].forEach((k) => { const x = el('option', null, plural(k, 'page')); x.value = k; pages.appendChild(x); }); pages.value = side.pages || 1;
      how.addEventListener('change', () => { side.per = +how.value; }); pages.addEventListener('change', () => { side.pages = +pages.value; });
      pr.appendChild(K.field('Layout', how).wrap); pr.appendChild(K.field('Pages', pages).wrap);
      const pm = el('p', 'game-msg', 'Prints the size and difficulty chosen above, then the answers on their own sheet.');
      pr.appendChild(K.button('Print', 'btn-ghost nt-print-b', () => { pm.textContent = 'Making the trails…'; setTimeout(() => { sheets(+how.value, +how.value * +pages.value); pm.textContent = 'Opening the print window…'; window.print(); }, 30); }));
      pr.appendChild(pm);
      sideBox.appendChild(pr);
    }
    function sideRush() {
      sideBox.appendChild(el('h3', null, 'Beat the clock'));
      sideBox.appendChild(el('p', null, 'You start with ' + C.RUSH.start + ' seconds. Every finished trail puts some back, and the trails grow from 4×4 to 7×7. There are no hints; Skip costs ' + C.RUSH.skip + ' seconds.'));
      sideBox.appendChild(K.button(run && run.on ? 'Start again' : 'Start', 'btn-primary game-big nt-go', () => startRun()));
      sideBox.appendChild(el('p', 'game-msg', p.c.rush ? 'Your best run: ' + plural(p.c.rush, 'trail') + '.' : 'No run yet.'));
    }

    /* ----- printing: the sheets' CSS is shared with the Tambola tickets (.tt-print) ----- */
    function unprint() { document.querySelectorAll('body > .tt-print, #tt-page').forEach((x) => x.remove()); document.documentElement.classList.remove('tt-has-print'); }
    window.addEventListener('afterprint', unprint);
    function sheets(per, total) {
      unprint();
      const out = el('div', 'tt-print nt-print'); out.setAttribute('aria-hidden', 'true');
      const list = []; for (let i = 0; i < total; i++) { const code = K.newSeed(6); list.push([code, C.build(C.parse('f:' + view.n + view.d + ':' + code))]); }
      const page = (items, across, down, answers) => {
        const s = el('div', 'tt-sheet'); s.style.cssText = 'width:190mm;height:255mm;grid-template-columns:repeat(' + across + ',1fr);grid-template-rows:repeat(' + down + ',1fr)';
        items.forEach((x) => { const c = el('div', 'nt-slot'), g = svgEl('svg', { class: 'nt-svg' }); drawBoard(g, { n: view.n, num: x[1].num, walls: x[1].walls, trail: answers ? x[1].answer : [], colour: ['#777777', '#777777'], plain: true }); c.appendChild(g); c.appendChild(el('p', null, (answers ? 'Answer\n' : 'Start at 1. Every square once, numbers in order.\n') + view.n + view.d.toUpperCase() + '-' + x[0])); s.appendChild(c); });
        out.appendChild(s);
      };
      const g = { 1: [1, 1], 2: [1, 2], 4: [2, 2], 6: [2, 3] }[per];
      for (let i = 0; i < total; i += per) page(list.slice(i, i + per), g[0], g[1], false);
      for (let i = 0; i < total; i += 12) page(list.slice(i, i + 12), 3, 4, true);
      const css = el('style'); css.id = 'tt-page'; css.textContent = '@page { margin: 10mm; }'; document.head.appendChild(css);
      document.body.appendChild(out); document.documentElement.classList.add('tt-has-print');
    }

    /* ----- My trail ----- */
    function drawMe() {
      me.textContent = '';
      const panel = (name) => { const s = el('section', 'game-panel'); s.appendChild(el('h3', null, name)); me.appendChild(s); return s; };
      const pts = C.points(p), r = C.rank(pts), card = C.card(p), st = C.streak(p, today());

      const a = panel('Level ' + r.level + ' · ' + r.title);
      a.appendChild(el('p', null, pts.toLocaleString('en-GB') + ' points. ' + (r.to - pts).toLocaleString('en-GB') + ' more for level ' + (r.level + 1) + '.'));
      a.appendChild(el('p', null, 'Daily streak: ' + plural(st.now, 'day') + ' (best ' + st.best + '). Rest days in hand: ' + st.rest + '.'));
      const stamps = el('div', 'nt-stamps'); stamps.setAttribute('role', 'img'); stamps.setAttribute('aria-label', card.stamps + ' of ' + C.PER_CARD + ' stamps');
      for (let i = 0; i < C.PER_CARD; i++) stamps.appendChild(el('span', i < card.stamps ? 'is-on' : '', i < card.stamps ? '✓' : String(i + 1)));
      a.appendChild(el('h4', null, 'Trail card')); a.appendChild(stamps);
      a.appendChild(el('p', 'game-msg', 'One stamp for each day you play, and ten fill a card. Days need not be in a row and stamps never expire. Full cards: ' + card.full + '.'));
      const br = el('div', 'game-row'); br.appendChild(K.button('Breathing pause  (1 minute)', 'btn-ghost', () => breathe())); a.appendChild(br);

      const b = panel('Badges · ' + Object.keys(p.b).length + ' of ' + C.BADGES.length), grid = el('ul', 'nt-badges');
      C.BADGES.forEach((x) => {
        const got = p.b[x.id], have = Math.min(x.need, x.have(p, today())), li = el('li', got ? 'is-on' : '');
        li.appendChild(el('span', 'nt-ic', x.icon)); li.appendChild(el('strong', null, x.name)); li.appendChild(el('span', null, x.how));
        li.appendChild(el('small', null, got ? 'Earned ' + niceDay(got) : have.toLocaleString('en-GB') + ' of ' + x.need.toLocaleString('en-GB')));
        grid.appendChild(li);
      });
      b.appendChild(grid);

      const c = panel('Colours and walkers'), mine = C.perks(p);
      const choose = (list, key) => {
        const g = el('div', 'nt-looks');
        list.forEach((x) => {
          const ok = mine.indexOf(x.id) >= 0, q = K.button('', 'nt-look', () => { o[key] = x.id; save(); drawMe(); draw(); });
          const sw = el('span', 'nt-sw', x.icon || (x.c ? '' : '●')); if (x.c) sw.style.background = 'linear-gradient(120deg,' + x.c.join() + ')';
          q.appendChild(sw); q.appendChild(el('strong', null, x.name)); if (!ok) q.appendChild(el('small', null, x.rule.text));
          q.disabled = !ok; q.setAttribute('aria-pressed', String(o[key] === x.id)); g.appendChild(q);
        });
        c.appendChild(g);
      };
      choose(C.COLOURS, 'colour'); choose(C.WALKERS, 'walker');

      const t = panel('Your times'), sizes = C.SIZES.filter((n) => p.size[n]);
      if (!sizes.length) t.appendChild(el('p', 'game-msg', 'Finish a trail and your best and average times appear here.'));
      else {
        const tb = el('table', 'nt-table'), hr = el('tr'); ['Size', 'Finished', 'Best', 'Average'].forEach((x) => { const h = el('th', null, x); h.scope = 'col'; hr.appendChild(h); }); tb.appendChild(hr);
        sizes.forEach((n) => { const z = p.size[n], tr = el('tr'); [n + '×' + n, z[0].toLocaleString('en-GB'), clock(z[1]), clock(z[2] / z[0])].forEach((x) => tr.appendChild(el('td', null, x))); tb.appendChild(tr); });
        t.appendChild(tb);
      }

      const f = panel('Save file');
      f.appendChild(el('p', null, 'Your progress lives in this browser. Save it to a file to keep a copy or move it to another phone or computer.'));
      const row = el('div', 'game-row'), note = el('p', 'game-msg'); note.setAttribute('role', 'status');
      const file = el('input', 'visually-hidden'); file.type = 'file'; file.accept = '.json,application/json'; file.tabIndex = -1; file.setAttribute('aria-hidden', 'true');
      const pack = () => C.pack(p, new Date().toISOString());
      row.appendChild(K.button('Save to a file', 'btn-primary', () => { K.download(new Blob([pack()], { type: 'application/json' }), 'number-trail-' + today() + '.json'); note.textContent = 'Saved to your downloads.'; }));
      row.appendChild(K.button('Load a file', 'btn-ghost', () => file.click()));
      row.appendChild(K.button('Copy as text', 'btn-ghost', () => K.copy(pack()).then(() => { note.textContent = 'Copied. Paste it into Load from text on the other device.'; })));
      f.appendChild(row); f.appendChild(file);
      const d = el('details', 'nt-more'); d.appendChild(el('summary', null, 'Load from text'));
      const ta = el('textarea'); ta.rows = 3; d.appendChild(K.field('Paste a copied save', ta).wrap); d.appendChild(K.button('Check it', 'btn-ghost', () => offer(ta.value))); f.appendChild(d);
      const ask = el('div', 'nt-ask'); f.appendChild(ask); f.appendChild(note);
      function offer(text) {
        ask.textContent = ''; note.textContent = '';
        try { pending = C.unpack(text); } catch (e) { pending = null; note.textContent = e.message; return; }
        const q = pending.progress, when = isNaN(Date.parse(pending.saved)) ? '' : ' from ' + niceDay(C.day(new Date(pending.saved)));
        ask.appendChild(el('p', null, 'This save' + when + ' has level ' + C.rank(C.points(q)).level + ', ' + C.points(q).toLocaleString('en-GB') + ' points, ' + plural(Object.keys(q.j).length, 'journey level') + ' and ' + plural(Object.keys(q.b).length, 'badge') + '.'));
        const put = (x, t) => { p = x; C.award(p, today()); if (C.perks(p).indexOf(o.colour) < 0) o.colour = 'gold'; if (C.perks(p).indexOf(o.walker) < 0) o.walker = 'dot'; pending = null; const ok = saves(); drawBar(); drawMe(); const m = me.querySelector('.nt-saved'); m.textContent = ok ? t : 'Loaded, but this browser is not keeping data, so it will be lost when you close the page.'; };
        const rw = el('div', 'game-row');
        rw.appendChild(K.button('Merge with mine  (keeps the best of both)', 'btn-primary', () => put(C.merge(p, q), 'Merged. The best of both is now on this device.')));
        rw.appendChild(K.button('Replace mine', 'btn-ghost', () => { if (confirm('Replace the progress on this device with the save? What is here now will be lost.')) put(q, 'Loaded. This device now matches the save.'); }));
        ask.appendChild(rw);
      }
      file.addEventListener('change', () => { const x = file.files[0]; file.value = ''; if (!x) return; if (x.size > 4e6) { note.textContent = 'That file is too large to be a Number Trail save.'; return; } x.text().then(offer, () => { note.textContent = 'That file could not be read.'; }); });
      const sv = el('p', 'game-msg nt-saved'); sv.setAttribute('role', 'status'); f.appendChild(sv);
      if (!saves()) sv.textContent = 'This browser is not keeping data (a private window, perhaps). Save to a file before you close the page.';

      const g = panel('Settings');
      const check = (label, on, set) => { const l = el('label', 'game-check'), i = el('input'); i.type = 'checkbox'; i.checked = on; i.addEventListener('change', () => { set(i.checked); save(); }); l.appendChild(i); l.appendChild(el('span', null, label)); g.appendChild(l); };
      check('Calm mode: hide the clock and drop the speed bonus', view.calm, (v) => { view.calm = o.calm = v; });
      check('Sound', K.sound.on, (v) => { K.sound.on = v; });
      check('Vibrate on a number (phones that allow it)', view.buzz, (v) => { view.buzz = o.buzz = v; });
      const bk = el('select'); [[0, 'Off'], [10, 'After 10 minutes'], [20, 'After 20 minutes'], [30, 'After 30 minutes']].forEach((x) => { const q = el('option', null, x[1]); q.value = x[0]; bk.appendChild(q); }); bk.value = o.brk;
      bk.addEventListener('change', () => { o.brk = +bk.value; save(); });
      g.appendChild(K.field('Break reminder', bk, 'Appears between trails, never in the middle of one.').wrap);
      g.appendChild(K.button('Delete my progress', 'btn-ghost', () => { if (!confirm('Delete all points, levels, badges and streaks on this device? This cannot be undone. Save to a file first if you may want them back.')) return; p = C.blank(); wip = {}; o.colour = 'gold'; o.walker = 'dot'; S = null; save(); drawBar(); drawMe(); }));
    }

    /* ----- start ----- */
    function fromLink() {
      const q = C.readLink(location.hash); if (!q) return false;
      const w = C.parse(q.id);
      if (w.kind === 'd' && (w.day > today() || w.day < C.FIRST_DAY)) return false;
      history.replaceState(null, '', location.pathname + location.search);
      setMode({ d: 'daily', j: 'journey', f: 'free' }[w.kind], true);
      if (w.kind === 'd') month = w.day.slice(0, 7);
      if (w.kind === 'j') chapter = C.level(w.level).chapter;
      if (w.kind === 'f') { view.n = w.n; view.d = w.d; freeId = w.id; }
      open(w, q.beat); save();
      return true;
    }
    window.addEventListener('hashchange', fromLink);
    stage.onKey = (key) => { if (mode !== 'me') { board.focus({ preventScroll: true }); board.dispatchEvent(new KeyboardEvent('keydown', { key: key })); } };
    drawBar();
    if (!fromLink()) setMode(mode);
    ticker = setInterval(tickAll, 250);
    root.__trail = { state: () => S, run: () => run, progress: () => p, sheets: sheets, addPlayed: (ms) => { played += ms; }, ticker: ticker };
  }

  document.addEventListener('DOMContentLoaded', () => {
    const root = document.querySelector('[data-tool="' + SLUG + '"]');
    if (!root || !K || !C) return;
    let host = null;
    const stage = K.stage({ slug: SLUG, title: 'Number Trail', render: renderStage, onCommand: (m) => { if (m && m.type === 'key' && host && host.onKey) host.onKey(m.key); } });
    if (stage.isStage) return;
    host = stage;
    mount(root, stage);
  });
})();
