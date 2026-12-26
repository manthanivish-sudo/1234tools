/**
 * Animated Diagram Studio — the spec build-architecture.js reads.
 */
(function () {
  window.ARCH_TOOLS = window.ARCH_TOOLS || {};
  window.ARCH_TOOLS['diagram-studio'] = {
    order: 10,
    title: 'Animated Diagram Studio',
    pageTitle: 'Animated Architecture Diagram Maker — GIF & MP4, Free | 1234Tools',
    description: 'Draw an architecture diagram or flowchart, make it move, and export a GIF, MP4, SVG or PowerPoint. Free, with no sign-up. Drag-and-drop shapes, containers and swimlanes, with nothing uploaded.',
    keywords: ['animated architecture diagram', 'animated flowchart maker', 'animated workflow', 'diagram to gif', 'diagram to mp4', 'free diagram tool no sign up', 'cloud architecture diagram', 'c4 diagram', 'swimlane diagram', 'bpmn', 'animated svg diagram', 'change impact diagram', 'release impact diagram', 'draw.io alternative'],
    glyph: 'i-arch-studio',
    glyphSvg: '<symbol id="i-arch-studio" viewBox="0 0 24 24">\n  <rect x="3" y="4" width="7" height="6" rx="1.5"/>\n  <rect x="14" y="14" width="7" height="6" rx="1.5"/>\n  <path d="M10 7h4a3.5 3.5 0 0 1 3.5 3.5V14"/>\n  <path d="M15.5 12l2 2.2 2-2.2" class="thin"/>\n  <path d="M4 20.5l1-3.5 6-6 2.5 2.5-6 6z" class="thin"/>\n</symbol>',
    scripts: ['/engine/aiimg-core.js', '/engine/arch-core.js', '/engine/arch-layout.js', '/engine/arch-parse.js', '/engine/arch-sequence.js', '/engine/arch-templates.js', '/engine/arch-export.js', '/engine/arch-impact.js', '/engine/arch-diagram-studio.js'],
    privacy: 'Your diagram is not uploaded. It is drawn, animated and exported in this tab, and the drawing you are working on is saved in this browser so that you can come back to it. There is no account and no watermark.',
    how: [
      'Start from the example or a template, or clear the canvas.',
      'Drag shapes onto the canvas, type their names, and join one to another. Put related boxes inside a container or a swimlane.',
      'Showing a change? Select boxes or lines and choose Impact: removing, modifying, introducing, config change or no change. The key is drawn for you.',
      'Choose how it moves: Live flow, Build up or Walkthrough, and the theme.',
      'Press play to check it, then export a GIF, an MP4, an SVG, a PNG or a PowerPoint file, or copy a share link.'
    ],
    uses: [
      ['Architecture reviews', 'Show which way requests and events travel instead of pointing at arrows.'],
      ['Board and steering papers', 'Build a system up one step at a time, or export the steps as PowerPoint slides.'],
      ['Release and change impact', 'Colour every box and line by what happens to it, with a key under the diagram, for release notes and change boards.'],
      ['Process mapping', 'Swimlanes for who does what, with the order of work lit in turn.'],
      ['Documentation', 'Put an animated SVG or a GIF in a wiki page or a README.']
    ],
    tips: [
      'Keep the first view to about a dozen boxes. Group the detail into containers and give it its own diagram.',
      'Write a short title and one line per step: the captions carry the story when nobody is there to talk.',
      'Use Full screen for a wide diagram: the page column is narrow.',
      'Set the statuses and their colours once, under Key to impacts: this browser keeps them for all your diagrams, in the two text tools as well.',
      'Tidy up lays the boxes out again, and Undo brings back your own arrangement.',
      'Check the diagram lists what a reviewer might ask about, such as a box nothing connects to or a connector with no label.',
      'Live flow loops without a jump, which suits a wiki or a slide left on screen; Walkthrough suits a talk.',
      'Keep a .json copy of anything you will change later: it holds the whole diagram, steps included.',
      'A GIF is limited to 256 colours and grows with its length and size; a long one is made at fewer frames a second. For a long walkthrough use MP4.'
    ],
    limits: [
      'Six colour themes and your own accent colour. The icons are generic drawings; no vendor logos are included, though you can add your own picture to a box.',
      'One person at a time: there is no live collaboration and no server copy.',
      'This browser keeps one drawing at a time. A drawing you replace can be brought back with Undo only until the page is reloaded, so save the .json file of anything you want to keep.',
      'PlantUML is not read.',
      'A .drawio file is converted: not every draw.io shape and style has a counterpart, so check the result. Icons, badges and steps are not written into an exported .drawio file; statuses are.',
      'Export shapes: the diagram’s own, widescreen 16:9, square, 4:5 or vertical 9:16.',
      'MP4 videos have no sound. Where a browser cannot encode H.264 on the device, the video is recorded as it plays, which takes as long as the film and may give WebM.'
    ],
    support: {
      head: ['Export', 'Where it works'],
      rows: [
        ['PNG, SVG, animated SVG, GIF', 'Current Chrome, Edge, Safari and Firefox'],
        ['MP4 video', 'Encoded on the device in Chrome, Edge and Safari 16.4 and later. Where a browser cannot, it records the animation in real time, as MP4 or WebM, and says which'],
        ['PowerPoint, ZIP of PNGs, .drawio, Mermaid, JSON', 'Current Chrome, Edge, Safari and Firefox']
      ]
    },
    faq: [
      { q: 'Can I export an animated diagram as a GIF or an MP4?', a: 'Yes, both. The GIF and the video are made from the same frames as the preview, with the connectors moving and, in Build up and Walkthrough, the steps in order.' },
      { q: 'Is it really free, with no sign-up?', a: 'Yes. There is no account, and nothing is stamped on your export.' },
      { q: 'Which formats can I open and save?', a: 'Open: the .json file saved here, draw.io files (.drawio or .xml), Mermaid flowchart text, and a PNG or SVG saved here with the diagram kept inside. Save: GIF, MP4, animated SVG, SVG, PNG, PowerPoint, a ZIP with a picture for each step, JSON, draw.io XML and Mermaid. A GIF, a video or an ordinary picture cannot be turned back into a diagram.' },
      { q: 'Can I open a draw.io file?', a: 'Yes, you can import a .drawio file and export one again. It is a conversion, so shapes or styles with no counterpart here may look different.' },
      { q: 'Can I draw AWS, Azure or Google Cloud diagrams?', a: 'You can draw the architecture with generic icons for compute, storage, database, queue, gateway and so on, and add your own images. Official provider icon sets are not included.' },
      { q: 'Can I colour boxes and lines by what is changing?', a: 'Yes. Give each box or line a status, such as modifying or introducing. Boxes and lines have a colour each for every status, you can rename the statuses or add your own, and a key appears under the diagram and in every picture and video you export.' },
      { q: 'Can I make C4, BPMN or swimlane diagrams?', a: 'There are swimlanes, containers, and start, end, event and gateway shapes. It is a drawing tool: it does not check that a diagram follows the C4 or BPMN rules.' },
      { q: 'Where is my diagram kept?', a: 'In this browser’s storage on this device, until you clear the canvas or the browser’s data. Export the .json file to keep a copy or move it to another computer.' },
      { q: 'What is in the PowerPoint file?', a: 'A 16:9 deck: the moving picture on the first slide, then one slide for each step when you use Build up or Walkthrough. Titles and captions are text you can edit; the drawing itself is a picture.' },
      { q: 'Can I present it without exporting?', a: 'Yes. Present opens the diagram full screen and the arrow keys move between the steps.' }
    ],
    related: ['/architecture/text-to-diagram/', '/architecture/sequence-diagram/', '/live/live-presentation/', '/developer/markdown-preview/']
  };
})();
