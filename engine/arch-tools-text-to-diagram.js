/**
 * Text to Diagram — the spec build-architecture.js reads.
 */
(function () {
  window.ARCH_TOOLS = window.ARCH_TOOLS || {};
  window.ARCH_TOOLS['text-to-diagram'] = {
    order: 30,
    title: 'Text to Diagram',
    pageTitle: 'Text to Flowchart — Mermaid to GIF & MP4, Free | 1234Tools',
    description: 'Type arrows or paste a Mermaid flowchart and get a laid-out, animated diagram to save as GIF, MP4, SVG or PNG. Free, no sign-up, nothing uploaded. Then open it in the Studio to adjust it by hand.',
    keywords: ['text to flowchart', 'text to diagram', 'mermaid to gif', 'mermaid to mp4', 'mermaid flowchart animated', 'animated flowchart', 'diagram from text', 'flowchart generator no sign up'],
    glyph: 'i-arch-text',
    glyphSvg: '<symbol id="i-arch-text" viewBox="0 0 24 24">\n  <path d="M3 5h8M3 9h6M3 13h8" class="thin"/>\n  <path d="M13 8h3.5a2 2 0 0 1 2 2v4"/>\n  <path d="M16.5 12l2 2.3 2-2.3"/>\n  <rect x="13" y="16" width="8" height="5" rx="1.5"/>\n</symbol>',
    scripts: ['/engine/aiimg-core.js', '/engine/arch-core.js', '/engine/arch-layout.js', '/engine/arch-parse.js', '/engine/arch-sequence.js', '/engine/arch-templates.js', '/engine/arch-export.js', '/engine/arch-impact.js', '/engine/arch-text-shell.js', '/engine/arch-text-to-diagram.js'],
    privacy: 'Your text is not uploaded. It is read, laid out and drawn in this tab, and saved in this browser so that you can come back to it. There is no account and no watermark.',
    how: [
      'Type the flow as arrows, such as Order -> Payment -> Dispatch, or paste a Mermaid flowchart. A name ending in ? is drawn as a decision; a heading in square brackets makes a container.',
      'The boxes are laid out for you, left to right or top to bottom.',
      'Choose how it moves and the theme.',
      'Export a GIF, MP4, SVG or PNG, or open the diagram in the Studio to move and restyle things by hand.'
    ],
    uses: [
      ['Quick process sketches', 'Get a flowchart from notes taken in a meeting.'],
      ['Animating Mermaid', 'Take a flowchart that lives in a README and make a GIF or video of it for a deck.'],
      ['Data and event pipelines', 'Show where data goes, with the connectors flowing.'],
      ['First drafts', 'Lay it out from text, then finish it in the Studio.']
    ],
    tips: [
      'Use Full screen for a wide diagram.',
      'One link a line is easiest to edit later.',
      'To show what a release changes, end a line with a status: Web shop #modifying colours the box, A -> B: words #introducing colours the line. A key is added to the picture.',
      'Repeat a name exactly to join lines to the same box.',
      'If a diagram is tangled, try the other direction, or split it into two.',
      'Label a link when the reader needs to know what travels along it.'
    ],
    limits: [
      'Reads Mermaid flowcharts and plain arrows, not other Mermaid diagram types; sequence diagrams have their own tool. A line it cannot read is listed with its number.',
      'The layout is automatic; to place boxes yourself, open the diagram in the Studio.',
      'This browser keeps one text at a time; save a copy of anything you want to keep.',
      'No live collaboration, and PlantUML is not supported.',
      'Export shapes: the diagram’s own, widescreen 16:9, square, 4:5 or vertical 9:16.',
      'MP4 videos have no sound. Where a browser cannot encode H.264 on the device, the video is recorded as it plays, which takes as long as the film and may give WebM.'
    ],
    support: {
      head: ['Export', 'Where it works'],
      rows: [
        ['PNG, SVG, animated SVG, GIF', 'Current Chrome, Edge, Safari and Firefox'],
        ['PowerPoint, ZIP of PNGs, .drawio, Mermaid, JSON', 'Current Chrome, Edge, Safari and Firefox'],
        ['MP4 video', 'Encoded on the device in Chrome, Edge and Safari 16.4 and later. Where a browser cannot, it records the animation in real time, as MP4 or WebM, and says which']
      ]
    },
    faq: [
      { q: 'How do I make a GIF from a Mermaid flowchart?', a: 'Paste the flowchart text, check the preview, then choose GIF in the export panel.' },
      { q: 'Do I need to know Mermaid?', a: 'No. Plain lines such as Customer -> Website -> Database work too.' },
      { q: 'Will it look the same as in Mermaid?', a: 'No. The boxes are laid out and drawn by this site’s own engine, so positions and styles differ.' },
      { q: 'Can I edit the result by hand?', a: 'Yes: send it to the Animated Diagram Studio. It replaces the drawing there, which Undo brings back until the page is reloaded.' },
      { q: 'Is my text uploaded?', a: 'No. It is parsed and drawn in your browser.' },
      { q: 'Is it free?', a: 'Yes, with no account and no watermark.' }
    ],
    related: ['/architecture/diagram-studio/', '/architecture/sequence-diagram/', '/developer/markdown-preview/', '/developer/yaml-json/']
  };
})();
