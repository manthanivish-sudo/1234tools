/* node build/tests/arch/text-to-diagram.js --base http://127.0.0.1:8801/arch-dev/ */
'use strict';
const common = require('./text-common.js');
common('text-to-diagram', async (T) => {
  const text = 'title: Test\nCustomer -> Web shop: orders\nWeb shop -> Paid?\nPaid? -> Warehouse: Yes\nPaid? -> Customer: No\n[Cloud]\n  Web shop\n  Orders database\nWeb shop -> Orders database';
  await common.both(T, { kind: 't', heads: ['', 'flowchart LR\nA[One]'], text, marks: 9, bad: ['A -> B\nC -> \nB -> A', 2], click: 4 });
  const p = await T.open(); await T.type(p, text); const go = (f, ...a) => T.run(p, f, ...a);
  for (const d of ['TB', 'RL', 'BT', 'LR']) { await p.select('[data-key=dir]', d); T.ok(await go((t, q) => { const n = (x) => t.read.doc.nodes.find((k) => k.text === x), a = n('Customer'), b = n('Warehouse'); return { LR: a.x < b.x, RL: a.x > b.x, TB: a.y < b.y, BT: a.y > b.y }[q]; }, d), 'direction ' + d); }
  T.ok(await go((t) => t.read.doc.nodes.some((n) => n.shape === 'actor' || n.icon)), 'icons suggested'); await p.click('[data-key=icons]'); T.ok(await go((t) => t.read.doc.nodes.every((n) => !n.icon && n.shape !== 'actor')), 'icons off');
  await p.select('[data-key=route]', 'curve'); T.ok(await go((t) => t.read.doc.edges.every((e) => e.route === 'curve')), 'curves'); await p.select('[data-key=flow]', 'pulse'); T.ok(await go((t) => t.read.doc.edges.every((e) => e.flow === 'pulse')), 'what moves');
  await T.type(p, 'flowchart LR\nA[One] -->|go| B{Two?}'); T.ok(await go((t) => t.read.mermaid) && await p.evaluate(() => Array.from(document.querySelectorAll('.at-chip')).some((x) => x.textContent === 'Subgraph')), 'Mermaid text brings Mermaid snippets');
  await p.setRequestInterception(true); let went = ''; p.on('request', (r) => { if (/architecture\/diagram-studio\/$/.test(r.url())) { went = r.url(); r.respond({ status: 200, contentType: 'text/html', body: '<title>studio</title><link rel=icon href=data:,>' }); } else r.continue(); });
  await T.press(p, 'Open in Diagram Studio'); await T.wait(1200); const doc = await p.evaluate(() => JSON.parse(localStorage.getItem('1234tools-arch-handoff-v1'))).catch(() => null); T.ok(/\/architecture\/diagram-studio\/$/.test(went), 'goes to the studio', went); T.ok(doc && doc.nodes.length === 2 && doc.steps.length > 0, 'with the diagram');
});
