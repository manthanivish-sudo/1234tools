/* Number Trail's own rules, for build/tests/games.js: every trail has one answer (held to a second solver written
   here, not to the game's own), the streak, points, merge and save file, and the page played by mouse and by keyboard. */
'use strict';
const KEY = 'mvr-games-number-trail-v1', SLUG = 'number-trail', Q = '[data-tool="number-trail"] ';
const fs = require('fs');

/* a plain second solver: depth first, no cleverness but a dead-end and a one-piece check; counts answers up to 2 on small boards */
function answers(p) {
  const n = p.n, N = n * n, shut = new Set(p.walls), used = new Array(N).fill(false);
  const near = (c) => [c - n, c + n, c % n ? c - 1 : -1, c % n < n - 1 ? c + 1 : -1].filter((d) => d >= 0 && d < N && !shut.has(Math.min(c, d) + '-' + Math.max(c, d)));
  const roads = Array.from({ length: N }, (_, c) => near(c));
  let found = 0;
  /* the empty cells must still be one piece that the line can enter */
  const whole = (c, len) => { const seen = new Set([c]), q = [c]; while (q.length) for (const d of roads[q.pop()]) if (!used[d] && !seen.has(d)) { seen.add(d); q.push(d); } return seen.size - 1 === N - len; };
  const go = (c, k, len) => {
    if (found > 1 || !whole(c, len)) return;
    if (len === N) { if (p.num[c] === p.last) found++; return; }
    if (p.num[c] === p.last) return;
    for (const d of roads[c]) if (!used[d] && roads[d].every((e) => used[e] || e === d || p.num[e] === p.last || roads[e].filter((x) => !used[x] || x === c).length >= 2) && (!p.num[d] || p.num[d] === k + 1)) {
      used[d] = true; go(d, p.num[d] || k, len + 1); used[d] = false;
    }
  };
  const s = p.num.indexOf(1); used[s] = true; go(s, 1, 1);
  return found;
}

