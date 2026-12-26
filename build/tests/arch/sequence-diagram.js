/* node build/tests/arch/sequence-diagram.js --base http://127.0.0.1:8801/arch-dev/ */
'use strict';
const common = require('./text-common.js');
common('sequence-diagram', async (T) => {
  const text = 'title Test\nactor Ann\nparticipant "Web shop" as W\nAnn->W: Buy\nactivate W\nloop twice\nalt yes\nW->W: Think\nelse no\nW->Bank: Ask\nBank-->W: Fine\nend\nend\nnote over W,Bank: Settled\nW-->Ann: Done\ndeactivate W';
  await common.both(T, { kind: 's', text, marks: 9, bad: ['A->B: x\nnonsense here\nB->A: y', 2], click: 10 });
  const p = await T.open(); await T.type(p, text);
  const s = await T.run(p, (t) => { const sc = t.scene, q = (id) => sc.byId.get(id).box, L = sc.steps.length; return { n: L, titles: sc.steps.map((x) => x.title + '|' + x.text), head: sc.state('head:Ann', 0.01).a, msg0: sc.state('m1', 0.01).a, end: sc.steps.every((x, i) => sc.state('m' + (i + 1), ArchKit.fullMoment(sc)).a === 1), nested: sc.items.filter((i) => i.kind === 'frag' && !i.words).map((i) => i.box) }; });
  T.ok(s.n === 5 && s.titles[0] === 'Buy|Ann → Web shop' && /^Think\|Within Web shop/.test(s.titles[1]), 'one step a message', s.titles); T.ok(s.head === 1 && s.msg0 === 0 && s.end, 'participants stay, messages arrive');
  T.ok(await T.run(p, (t) => { const K = ArchKit, still = K.variant(t.scene, { anim: { mode: 'flow' } }), film = K.variant(t.scene, { anim: { camera: false } }); return still.state('glow:m1', 1).a === 0 && film.state('head:Ann', 0.01).a === 1; }), 'an export plays it the same way');
  const files = await T.run(p, async (t) => { const K = ArchKit, z = K.frameSize(t.scene, 'auto', 500), g = await K.makeGif(t.scene, { size: z, fps: 5, onProgress() {} }), x = await K.makePptx(t.scene, { onProgress() {} }); return [g.blob.size, x.blob.size, x.slides]; }); T.ok(files[0] > 5000 && files[1] > 20000 && files[2] === 6, 'GIF and PowerPoint files are made', files);
  const [o, i] = s.nested; T.ok(i.x > o.x && i.y > o.y && i.x + i.w < o.x + o.w && i.y + i.h < o.y + o.h, 'blocks sit inside each other', s.nested);
  /* no message text wider than the room between its two lifelines, whatever is typed */
  const wide = await T.run(p, (t) => { const K = ArchKit, bad = []; for (let k = 0; k < 40; k++) { let s = 'autonumber\n', r = k * 7 + 1; const rnd = (n) => { r = (r * 16807) % 2147483647; return r % n; }; for (let j = 0; j < 14; j++) s += 'P' + rnd(5) + '->P' + rnd(5) + ': ' + 'some words of any length '.repeat(1 + rnd(3)).slice(0, 5 + rnd(60)) + '\n' + (rnd(4) ? '' : 'note over P' + rnd(5) + ': ' + 'a note '.repeat(1 + rnd(6)) + '\n'); const sc = K.sequenceScene(K.parseSequence(s).model, {}), m = sc.items.filter((x) => x.kind === 'msg' || x.kind === 'note').map((x) => x.box); for (let a = 0; a < m.length; a++) for (let b = a + 1; b < m.length; b++) if (m[a].y < m[b].y + m[b].h - 5 && m[b].y < m[a].y + m[a].h - 5 && m[a].x < m[b].x + m[b].w && m[b].x < m[a].x + m[a].w) bad.push([k, a, b]); } return bad; });
  T.ok(!wide.length, '40 random diagrams: rows never run into each other', wide.slice(0, 5));
  await T.type(p, Array.from({ length: 40 }, (x, i) => 'A->B: message ' + i).join('\n')); T.ok(await T.run(p, (t) => t.scene.dur < 62), 'forty messages stay under about a minute', await T.run(p, (t) => t.scene.dur));
  await p.click('[data-key=numbers]'); T.ok(await T.run(p, (t) => t.S.numbers === true), 'numbers can be switched on');
  await T.type(p, 'sequenceDiagram\nAlice->>+Bob: Hi\nBob-->>-Alice: Hello'); T.ok(await T.run(p, (t) => t.read.model.mermaid && t.scene.steps.length === 2), 'reads Mermaid');
});
