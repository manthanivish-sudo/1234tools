/**
 * Animated Sequence Diagram Maker — the spec build-architecture.js reads.
 */
(function () {
  window.ARCH_TOOLS = window.ARCH_TOOLS || {};
  window.ARCH_TOOLS['sequence-diagram'] = {
    order: 20,
    title: 'Animated Sequence Diagram Maker',
    pageTitle: 'Sequence Diagram Maker Online — Export GIF or MP4 | 1234Tools',
    description: 'Type a sequence diagram and watch the messages play in order, then save it as a GIF, MP4, SVG or PNG. Free, no sign-up, nothing uploaded. Reads Mermaid and sequencediagram.org style text.',
    keywords: ['sequence diagram maker online', 'sequence diagram to gif', 'animated sequence diagram', 'mermaid sequence diagram to gif', 'mermaid to mp4', 'sequence diagram generator from text', 'uml sequence diagram', 'free sequence diagram tool no sign up'],
    glyph: 'i-arch-sequence',
    glyphSvg: '<symbol id="i-arch-sequence" viewBox="0 0 24 24">\n  <rect x="3" y="3" width="6" height="4" rx="1"/>\n  <rect x="15" y="3" width="6" height="4" rx="1"/>\n  <path d="M6 7v14M18 7v14" class="thin"/>\n  <path d="M6 11h12M15 8.8l3 2.2-3 2.2M18 17H6M9 14.8L6 17l3 2.2"/>\n</symbol>',
    scripts: ['/engine/aiimg-core.js', '/engine/arch-core.js', '/engine/arch-layout.js', '/engine/arch-parse.js', '/engine/arch-sequence.js', '/engine/arch-templates.js', '/engine/arch-export.js', '/engine/arch-impact.js', '/engine/arch-text-shell.js', '/engine/arch-sequence-diagram.js'],
    privacy: 'Your text is not uploaded. The diagram is drawn, animated and exported in this tab, and the text is saved in this browser so that you can come back to it. There is no account and no watermark.',
    how: [
      'Type one message a line, for example Customer->Shop: Place order, or start from a template.',
      'Name the participants in the order you want them, and add notes and blocks such as alt and loop where the flow splits.',
      'Play the diagram: the messages arrive one after another.',
      'Export a GIF or an MP4 to share it, a PowerPoint file for a deck, or an SVG or PNG for a document.'
    ],
    uses: [
      ['API and integration design', 'Show the calls between services in the order they happen, failures included.'],
      ['Sign-in and payment flows', 'Walk a reviewer through who sends what, and when.'],
      ['Requirements', 'A use case told as messages, with the alternative path in an alt block.'],
      ['Teaching and onboarding', 'A protocol that plays itself in a lesson or a wiki page.']
    ],
    tips: [
      'Use Full screen for a wide diagram.',
      'Keep message labels short. Put the detail in a note beside the step.',
      'Five or six participants stay readable on a slide; split a longer story in two.',
      'To show what a release changes, end a line with a status: participant Payments #modifying, or A->B: text #introducing. A key is added to the picture.',
      'Declare the participants first if the order on screen matters.',
      'The text is the diagram: keep a copy in your repository and paste it back to edit it.'
    ],
    limits: [
      'Reads the common parts of Mermaid sequence diagrams and of sequencediagram.org syntax, not every feature of either. A line it cannot read is listed with its number.',
      'One person at a time: there is no live collaboration and no server copy.',
      'This browser keeps one diagram at a time; save a copy of the text of anything you want to keep.',
      'PlantUML is not supported.',
      'Export shapes: the diagram’s own, widescreen 16:9, square, 4:5 or vertical 9:16.',
      'MP4 videos have no sound. Where a browser cannot encode H.264 on the device, the video is recorded as it plays, which takes as long as the film and may give WebM.'
    ],
    support: {
      head: ['Export', 'Where it works'],
      rows: [
        ['PNG, SVG, animated SVG, GIF', 'Current Chrome, Edge, Safari and Firefox'],
        ['PowerPoint, ZIP of PNGs, your text', 'Current Chrome, Edge, Safari and Firefox'],
        ['MP4 video', 'Encoded on the device in Chrome, Edge and Safari 16.4 and later. Where a browser cannot, it records the animation in real time, as MP4 or WebM, and says which']
      ]
    },
    faq: [
      { q: 'How do I turn a sequence diagram into a GIF?', a: 'Type or paste the diagram, press play to check the order, then choose GIF in the export panel. Each message appears in turn.' },
      { q: 'Can I paste Mermaid?', a: 'Yes, Mermaid sequenceDiagram text for the common statements: participants, messages, notes and blocks. Anything it cannot read is listed by line.' },
      { q: 'Can I paste text written for sequencediagram.org?', a: 'Yes for the common statements. That language has many styling and layout options, and not all of them are read here.' },
      { q: 'Do I need an account?', a: 'No. There is no sign-in, and no watermark is added.' },
      { q: 'Is my diagram sent anywhere?', a: 'No. The text is parsed and drawn by your browser and saved there only. A share link holds the diagram in the address itself, so anyone you give it to can read it.' },
      { q: 'Can I get a video instead of a GIF?', a: 'Yes, MP4, where the browser can encode H.264. It is usually smaller than a GIF and keeps every colour.' }
    ],
    related: ['/architecture/diagram-studio/', '/architecture/text-to-diagram/', '/developer/markdown-preview/', '/developer/json-formatter/']
  };
})();