module.exports = {
  check: async function (page, h) {
    const ok = (c, name, d) => h.ok(c, 'trail: ' + name, d);
    /* ---- the trails ---- */
    const r = await page.evaluate(() => {
      const C = window.TrailCore, out = { bad: [], small: [], slow: 0 };
      for (let k = 1; k <= C.LEVELS; k++) {
        const t = performance.now(), p = C.build(C.parse('j:' + k)); out.slow = Math.max(out.slow, performance.now() - t);
        if (!C.solved(p, p.answer) || p.num[p.answer[0]] !== 1 || p.num[p.answer[p.n * p.n - 1]] !== p.last) out.bad.push(k);
        if (p.n <= 6) out.small.push({ n: p.n, num: p.num, walls: p.walls, last: p.last });
      }
      const d = C.build(C.parse('d:2027-01-01:1'));
      out.pin = [C.build(C.parse('j:1')), d, C.build(C.parse('f:7m:K7MPQ2'))].map((p) => p.num.join('') + '|' + p.walls.join());
      out.same = C.build(C.parse('d:2027-01-01:1')).walls.join() === d.walls.join() && C.build(C.parse('d:2027-01-02:1')).num.join() !== d.num.join();
      out.few = [8, 9, 10].map((n) => { const mean = (d) => [1, 2, 3, 4].reduce((t, i) => t + C.make(n, d, 'FEW' + i).last, 0) / 4; return [mean('e'), mean('x')]; });
      return out;
    });
    ok(r.few.every((f) => f[1] * 2 < f[0] && f[1] <= 11), 'Expert gives fewer than half the numbers Easy does, on the big boards too', JSON.stringify(r.few));
    ok(!r.bad.length, 'all 150 levels are solved by their own answer', r.bad.join());
    const many = r.small.filter((p) => answers(p) !== 1).length;
    ok(r.small.length > 50 && !many, 'a second solver finds exactly one answer to each of the ' + r.small.length + ' levels up to 6×6', String(many));
    ok(r.slow < 1500, 'no level takes long to make', Math.round(r.slow) + ' ms');
    ok(r.same, 'a date always makes the same trail, and the next day another');
    ok(r.pin[2].split('|')[1] === '22-29,13-20,30-37,25-32,10-11,2-9', 'a shared code still makes the trail it always made', r.pin[2]);

    /* ---- the records ---- */
    const l = await page.evaluate(() => {
      const C = window.TrailCore, day = (i) => C.dayFrom(C.dayNo('2027-03-01') + i), out = {};
      const p = C.blank(), play = (i) => C.record(p, C.parse('d:' + day(i) + ':0'), { hints: 0, back: 0, secs: 20 }, day(i));
      for (let i = 0; i < 5; i++) play(i);
      const s = (i) => { const k = C.streak(p, day(i)); return k.now + '/' + k.rest; };
      out.streak = [s(4), s(5), s(6), s(7)].join(' ');
      play(6); out.after = s(6);
      C.record(p, C.parse('d:' + day(2) + ':1'), { hints: 0, back: 0, secs: 20 }, day(6)); out.late = s(6);
      const clean = C.clean(p);
      out.twice = JSON.stringify(C.merge(p, p)) === JSON.stringify(clean);
      out.round = JSON.stringify(C.unpack(C.pack(p, 'now')).progress) === JSON.stringify(clean);
      const a = C.blank(), b = C.blank(), L = C.parse('j:3');
      C.record(a, L, { hints: 1, back: 0, secs: 10 }, day(0)); C.record(b, L, { hints: 0, back: 0, secs: 40 }, day(1));
      const m = C.merge(a, b); out.merge = m.j[3].slice(0, 2).join() + ' ' + m.days.length;
      const again = C.record(b, L, { hints: 0, back: 0, secs: 40 }, day(1)); out.again = again.points;
      out.errors = ['', 'x', '{}', '{"app":"other","progress":{}}', '{"app":"1234tools-number-trail","v":9,"progress":{}}'].map((t) => { try { C.unpack(t); return 'taken'; } catch (e) { return /[.]$/.test(e.message) ? 'ok' : e.message; } }).join();
      const evil = C.clean({ j: { 1: [99, -5, 1e12], 151: [3], x: [3] }, d: { '2027-02-30': { s: [3] }, '1999-01-01': { s: [3] } }, free: 'a', days: ['<b>', '2027-01-01'], c: { solves: 'z' }, b: { first: '<img>' }, junk: 1 });
      out.evil = JSON.stringify([evil.j, evil.d, evil.days, evil.free, evil.b, evil.junk]); out.max = C.maxPoints(4, 'e', false);
      out.slow = C.score({ n: 6, d: 'm', hints: 0, back: 0, secs: 9999 }).stars + '' + C.score({ n: 6, d: 'm', hints: 2, back: 0, secs: 5 }).stars + C.score({ n: 6, d: 'm', hints: 2, back: 7, secs: 5 }).stars;
      out.links = [C.readLink('#play=f:7m:K7MPQ2&beat=42'), C.readLink('#play=d:2027-01-01:3'), C.readLink('#play=j:151'), C.readLink('#play=%E0%A4%A')].map((x) => (x ? x.id + '=' + x.beat : '-')).join(' ');
      out.ids = new Set(C.BADGES.map((b) => b.id)).size === C.BADGES.length && C.BADGES.every((b) => b.have(C.blank(), day(0)) < b.need);
      return out;
    });
    ok(l.streak === '5/1 5/1 5/0 0/0', 'five days earn a rest day, one missed day uses it, two end the streak', l.streak);
    ok(l.after === '6/0', 'the streak carries on after a rest day', l.after);
    ok(l.late === '6/0', 'an older day played late does not change the streak', l.late);
    ok(l.twice, 'merging a save with itself changes nothing');
    ok(l.round, 'a save file comes back as it went');
    ok(l.merge === '3,10 2', 'a merge keeps the best stars, the best time and both days', l.merge);
    ok(l.again === 0, 'the same level again pays nothing new', String(l.again));
    ok(l.errors === 'ok,ok,ok,ok,ok', 'a file that is not a save is refused in plain words', l.errors);
    ok(l.evil === '[{"1":[3,0,' + l.max + ']},{},["2027-01-01"],0,{},null]', 'an altered save is cut back to what the game allows', l.evil);
    ok(l.slow === '321', 'stars: finishing, no hints, clean; never speed', l.slow);
    ok(l.links === 'f:7m:K7MPQ2=42 - - -', 'a link opens a real trail or nothing', l.links);
    ok(l.ids, 'badges have their own ids and none is given away');

    /* ---- the page ---- */
    const dismiss = () => page.evaluate(() => { const b = document.querySelector('.cc .cc-no, .cc button'); if (b) b.click(); });
    const load = async (hash) => { await page.goto('about:blank'); await page.goto(h.BASE + '/games/number-trail/' + (hash || ''), { waitUntil: 'load' }); await dismiss(); };
    const fresh = async (hash) => { await page.evaluate((k) => localStorage.removeItem(k), KEY); await load(hash); await page.evaluate((k) => localStorage.removeItem(k), KEY); await load(hash); };
    const click = (t) => page.evaluate((t, q) => { const b = Array.from(document.querySelectorAll(q + '.tool-io button')).find((x) => x.offsetParent !== null && !x.disabled && x.textContent.trim().indexOf(t) === 0); if (b) b.click(); return !!b; }, t, Q);
    const st = () => page.evaluate((q) => { const s = document.querySelector(q.trim()).__trail.state(); return s && { id: s.what.id, n: s.puz.n, trail: s.trail, answer: s.puz.answer, done: s.done, hints: s.hints, back: s.back, beat: s.beat, walls: s.puz.walls, num: s.puz.num }; }, Q);
    const text = (sel) => page.evaluate((s) => { const n = document.querySelector(s); return n ? n.innerText : ''; }, Q + sel);
    const keysFor = (s, from) => s.answer.slice(from).map((c, i) => ({ [1]: 'ArrowRight', [-1]: 'ArrowLeft', [s.n]: 'ArrowDown', [-s.n]: 'ArrowUp' })[c - s.answer[from + i - 1]]);
    const points = async (cells) => page.evaluate((cells, q) => { document.querySelector(q + '.nt-board').scrollIntoView({ block: 'center', behavior: 'instant' }); const r = document.querySelector(q + '.nt-board svg').getBoundingClientRect(), n = document.querySelector(q.trim()).__trail.state().puz.n, u = r.width / (n * 20 + 3); return cells.map((c) => [r.left + u * (1.5 + (c % n) * 20 + 10), r.top + u * (1.5 + Math.floor(c / n) * 20 + 10)]); }, cells, Q);

    await fresh();
    let s = await st();
    ok(/^d:\d{4}-\d\d-\d\d:0$/.test(s.id) && s.trail.length === 1, 'a first visit opens today’s first trail', s.id);
    const stage = await h.openStage(SLUG);
    await page.bringToFront(); /* Chrome holds the mouse back for seconds in a tab that is behind another */
    await h.sleep(250);

    /* the whole width: the category panel is put away until asked for */
    const panelOut = () => page.evaluate(() => { const r = document.getElementById('sidebar').getBoundingClientRect(); return r.right > 1; });
    const wide = await page.evaluate(() => document.querySelector('[data-tool]').getBoundingClientRect().width);
    ok(!(await panelOut()) && wide > 1050, 'the left panel is hidden and the game has the whole width', String(wide));
    await page.click('#sidebarOpen'); await h.sleep(400); const shown = await panelOut();
    await page.click('#sidebarClose'); await h.sleep(400);
    ok(shown && !(await panelOut()), 'its button opens it and its close button puts it away');
    await click('Full screen'); await h.sleep(200);
    const full = await page.evaluate((q) => { const r = document.querySelector(q + '.tool-io').getBoundingClientRect(), b = document.querySelector(q + '.nt-acts').getBoundingClientRect(); const t = document.querySelector(q + '.nt-tabs'); return [r.top, r.left, r.width >= innerWidth - 20, b.bottom <= innerHeight, t.clientHeight >= 44 && t.scrollHeight <= t.clientHeight + 1].join(); }, Q);
    await page.keyboard.press('Escape'); await h.sleep(300);
    ok(full === '0,0,true,true,true' && !(await page.$(Q + '.nt-full')), 'Full screen fills the window with the board and its buttons in view; Esc leaves it', full);
    /* the browser says the page can be installed: nothing may come up over a trail in play */
    await page.evaluate(() => { const e = new Event('beforeinstallprompt'); e.prompt = () => {}; e.userChoice = new Promise(() => {}); window.dispatchEvent(e); document.dispatchEvent(new Event('mvr:tool-used')); });
    await h.sleep(1400);
    ok(!(await page.$('.install-bar')) && !!(await page.$('.install-panel')), 'no install card over a trail in play; the Install panel is in the page');

    /* drawn with the mouse, in a few long fast moves */
    let at = await points(s.answer);
    await page.mouse.move(at[0][0], at[0][1]); await page.mouse.down();
    for (let i = 1; i < 9; i++) await page.mouse.move(at[i][0], at[i][1]);
    await page.mouse.move(at[7][0], at[7][1]); await page.mouse.up();
    s = await st();
    ok(s.trail.join() === s.answer.slice(0, 8).join() && s.back === 1, 'a drag draws the trail, and dragging back takes a cell back', s.trail.join() + ' back ' + s.back);
    await h.sleep(400);
    ok(/8 of 25 cells/.test(await stage.evaluate(() => document.querySelector('.game-stage-body').innerText)), 'the TV follows the trail');
    await load(); s = await st();
    ok(s.trail.length === 8, 'a refresh keeps an unfinished trail', String(s.trail.length));
    await click('Clear'); const cut = (await st()).trail.length; await click('Undo');
    ok(cut === 1 && (await st()).trail.length === 8 && (await st()).back === 1, 'Undo brings a cleared trail back');
    at = await points([s.answer[3]]); await page.mouse.click(at[0][0], at[0][1]);
    ok((await st()).trail.length === 4, 'a tap on the trail cuts back to it');

    /* and with the keyboard */
    await page.focus(Q + '.nt-board');
    for (const k of keysFor(s, 4)) await page.keyboard.press(k);
    await h.sleep(150); s = await st();
    ok(s.done && /★★★/.test(await text('.nt-win')), 'the arrow keys finish it: three stars', (await text('.nt-win')).slice(0, 120));
    ok(/First Steps/.test(await text('.nt-news')) && /1-day streak/.test(await text('.nt-side')), 'the first finish gives its badge and starts the streak');
    await page.evaluate(() => { const e = new Event('beforeinstallprompt'); e.prompt = () => {}; e.userChoice = new Promise(() => {}); window.dispatchEvent(e); });
    await page.waitForSelector('.install-bar.is-up', { timeout: 4000 }).catch(() => {}); await h.sleep(400);
    const card = await page.evaluate(() => { const c = document.querySelector('.install-bar'), x = c && c.querySelector('.install-close'); if (!x) return 'no card'; const r = c.getBoundingClientRect(), b = x.getBoundingClientRect(), locked = getComputedStyle(document.body).overflow; x.click(); return [r.height * r.width < innerWidth * innerHeight * 0.1, b.width >= 44 && b.height >= 44, locked !== 'hidden'].join(); });
    await h.sleep(500);
    ok(card === 'true,true,true' && !(await page.$('.install-bar')), 'after a trail the install card is small, leaves the page free and closes with its button', card);
    await page.evaluate(() => document.dispatchEvent(new Event('mvr:install-ok'))); await h.sleep(1400);
    ok(!(await page.$('.install-bar')), 'once closed it stays away');
    /* on a phone: nothing may lie over its buttons, the site's Find button included */
    const forget = (pg) => pg.evaluate(() => Object.keys(localStorage).filter((k) => k.indexOf('mvr-install-dismissed:') === 0).forEach((k) => localStorage.removeItem(k)));
    await forget(page);
    const phone = await h.open('/games/number-trail/', 390);
    await phone.evaluate(() => { const e = new Event('beforeinstallprompt'); e.prompt = () => {}; e.userChoice = new Promise(() => {}); window.dispatchEvent(e); document.documentElement.removeAttribute('data-install-hold'); document.dispatchEvent(new Event('mvr:install-ok')); });
    await phone.waitForSelector('.install-bar.is-up', { timeout: 4000 }).catch(() => {}); await h.sleep(500);
    const reach = await phone.evaluate(() => { const c = document.querySelector('.install-bar'); if (!c) return 'no card'; const free = (n) => { const r = n.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!at && n.contains(at); }; return [free(c.querySelector('.install-close')), free(c.querySelector('.btn-primary')), c.getBoundingClientRect().height <= 90].join(); });
    const spotX = await phone.evaluate(() => { const x = document.querySelector('.install-close'); if (!x) return [1, 1]; const r = x.getBoundingClientRect(); return [r.left + 22, r.top + 22]; });
    await phone.touchscreen.tap(spotX[0], spotX[1]); await h.sleep(500);
    ok(reach === 'true,true,true' && !(await phone.$('.install-bar')), 'on a phone the install card is one slim row and a tap on its close button closes it', reach);
    await phone.close(); await page.bringToFront();
    await page.evaluate(() => Object.keys(localStorage).filter((k) => k.indexOf('mvr-install-dismissed:') === 0).forEach((k) => localStorage.removeItem(k)));
    await stage.close();
    await click('Share');
    const links = await page.evaluate((q) => Array.from(document.querySelectorAll(q + '.nt-sharerow a')).map((a) => a.href), Q);
    ok(links.length === 6 && links.slice(0, 5).every((u) => /%23play%3Dd/.test(u) && /beat/.test(u)), 'six share links carry the trail and the time', links[0]);
    await page.evaluate((q) => { const c = document.querySelector(q + '.nt-share input'); c.click(); }, Q);
    ok(await page.evaluate((q) => Array.from(document.querySelectorAll(q + '.nt-sharerow a')).every((a) => !/beat/.test(a.href)) && !/\d:\d\d/.test(document.querySelector(q + '.nt-sharetext').textContent), Q), 'without the tick the time is left out');

    /* walls, order and the last number */
    const rules = await page.evaluate(() => {
      const C = window.TrailCore, z = { n: 3, num: [1, 0, 2, 0, 0, 0, 0, 0, 3], walls: ['0-3'], last: 3 };
      return [C.blocked(z, [0], 3), C.blocked(z, [0], 4), C.blocked(z, [0, 1], 0), C.blocked({ n: 3, num: [1, 3, 2, 0, 0, 0, 0, 0, 0], walls: [], last: 3 }, [0], 1), C.blocked(z, [0, 1, 2, 5], 8), C.blocked(z, [0], 1)].join();
    });
    ok(rules === 'wall,far,used,order,early,', 'walls, order, and the last number kept for the last cell', rules);

    /* a friend's link, a wrong turn and a hint */
    await load('#play=f:5e:ABC234&beat=3600'); s = await st();
    ok(s.id === 'f:5e:ABC234' && s.beat === 3600 && /Their time: 60:00/.test(await text('.nt-banner')), 'a friend’s link opens their trail with their time');
    await click('Hint'); s = await st();
    ok(s.trail.length === 2 && s.trail[1] === s.answer[1] && s.hints === 1, 'a hint adds a right step');
    await page.focus(Q + '.nt-board');
    for (const k of keysFor(s, 2)) await page.keyboard.press(k);
    await h.sleep(100);
    ok(/★★☆/.test(await text('.nt-win')) && /You beat your friend/.test(await text('.nt-beat')), 'a hint costs one star; the friend’s time is beaten');

    /* journey, looks, save and load */
    await click('Journey');
    const lv = await page.evaluate((q) => Array.from(document.querySelectorAll(q + '.nt-level')).map((b) => (b.disabled ? 0 : 1)).join(''), Q);
    ok(lv === '111000000000000' && (await st()).id === 'j:1', 'a new journey opens on level 1 with three levels open', lv);
    await click('My trail');
    const before = await page.evaluate((q) => JSON.stringify(document.querySelector(q.trim()).__trail.progress()), Q);
    const file = await page.evaluate((q) => { const C = window.TrailCore; return C.pack(document.querySelector(q.trim()).__trail.progress(), '2027-01-01T10:00:00Z'); }, Q);
    page.once('dialog', (d) => d.accept());
    await click('Delete my progress'); await h.sleep(100);
    ok(/^0 points/m.test(await text('.nt-me')), 'Delete my progress empties it');
    const tmp = require('path').join(require('os').tmpdir(), 'number-trail-test-' + process.pid + '.json');
    fs.writeFileSync(tmp, file);
    const input = await page.$(Q + 'input[type="file"]'); await input.uploadFile(tmp); await h.sleep(250);
    ok(/This save from .* has level/.test(await text('.nt-ask')), 'a chosen file says what is in it first', await text('.nt-ask'));
    await click('Merge with mine'); await h.sleep(100); fs.unlinkSync(tmp);
    ok((await page.evaluate((q) => JSON.stringify(document.querySelector(q.trim()).__trail.progress()), Q)) === before, 'loading the file brings everything back');
    await load();
    ok((await page.evaluate((q) => JSON.stringify(document.querySelector(q.trim()).__trail.progress()), Q)) === before, 'and a refresh keeps it');

    /* Beat the clock */
    await click('Beat the clock'); await click('Start'); await h.sleep(60); s = await st();
    ok(s.n === 4 && /^(1:00|0:59)$/.test(await text('.nt-time')), 'a run starts on 4×4 with a minute', await text('.nt-time'));
    await page.focus(Q + '.nt-board');
    for (const k of keysFor(s, 1)) await page.keyboard.press(k);
    await h.sleep(300);
    ok(/^1:0[4-8]$/.test(await text('.nt-time')) && /1 trail finished/.test(await text('.nt-msg')), 'a finished trail puts eight seconds back', await text('.nt-time') + ' ' + await text('.nt-msg'));
    for (let i = 0; i < 7; i++) await click('Skip');
    await h.sleep(100);
    ok(/1 trail finished/.test(await text('.nt-win')), 'a run ends at zero and is counted', await text('.nt-win'));

    /* the break reminder speaks between trails only; printing; calm mode */
    await click('Free play'); await page.evaluate((q) => document.querySelector(q.trim()).__trail.addPlayed(21 * 60000), Q); s = await st();
    await page.focus(Q + '.nt-board');
    const quietSoFar = !(await text('.nt-break'));
    for (const k of keysFor(s, 1)) await page.keyboard.press(k);
    await h.sleep(100);
    ok(quietSoFar && /You have been playing for 21 minutes/.test(await text('.nt-break')), 'the break reminder waits for the end of a trail', await text('.nt-break'));
    const pr = await page.evaluate((q) => {
      document.querySelector(q.trim()).__trail.sheets(4, 8);
      const sh = Array.from(document.querySelectorAll('body > .nt-print .tt-sheet')).map((x) => x.querySelectorAll('svg').length + '/' + x.querySelectorAll('.nt-line').length).join(' ');
      const tall = Math.max.apply(null, Array.from(document.querySelectorAll('.nt-print .tt-sheet')).map((x) => parseFloat(x.style.height)));
      window.dispatchEvent(new Event('afterprint')); if (tall > 259) return 'sheet ' + tall + ' mm: too tall for US Letter'; return sh + ' ' + document.querySelectorAll('.nt-print').length;
    }, Q);
    ok(pr === '4/0 4/0 8/8 0', 'eight trails print on two sheets, then the answers', pr);
    await page.evaluate((k) => localStorage.removeItem(k), KEY);
  },
  landings: {
    'daily-number-puzzle': async (page, h) => {
      /* the checks above left finished trails behind: start as a new visitor (a page saves as it closes, so clear from a page without the game) */
      await page.goto(h.BASE + '/about/', { waitUntil: 'load' });
      await page.evaluate((k) => localStorage.removeItem(k), KEY); await page.goto(h.BASE + '/games/daily-number-puzzle/', { waitUntil: 'load' });
      const r = await page.evaluate(() => document.querySelectorAll('.nt-pick').length + ' ' + document.querySelector('.nt-title').textContent);
      h.ok(/^3 Stroll · 5×5 · Today$/.test(r), 'trail landing: daily opens on today’s three', r);
    },
    'number-path-puzzles-for-kids': async (page, h) => {
      const r = await page.evaluate(() => document.querySelector('.nt-title').textContent + '|' + document.querySelector('.nt-time').textContent);
      h.ok(r === '4×4 Easy|', 'trail landing: kids opens on 4×4 with no clock', r);
    },
    'printable-number-path-puzzles': async (page, h) => {
      const r = await page.evaluate(() => { const b = document.querySelector('.nt-print-b'); return !!b && b.offsetParent !== null; });
      h.ok(r, 'trail landing: printable opens with Print in view');
    },
    'hard-number-path-puzzles': async (page, h) => {
      const r = await page.evaluate(() => document.querySelector('.nt-title').textContent);
      h.ok(r === '8×8 Expert', 'trail landing: hard opens on 8×8 Expert', r);
    }
  }
};
