/**
 * Animated Sequence Diagram Maker: messages typed one a line, drawn and
 * played in order. The page is engine/arch-text-shell.js; the reading and
 * the drawing are arch-parse.js and arch-sequence.js.
 */
(function () {
  'use strict';
  const K = window.ArchKit, A = window.AIImg;
  const SAMPLE = 'title Checkout, from basket to confirmation\n\nactor Customer\nparticipant "Web shop" as Shop\nparticipant Payments\nparticipant Bank\n\nCustomer->Shop: Pay now\nactivate Shop\nShop->Payments: Take payment\nactivate Payments\nPayments->Bank: Authorise the card\nBank-->Payments: Approved\nPayments-->Shop: Paid\ndeactivate Payments\nShop-->Customer: Order confirmed\ndeactivate Shop\n';

  const INSERTS = [
    ['Message', '«Customer»->Shop: Place order', 'A solid arrow: a call or a request'],
    ['Reply', '«Shop»-->Customer: Order confirmed', 'A dashed arrow: an answer'],
    ['Participant', 'participant "«Order service»" as Orders', 'Name a participant and give it a short name to type'],
    ['Note', 'note over «Customer»: What to know here', 'A note over a participant'],
    ['Alt', 'alt «payment approved»\n  Bank-->Shop: Approved\nelse declined\n  Bank-->Shop: Declined\nend', 'Two ways it can go'],
    ['Loop', 'loop «every minute»\n  Shop->Bank: Any news?\nend', 'Something that repeats'],
    ['Optional', 'opt «if the customer asks»\n  Shop->Customer: Printed receipt\nend', 'Something that may happen'],
    ['Divider', '== «Next day» ==', 'A line across the diagram'],
    ['Busy bar', 'activate «Shop»\ndeactivate Shop', 'Show when a participant is working'],
    ['Status', 'participant «Payments» #modifying', 'Colour a participant or a message by what is changing']
  ];
  const CHEATS = [
    ['Messages', [['A->B: text', 'Message'], ['A-->B: text', 'Reply, dashed'], ['A->>B: text', 'Open arrowhead: do not wait'], ['A<->B: text', 'Both ways'], ['A->A: text', 'Something A does itself'], ['A->xB: text', 'Lost on the way'], ['A->*B: text', 'B starts to exist here'], ['A-[#red]>B: text', 'A coloured arrow'], ['A->B: one\\ntwo', 'Two lines of words']]],
    ['Participants', [['participant Shop', 'In the order you list them'], ['participant "Web shop" as W', 'A long name, a short one to type'], ['actor Customer', 'A person'], ['database Orders', 'Also queue, entity, boundary, control'], ['database Orders #teal', 'With a colour'], ['activate W / deactivate W', 'The bar that shows it is busy'], ['destroy W', 'It ends here']]],
    ['Blocks', [['alt … else … end', 'One way or the other'], ['opt … end', 'Only sometimes'], ['loop … end', 'Again and again'], ['par … and … end', 'At the same time'], ['critical, break, group', 'Work the same way'], ['ref over A,B: text', 'See another diagram']]],
    ['Everything else', [['title My diagram', 'The heading'], ['autonumber', 'Number the messages'], ['note over A,B: text', 'Also “left of A” and “right of A”'], ['== Later ==', 'A divider'], ['# words', 'A comment, not drawn']]],
    ['What is changing', [['participant Payments #modifying', 'The participant'], ['A->B: words #introducing', 'The message'], ['#removing  #config-change  #no-change', 'The other standard ones; “Status colours” sets your own']]],
    ['Mermaid', [['sequenceDiagram', 'As the first line, switches to Mermaid'], ['A->>B: text', 'Arrow'], ['A-->>B: text', 'Dashed arrow'], ['A-)B: text', 'Open arrow'], ['A-xB: text', 'Lost'], ['A->>+B, B-->>-A', 'Start and end the busy bar'], ['participant A as Alice', 'Short name first, unlike above']]]
  ];

  function mount(root) {
    return K.textTool(root, {
      id: 'sequence-diagram', kind: 's', key: '1234tools-arch-sequence-v1', sample: SAMPLE, templates: () => K.SEQ_TEMPLATES || [{ id: 'sample', name: 'Checkout', group: 'Examples', blurb: 'An order and a payment', text: SAMPLE }],
      textLabel: 'Your diagram, one message a line', placeholder: 'Customer->Shop: Place order\nShop-->Customer: Order confirmed', emptyText: 'Type a message such as “Customer->Shop: Place order”, or start from a template.',
      fileName: 'sequence-diagram', exportKind: 'sequence', ext: 'txt', accept: '.txt,.mmd,.mermaid,.md,.puml,.seq,text/plain', inserts: INSERTS, cheats: CHEATS, cheatIntro: 'Two ways to write are understood: the short style used by sequencediagram.org, and Mermaid. You do not have to choose; the first line decides.',
      defaults: { flow: 'packet', numbers: null, subtitle: '' }, shared: ['flow', 'numbers', 'subtitle'],
      statusHint: 'End a line with # and a status: “participant Payments #modifying” colours the participant, “A->B: words #introducing” colours the message.',
      read: (text, S) => K.parseSequence(text, { key: K.keyFrom(S.statuses) }),
      scene: (r, S) => K.sequenceScene(r.model, { theme: S.theme, brand: S.brand, flow: S.flow, secs: S.secs, key: K.keyFrom(S.statuses), numbers: S.numbers === null ? undefined : S.numbers, subtitle: S.subtitle, anim: { mode: S.mode, caption: S.caption, camera: S.camera, enter: 'fade', loop: 6, hold: 1.8 } }),
      marks: (sc) => sc.marks,
      count: (r) => { const m = r.model.events.filter((e) => e.type === 'msg').length, p = r.model.participants.length; return m + (m === 1 ? ' message, ' : ' messages, ') + p + (p === 1 ? ' participant' : ' participants'); },
      tip(sc, r, ui) { return sc.mode !== 'flow' && !ui.S.camera && sc.steps.length > 16 ? ['It is a long one.', 'Zoom in on each step', () => { ui.S.camera = true; }] : null; },
      settings(ui) { return [ui.choose('What moves on the arrows', 'flow', K.FLOWS), ui.words('Line under the title', 'subtitle', 'Optional')]; },
      ticks(ui) { const c = ui.tick('Number the messages', 'numbers'); ui.sync = (sc, r) => { c.input.checked = ui.S.numbers === null ? r.model.autonumber : !!ui.S.numbers; }; return [c]; }
    });
  }
  A.tools['sequence-diagram'] = { mount };
})();
