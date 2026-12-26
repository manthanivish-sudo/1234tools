/* node build/tests/arch/parse-layout.js : the text parsers and the layout, without a browser. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ENG = path.join(__dirname, '..', '..', '..', 'engine');
const g = { console, Path2D: function () {}, Image: function () {} }; g.window = g;
/* letter widths close enough to Inter's for sizes to be realistic */
g.document = { createElement: () => ({ getContext: () => ({ font: '', measureText(s) { let w = 0; for (const c of s) w += /[ilj.,:;'|!]/.test(c) ? 27 : /[mwMW@]/.test(c) ? 86 : /[A-Z]/.test(c) ? 68 : c === ' ' ? 27 : 56; return { width: w }; } }) }) };
vm.createContext(g);
for (const f of ['arch-core.js', 'arch-layout.js', 'arch-parse.js', 'arch-sequence.js']) if (fs.existsSync(path.join(ENG, f))) vm.runInContext(fs.readFileSync(path.join(ENG, f), 'utf8'), g, { filename: f });
const K = g.ArchKit;
let pass = 0, fail = 0;
const ok = (c, m, more) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (more === undefined ? '' : ' :: ' + JSON.stringify(more).slice(0, 300))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a);
const box = (d, t) => d.nodes.find((n) => n.text === t);
const link = (d, a, b) => d.edges.find((e) => (d.nodes.find((n) => n.id === e.from) || {}).text === a && (d.nodes.find((n) => n.id === e.to) || {}).text === b);

/* ---- layout: nothing overlaps, everything is inside its container ---- */
function faults(d) {
  const by = new Map(d.nodes.map((n) => [n.id, n])), out = [], up = (n) => { const l = []; let p = n.parent; while (p) { l.push(p); p = by.get(p).parent; } return l; };
  const B = new Map(d.nodes.map((n) => [n.id, K.nodeBox(n)]));
  for (let i = 0; i < d.nodes.length; i++) for (let j = i + 1; j < d.nodes.length; j++) {
    const a = d.nodes[i], b = d.nodes[j]; if (up(a).includes(b.id) || up(b).includes(a.id)) continue;
    const p = B.get(a.id), q = B.get(b.id); if (p.x < q.x + q.w - 1 && q.x < p.x + p.w - 1 && p.y < q.y + q.h - 1 && q.y < p.y + p.h - 1) out.push(a.id + '×' + b.id);
  }
  for (const n of d.nodes) if (n.parent) { const o = by.get(n.parent), b = B.get(n.id); if (b.x < o.x - 1 || b.y < o.y - 1 || b.x + b.w > o.x + o.w + 1 || b.y + b.h > o.y + o.h + 1) out.push(n.id + ' outside ' + o.id); }
  if (d.nodes.some((n) => !isFinite(n.x) || !isFinite(n.y))) out.push('NaN');
  return out;
}
let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }, pick = (a) => a[Math.floor(rnd() * a.length)];
function randomDoc(n, m, groups, lanes) {
  const nodes = [], edges = [];
  for (let i = 0; i < groups; i++) nodes.push({ id: 'g' + i, type: 'group', shape: lanes ? lanes : pick(['area', 'zone']), text: 'Group ' + i, parent: !lanes && i && rnd() < 0.4 ? 'g' + Math.floor(rnd() * i) : undefined });
  for (let i = 0; i < n; i++) nodes.push({ id: 'n' + i, shape: pick(['round', 'round', 'diamond', 'cylinder', 'actor', 'icon', 'start', 'circle', 'queue']), text: pick(['Order service', 'API', 'A rather long name for one box', 'Paid?', 'Warehouse management']), sub: rnd() < 0.3 ? 'Java 21' : '', icon: rnd() < 0.5 ? 'server' : undefined, parent: groups && rnd() < (lanes ? 1 : 0.7) ? 'g' + Math.floor(rnd() * groups) : undefined });
  for (let i = 0; i < m; i++) edges.push({ id: 'e' + i, from: 'n' + Math.floor(rnd() * n), to: rnd() < 0.05 && groups && !lanes ? 'g' + Math.floor(rnd() * groups) : 'n' + Math.floor(rnd() * n), text: rnd() < 0.4 ? pick(['Yes', 'places an order', 'OrderPlaced event']) : '' });
  return K.normalise({ dir: 'LR', nodes, edges });
}
let bad = 0, worst = 0, sixty = 0;
for (let i = 0; i < 240; i++) {
  const n = 2 + Math.floor(rnd() * 58), d = randomDoc(n, Math.floor(n * (0.5 + rnd())), i % 3 ? Math.floor(rnd() * 6) : 0, i % 12 === 5 ? 'lane' : i % 12 === 7 ? 'lanev' : ''), t0 = process.hrtime.bigint();
  const r = K.layout(d, { dir: ['LR', 'TB', 'RL', 'BT'][i % 4] }), ms = Number(process.hrtime.bigint() - t0) / 1e6; if (i > 10) worst = Math.max(worst, ms);
  const f = faults(r); if (f.length) { bad++; if (bad < 4) console.log('  graph ' + i, f.slice(0, 5)); }
}
ok(bad === 0, 'layout: 240 random graphs without an overlap', bad);
{ const d = randomDoc(60, 75, 5); let t = 0; for (let i = 0; i < 9; i++) { const t0 = process.hrtime.bigint(); K.layout(d, {}); const ms = Number(process.hrtime.bigint() - t0) / 1e6; t = i ? Math.min(t, ms) : ms; } sixty = t; ok(t < 50, 'layout: 60 boxes in under 50 ms', t); }
{ const d = randomDoc(40, 50, 3); ok(JSON.stringify(K.layout(d, {})) === JSON.stringify(K.layout(d, {})), 'layout: the same every time'); const b = JSON.stringify(d); K.layout(d, {}); ok(JSON.stringify(d) === b, 'layout: leaves the input alone'); }
{ const mid = (n) => n.y + n.h / 2, d = K.layout(K.normalise({ nodes: 'abcdef'.split('').map((id) => ({ id, text: id })), edges: [['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'a'], ['b', 'e'], ['b', 'f']].map((e, i) => ({ id: 'x' + i, from: e[0], to: e[1] })) }), { dir: 'LR' }), n = Object.fromEntries(d.nodes.map((q) => [q.id, q]));
  ok(Math.abs(mid(n.a) - mid(n.b)) < 1.5, 'layout: a chain runs straight', [mid(n.a), mid(n.b)]); ok(n.a.x < n.b.x && n.b.x < n.c.x && n.c.x < n.d.x, 'layout: a loop does not turn the chain round'); }
eq(K.layout(K.normalise({}), {}).nodes, [], 'layout: an empty diagram');

/* ---- Mermaid ---- */
{
  const r = K.parseFlow(`---
title: Orders
---
%%{init: {"theme":"dark"}}%%
flowchart LR
  %% comment
  A[Web shop] -->|places order| B(API gateway)
  B --> C{Paid?}; C -- Yes --> D[(Orders DB)]
  C -. "No, retry" .-> A
  D ==> E([Done]) & F[[Post process]]
  F ---- G((Hub))
  G --x H>Flag] 
  G --o I[/In out/]
  I <--> J{{Hex}}
  subgraph cloud [Private cloud]
    direction TB
    B
    subgraph inner["Data zone"]
      D
    end
  end
  A --> cloud
  K["Quoted [text] (ok)<br/>Java 21"]:::hot --> L
  classDef hot fill:#f9f,stroke:#333
  style L fill:#1d4ed8,color:#fff
  linkStyle 0 stroke:#f00
  click A "https://example.com"`), d = r.doc;
  eq(r.notes, [], 'mermaid: read without a note'); eq(d.title, 'Orders', 'mermaid: front matter title'); eq(d.dir, 'LR', 'mermaid: direction');
  eq(['Web shop', 'API gateway', 'Paid?', 'Orders DB', 'Done', 'Post process', 'Hub', 'Flag', 'In out', 'Hex'].map((t) => (box(d, t) || {}).shape), ['rect', 'round', 'diamond', 'cylinder', 'pill', 'sub', 'circle', 'chevron', 'data', 'hexagon'], 'mermaid: shapes');
  eq(link(d, 'Web shop', 'API gateway').text, 'places order', 'mermaid: |label|'); eq(link(d, 'Paid?', 'Orders DB').text, 'Yes', 'mermaid: inline label'); eq([link(d, 'Paid?', 'Web shop').text, link(d, 'Paid?', 'Web shop').line], ['No, retry', 'dashed'], 'mermaid: dotted with a quoted label');
  ok(link(d, 'Orders DB', 'Done').width > 3 && link(d, 'Orders DB', 'Post process'), 'mermaid: thick, &'); eq([link(d, 'Post process', 'Hub').a1, link(d, 'Hub', 'Flag').a1, link(d, 'Hub', 'In out').a1, link(d, 'In out', 'Hex').a0], ['none', 'cross', 'dot', 'arrow'], 'mermaid: ends');
  eq(box(d, 'API gateway').parent, 'cloud', 'mermaid: in a subgraph'); eq(d.nodes.find((n) => n.id === box(d, 'Orders DB').parent).text, 'Data zone', 'mermaid: nested subgraph'); ok(link(d, 'Web shop', 'Private cloud'), 'mermaid: an arrow to a subgraph');
  eq([box(d, 'Quoted [text] (ok)').sub, box(d, 'L').fill, box(d, 'L').color], ['Java 21', 'solid', '#1d4ed8'], 'mermaid: quotes, <br>, style'); ok(/^#/.test(box(d, 'Quoted [text] (ok)').color), 'mermaid: classDef'); ok(link(d, 'Web shop', 'API gateway').color, 'mermaid: linkStyle');
  eq(faults(d), [], 'mermaid: laid out cleanly'); eq(r.lines[box(d, 'Web shop').id], 7, 'mermaid: line numbers');
}
eq(K.parseFlow('graph TD;A-->B;B-->C;').doc.edges.length, 2, 'mermaid: one line with semicolons');
eq(K.parseFlow('graph TD\nA-->B-->C-->A').doc.dir, 'TB', 'mermaid: TD'); eq(K.parseFlow('flowchart\nmy-node-->other.node').doc.nodes.map((n) => n.text), ['my-node', 'other.node'], 'mermaid: ids with - and .');
eq(K.parseFlow('A[One] --> B[Two]').doc.nodes.map((n) => n.text), ['One', 'Two'], 'mermaid: no header'); eq(K.parseFlow('flowchart TD\nA@{ shape: cyl, label: "Store" } --> B').doc.nodes[0].shape, 'cylinder', 'mermaid: @{ shape }');
{ const r = K.parseFlow('flowchart TD\nA --> \n!!! what\nB --> C\nend'); eq(r.notes.map((n) => n.line), [2, 3, 5], 'mermaid: notes name the line'); ok(link(r.doc, 'B', 'C'), 'mermaid: the rest is still drawn'); }
ok(/sequence/i.test(K.parseFlow('sequenceDiagram\nA->>B: x').notes[0].message), 'flow: names the other tool'); eq(K.parseFlow('flowchart RL\nA-->B').doc.nodes.map((n) => n.x > 50), [true, false], 'mermaid: RL');

/* ---- plain lines ---- */
{
  const r = K.parseFlow('title: Shop\n# a comment\nCustomer -> Web shop: places order: now\nWeb shop (React) -> Payment service, Stock service\nPayment service --> Orders database\nWeb shop <-> Customer\nPaid? => Dispatch\n\n[Cloud]\n  Web shop\n  [Data]\n    Orders database\nLoose box\nA → B → C: end\n"Name -> odd" -> A'), d = r.doc;
  eq(r.notes, [], 'plain: no notes'); eq(d.title, 'Shop', 'plain: title'); eq(link(d, 'Customer', 'Web shop').text, 'places order: now', 'plain: label'); eq(box(d, 'Web shop').sub, 'React', 'plain: (technology)');
  ok(link(d, 'Web shop', 'Payment service') && link(d, 'Web shop', 'Stock service'), 'plain: a list'); eq(link(d, 'Payment service', 'Orders database').line, 'dashed', 'plain: -->'); eq(box(d, 'Paid?').shape, 'diamond', 'plain: a question is a decision');
  eq(d.nodes.find((n) => n.id === box(d, 'Orders database').parent).text, 'Data', 'plain: nested headings'); eq(box(d, 'Loose box').parent, undefined, 'plain: the heading ends'); eq([!!link(d, 'A', 'B'), link(d, 'B', 'C').text], [true, 'end'], 'plain: a chain');
  eq([box(d, 'Customer').shape, box(d, 'Orders database').shape, box(d, 'Payment service').icon], ['actor', 'cylinder', 'card'], 'plain: pictures suggested'); eq(faults(d), [], 'plain: laid out cleanly');
}
ok(!K.parseFlow('Payment service -> X', { icons: false }).doc.nodes[0].icon, 'plain: icons off'); eq(K.parseFlow('[Team]\nAnn\nBob\n\nCarl').doc.nodes.map((n) => !!n.parent), [false, true, true, false], 'plain: members that follow');
eq(K.parseFlow('A -> ').notes.length, 1, 'plain: a loose arrow is a note'); eq(K.parseFlow('A -> B: ' + 'x').doc.edges[0].text, 'x', 'plain: label x');

/* ---- sequence ---- */
{
  const r = K.parseSequence(`title Checkout
participant "Web shop" as W
actor Customer
database Orders #lightblue
autonumber
Customer->W: Pay\\nnow
activate W
W->>Orders: save
Orders-->W: ok
W->W: think
W-->Customer: receipt
deactivate W
== Later ==
note over W,Orders: Shared note
note left of W: L
W->xOrders: lost
W->*"New one": create
alt paid
  W<->Orders: both
  loop 3 times
    Orders->W: again
  end
else not paid
  W-[#red]>Orders: refund
end
opt
Customer->W: x
end
ref over W,Orders: See other
note right of Orders
two
lines
end note
destroy W`), v = r.model.events;
  eq(r.notes, [], 'sequence: no notes'); eq(r.model.participants.map((p) => [p.id, p.name, p.type]), [['W', 'Web shop', 'participant'], ['Customer', 'Customer', 'actor'], ['Orders', 'Orders', 'database'], ['New one', 'New one', 'participant']], 'sequence: participants');
  const M = v.filter((e) => e.type === 'msg'); eq(M.map((e) => e.head), ['arrow', 'open', 'arrow', 'arrow', 'arrow', 'cross', 'arrow', 'arrow', 'arrow', 'arrow', 'arrow'], 'sequence: heads'); eq(M[0].text, 'Pay\nnow', 'sequence: \\n'); ok(M[2].dash && M[6].create && M[7].both && M[9].color, 'sequence: dashed, create, both, colour');
  eq(v.filter((e) => /frag|else|end/.test(e.type)).map((e) => e.type + (e.kind || '')), ['fragalt', 'fragloop', 'end', 'else', 'end', 'fragopt', 'end'], 'sequence: blocks'); eq(v.filter((e) => e.type === 'note').map((e) => e.text), ['Shared note', 'L', 'See other', 'two\nlines'], 'sequence: notes'); ok(r.model.autonumber && r.model.title === 'Checkout', 'sequence: title, numbers');
}
{
  const r = K.parseSequence('sequenceDiagram\n  autonumber\n  %% note\n  box Aqua Front end\n  participant A as Alice\n  actor B\n  end\n  A->>+B: Hi\n  B-->>-A: Yo\n  A-xB: lost\n  A-)B: async\n  B->C: line\n  Note over A,B: hello<br/>there\n  rect rgb(200,220,255)\n  A->>B: in rect\n  end\n  par one\n  A->>B: 1\n  and two\n  A->>B: 2\n  end\n  critical x\n  A->>B: 3\n  option y\n  B->>A: 4\n  end'), v = r.model.events;
  eq(r.notes, [], 'mermaid sequence: no notes'); eq(r.model.participants.map((p) => p.name), ['Alice', 'B', 'C'], 'mermaid sequence: as'); eq(r.model.boxes.map((b) => [b.title, b.ids]), [['Front end', ['A', 'B']]], 'mermaid sequence: box');
  eq(v.filter((e) => e.type === 'msg').slice(0, 5).map((e) => [e.dash, e.head]), [[false, 'arrow'], [true, 'arrow'], [false, 'cross'], [false, 'open'], [false, 'none']], 'mermaid sequence: arrows'); eq(v.filter((e) => /activate/.test(e.type)).map((e) => e.type + e.id), ['activateB', 'deactivateB'], 'mermaid sequence: + and -'); eq(v.find((e) => e.type === 'note').text, 'hello\nthere', 'mermaid sequence: note');
}
{ const r = K.parseSequence('Alice->Bob: hi\nwhat is this\nend\nalt x\nBob->Alice: y'); eq(r.notes.map((n) => n.line), [2, 3, 4], 'sequence: notes name the line'); eq(r.model.events.filter((e) => e.type === 'msg').length, 2, 'sequence: the rest is read'); }
eq(K.parseSequence('e-mail server->Web shop: a').model.participants.map((p) => p.name), ['e-mail server', 'Web shop'], 'sequence: names with - and spaces'); eq(K.parseSequence('A->B: call loop -> x: y').model.events[0].text, 'call loop -> x: y', 'sequence: arrows in the words');

/* ---- never an exception ---- */
{
  const bits = ['A', 'B', '->', '-->', '->>', '[', ']', '(', ')', '{', '}', '"', '|', ':', ' ', '\n', 'end', 'alt', 'subgraph', 'note over', 'x', '&', ';', '==', '-.->', '%%', 'graph TD\n', 'sequenceDiagram\n', '#', '*', 'participant', 'as', 'style A fill:', 'activate', '<', '\\n', '@{', 'é', '→'];
  let threw = 0; for (let i = 0; i < 3000; i++) { let s = ''; for (let k = 0; k < 3 + rnd() * 30; k++) s += pick(bits); for (const f of ['parseFlow', 'parseSequence']) try { const r = K[f](s, { debug: true }); if (f === 'parseSequence' && K.sequenceScene) K.sequenceScene(r.model, {}); } catch (e) { if (threw++ < 3) console.log('  ' + f, JSON.stringify(s), e.stack.split('\n').slice(0, 3).join(' ')); } }
  eq(threw, 0, 'parsers: 6,000 pieces of rubbish, no exception');
  eq([K.parseFlow(null).doc.nodes.length, K.parseSequence(undefined).model.events.length], [0, 0], 'parsers: nothing in, nothing out');
}
console.log('layout: 60 boxes ' + sixty.toFixed(1) + ' ms, worst random graph ' + worst.toFixed(1) + ' ms');
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
