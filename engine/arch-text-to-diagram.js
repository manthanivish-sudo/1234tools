/**
 * Text to Diagram: plain arrows or a Mermaid flowchart in, a laid-out moving
 * diagram out. The page is engine/arch-text-shell.js; the reading and the
 * placing are arch-parse.js and arch-layout.js.
 */
(function () {
  'use strict';
  const K = window.ArchKit, A = window.AIImg;
  const SAMPLE = 'title: Online order\nCustomer -> Web shop: places an order\nWeb shop -> Payment service: card token\nPayment service -> Bank: authorise\nWeb shop -> Orders database: saves\nWeb shop -> Event queue: order placed\nEvent queue -> Warehouse\n\n[Private cloud]\n  Web shop\n  Payment service\n  Orders database\n  Event queue\n';

  const INSERTS = [
    ['Arrow', '«Customer» -> Web shop: places an order', 'One thing leads to another'],
    ['Dashed', '«Web shop» --> Customer: receipt', 'An answer, or something looser'],
    ['Both ways', '«Web shop» <-> Stock service', 'It goes both ways'],
    ['Question', '«Paid?» -> Dispatch: Yes\nPaid? -> Reminder: No', 'A name that ends in ? becomes a decision'],
    ['Container', '[«Private cloud»]\n  Web shop\n  Orders database', 'A box round other boxes'],
    ['Detail', '«Web shop» (React)', 'A second, smaller line in a box'],
    ['Status', '«Web shop» #modifying', 'Colour a box or a line by what is changing']
  ];
  const MERMAID = [
    ['Arrow', '«A»[First step] --> B[Second step]', 'One box leads to another'],
    ['With words', '«A» -->|words| B', 'Words on the arrow'],
    ['Decision', 'C{«Approved?»} -->|Yes| D[Go ahead]\nC -->|No| E[Stop]', 'A question with two ways out'],
    ['Subgraph', 'subgraph «Private cloud»\n  F[Service]\nend', 'A box round other boxes'],
    ['Database', '«G»[(Orders database)]', 'A cylinder'],
    ['Colour', 'style «A» fill:#2457d6,color:#fff', 'Colour one box']
  ];
  const CHEATS = [
    ['Plain words', [['Customer -> Web shop: orders', 'Names may have spaces; the words after the colon go on the line'], ['A --> B', 'Dashed'], ['A <-> B', 'Both ways'], ['A => B', 'Thick'], ['A -> B -> C', 'A chain'], ['A -> B, C, D', 'One to several'], ['Web shop (React)', 'A smaller second line'], ['Paid?', 'A question becomes a decision']]],
    ['Containers and extras', [['[Private cloud]', 'A container; indent the names under it'], ['title: Online order', 'The heading'], ['direction: down', 'Or: across, up, right to left'], ['# words', 'A comment, not drawn'], ['"Name, with a comma"', 'Quotes keep a name whole']]],
    ['What is changing', [['Web shop #modifying', 'On a line of its own: the box'], ['A -> B: words #introducing', 'After an arrow: the line'], ['#removing  #config-change  #no-change', 'The other standard ones; “Status colours” sets your own']]],
    ['Mermaid: boxes', [['flowchart LR', 'First line. LR across, TD down'], ['A[Text]', 'Square box'], ['A(Text)', 'Rounded'], ['A([Text])', 'Pill'], ['A{Text}', 'Decision'], ['A[(Text)]', 'Database'], ['A((Text))', 'Circle'], ['A[[Text]]', 'Sub-process'], ['A{{Text}}', 'Hexagon'], ['A[/Text/]', 'Input or output'], ['A[One<br>Two]', 'A second line']]],
    ['Mermaid: lines', [['A --> B', 'Arrow'], ['A -->|words| B', 'With words; “A -- words --> B” too'], ['A -.-> B', 'Dashed'], ['A ==> B', 'Thick'], ['A --- B', 'No arrowhead'], ['A <--> B', 'Both ways'], ['A --> B & C', 'One to several'], ['A ---> B', 'A longer arrow'], ['subgraph Name … end', 'A container'], ['style A fill:#2457d6', 'Colour; classDef and class work too']]]
  ];

  const shape = (d) => { const b = K.union(d.nodes.map(K.nodeBox)); return b.w / Math.max(1, b.h); };
  function read(text, S) {
    const key = K.keyFrom(S.statuses);
    let r = K.parseFlow(text, { icons: S.icons, dir: S.dir || undefined, key });
    /* nobody said which way, and across would be a ribbon: go down the page */
    if (!S.dir && !r.said && r.doc.nodes.length > 5 && shape(r.doc) > 4.5) { const q = K.parseFlow(text, { icons: S.icons, dir: 'TB', key }); if (Math.abs(Math.log(shape(q.doc) / 1.6)) < Math.abs(Math.log(shape(r.doc) / 1.6))) r = q; }
    const d = r.doc; d.theme = S.theme; d.brand = S.brand; if (S.title) d.title = S.title; if (S.subtitle) d.subtitle = S.subtitle;
    d.anim = Object.assign({}, d.anim, { mode: S.mode, enter: 'rise', caption: S.caption, camera: S.camera, numbers: S.numbers, loop: 6, hold: 1.8 });
    d.edges.forEach((e) => { if (e.flow !== 'none') e.flow = S.flow; if (S.route !== 'ortho') e.route = S.route; });
    d.steps = K.autoSteps(d); if (S.secs) d.steps.forEach((s) => { s.secs = Number(S.secs); }); else if (d.steps.length > 24) d.steps.forEach((s) => { s.secs = K.clamp(54 / d.steps.length, 0.9, 2.5); });
    return r;
  }

  function mount(root) {
    let latest = null;
    const api = K.textTool(root, {
      id: 'text-to-diagram', kind: 't', key: '1234tools-arch-text-v1', sample: SAMPLE, templates: () => K.TEXT_TEMPLATES || [{ id: 'sample', name: 'Online order', group: 'Plain words', blurb: 'Arrows and names', text: SAMPLE }],
      textLabel: 'Your diagram, one arrow a line', placeholder: 'Customer -> Web shop: places an order\nWeb shop -> Orders database', emptyText: 'Type an arrow such as “Customer -> Web shop: places an order”, or start from a template.',
      fileName: 'diagram', exportKind: 'flowchart', ext: 'txt', accept: '.txt,.mmd,.mermaid,.md,text/plain', inserts: INSERTS, altInserts: MERMAID, cheats: CHEATS, cheatIntro: 'Write plain lines, or a Mermaid flowchart: a first line such as “flowchart LR” switches to Mermaid.',
      defaults: { dir: '', icons: true, flow: 'dots', route: 'ortho', numbers: false, title: '', subtitle: '' }, shared: ['dir', 'icons', 'flow', 'route', 'numbers', 'title', 'subtitle'],
      statusHint: 'End a line with # and a status: “Web shop #modifying” colours the box, “A -> B: words #introducing” colours the line.',
      read, scene: (r) => { latest = r; return K.diagramScene(r.doc); }, doc: () => latest.doc,
      marks(sc, r) { return r.doc.nodes.map((n) => ({ line: r.lines[n.id], box: K.nodeBox(n), step: sc.steps.findIndex((s) => s.items.indexOf(n.id) >= 0) })).concat(r.doc.edges.filter((e) => sc.geo.has(e.id)).map((e) => ({ line: r.lines[e.id], box: sc.byId.get(e.id).box, geo: sc.geo.get(e.id), named: !!e.text, step: sc.steps.findIndex((s) => s.items.indexOf(e.id) >= 0) }))).sort((a, b) => (b.geo ? 1 : 0) - (a.geo ? 1 : 0)); },
      tip(sc, r, ui) { const n = r.doc.nodes.length, q = n > 5 ? shape(r.doc) : 1; if (q > 5) return ['It is very wide.', 'Run it down the page', () => { ui.S.dir = 'TB'; }]; if (q < 0.22) return ['It is very tall.', 'Run it across', () => { ui.S.dir = 'LR'; }]; return null; },
      isAlt: (r) => r.mermaid,
      count: (r) => { const n = r.doc.nodes.filter((x) => x.type === 'node').length, e = r.doc.edges.length; return n + (n === 1 ? ' box, ' : ' boxes, ') + e + (e === 1 ? ' connector' : ' connectors'); },
      settings(ui) { return [ui.choose('Direction', 'dir', [['', 'As the text says'], ['LR', 'Left to right'], ['TB', 'Top to bottom'], ['RL', 'Right to left'], ['BT', 'Bottom to top']]), ui.choose('What moves on the lines', 'flow', K.FLOWS), ui.choose('Lines', 'route', [['ortho', 'Right angles'], ['curve', 'Curves'], ['straight', 'Straight']]), ui.words('Title', 'title', 'From the text'), ui.words('Line under the title', 'subtitle', 'Optional')]; },
      ticks: (ui) => [ui.tick('Suggest icons and colours', 'icons'), ui.tick('Number the steps', 'numbers')],
      actions: (ui) => [A.button('Open in Diagram Studio', 'btn-ghost at-btn', () => { if (!latest || !latest.doc.nodes.length) return ui.say('There is nothing to open yet.'); if (K.saveLocal('1234tools-arch-handoff-v1', latest.doc)) location.href = '/architecture/diagram-studio/'; else ui.say('This browser does not allow the page to keep anything, so the diagram cannot be handed over. Export it as an editable file and open that in Diagram Studio.'); })]
    });
    return api;
  }
  A.tools['text-to-diagram'] = { mount };
})();
