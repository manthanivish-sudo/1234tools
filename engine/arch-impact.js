/**
 * Architecture Tools — the key to impacts: what is being removed, modified,
 * introduced or left alone, said in the colours of boxes and lines.
 *
 * The rules and the drawing are in arch-core.js (K.impactKey, K.wear,
 * K.legend). This file keeps the reader's own key in the browser, so that one
 * set of statuses and colours serves every diagram in all three tools, and
 * builds the form that edits it:
 *
 *   K.loadKey(), K.saveKey(key)   the key kept in this browser
 *   K.keyFrom(text)               a key that came with a link, or the kept one
 *   K.keyEditor({ get, set })     the form; set(key) after every change
 */
(function () {
  'use strict';
  const K = window.ArchKit, A = window.AIImg; if (!K || !A) return;
  const STORE = '1234tools-arch-key-v1', el = A.el;

  K.loadKey = () => K.impactKey(K.loadLocal(STORE));
  K.saveKey = (key) => K.saveLocal(STORE, K.impactKey(key));
  K.keyFrom = (text) => { if (typeof text === 'string' && text) { try { return K.impactKey(JSON.parse(text)); } catch (e) { /* not a key: use the kept one */ } } return K.loadKey(); };
  /** Two keys with the same statuses, names and colours? */
  K.sameKey = (a, b) => JSON.stringify(a.items) === JSON.stringify(b.items) && a.title === b.title;

  let forms = 0;
  K.keyEditor = function (o) {
    const root = el('div', 'ak'), id = 'ak' + (++forms); let n = 0;
    const put = (f, redraw) => { const k = K.impactKey(o.get()); f(k); const clean = K.impactKey(k); o.set(clean); if (redraw) draw(); };
    const colour = (item, k, what) => { const i = el('input', 'ak-c'); i.type = 'color'; i.value = item[k]; i.setAttribute('aria-label', what + ' colour for “' + item.name + '”'); i.addEventListener('input', () => put((q) => { q.items.find((x) => x.id === item.id)[k] = i.value; })); return i; };
    const tick = (label, k) => { const l = el('label', 'ak-t'), i = el('input'); i.type = 'checkbox'; i.checked = o.get()[k]; i.addEventListener('change', () => put((q) => { q[k] = i.checked; })); l.append(i, el('span', null, label)); return l; };
    function draw() {
      const key = o.get(); root.replaceChildren();
      root.append(el('p', 'ak-say', 'Name each status once and choose its colours. They are kept in this browser and used in every diagram you make in the three architecture tools. A diagram you save or share carries its own copy.'));
      const table = el('div', 'ak-rows'), hd = el('div', 'ak-row ak-hd'); hd.setAttribute('aria-hidden', 'true'); ['Status', 'Box', 'Line', ''].forEach((t) => hd.append(el('span', null, t))); table.append(hd);
      key.items.forEach((item) => {
        const r = el('div', 'ak-row'), name = el('input', 'ak-n'); name.type = 'text'; name.maxLength = 40; name.value = item.name; name.setAttribute('aria-label', 'Name of the status');
        name.addEventListener('input', () => { if (name.value.trim()) put((q) => { q.items.find((x) => x.id === item.id).name = name.value; }); }); name.addEventListener('blur', () => { if (!name.value.trim()) name.value = o.get().items.find((x) => x.id === item.id).name; });
        const x = A.button('×', 'ak-x', () => put((q) => { q.items = q.items.filter((y) => y.id !== item.id); }, true)); x.setAttribute('aria-label', 'Delete the status “' + item.name + '”'); x.title = 'Delete'; x.disabled = key.items.length < 2;
        r.append(name, colour(item, 'fill', 'Box'), colour(item, 'line', 'Line'), x); table.append(r);
      });
      const add = A.button('Add a status', 'btn-ghost ak-b', () => { put((q) => { let i = q.items.length + 1; const has = (s) => q.items.some((y) => y.name === s); while (has('status ' + i)) i++; q.items.push({ id: 's' + Date.now().toString(36) + (++n), name: 'status ' + i, fill: '#c9b8f0', line: '#7a52c7' }); }, true); const l = root.querySelectorAll('.ak-rows .ak-n'); l[l.length - 1].focus(); l[l.length - 1].select(); }); add.disabled = key.items.length >= 12;
      const std = A.button('Standard colours', 'btn-ghost ak-b', () => put((q) => { q.items = K.impactKey().items; }, true)), bar = el('div', 'ak-bar'); bar.append(add, std);
      const kept = K.loadKey(); if (!K.sameKey(kept, key)) bar.append(A.button('Use my saved key', 'btn-ghost ak-b', () => put((q) => { q.items = kept.items; q.title = kept.title; }, true)));
      const tl = el('label', 'ak-f', 'Heading of the key'), t = el('input', 'ak-n'); t.type = 'text'; t.id = id + '-t'; tl.htmlFor = t.id; t.maxLength = 60; t.value = key.title; t.addEventListener('input', () => put((q) => { q.title = t.value; }));
      const ticks = el('div', 'ak-ticks'); ticks.append(tick('Show the key under the diagram', 'legend'), tick('Write the status in the box, such as «modifying»', 'tags'), tick('List only the statuses in use', 'used')); root.append(table, bar, tl, t, ticks);
    }
    draw(); root.redraw = draw; return root;
  };
})();
