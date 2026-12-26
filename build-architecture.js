/**
 * The architecture section: a hub at /architecture/, a page per tool, and
 * their place in the search index, the sitemap, the homepage and the
 * sidebar.
 *
 *   node build-architecture.js          apply
 *   node build-architecture.js --check  report what would change, write nothing
 *
 * Tools come from every engine/arch-tools-<slug>.js (window.ARCH_TOOLS, one
 * spec per file). They run in the browser on engine/arch-core.js, which
 * draws every frame the screen and the exports show: nothing a visitor
 * draws or types is uploaded. The builder is build/media-section.js, shared
 * with build-video.js and build-audio.js. Requiring this file does nothing.
 * Run it on a clean export, never on the working tree.
 */
'use strict';

const CONFIG = {
  label: 'build-architecture.js',
  section: 'architecture',
  specGlobal: 'ARCH_TOOLS',
  specPrefix: 'arch-tools-',
  css: '/assets/architecture.css',
  glyph: 'i-architecture',
  glyphSvg: '<symbol id="i-architecture" viewBox="0 0 24 24">\n  <rect x="3" y="3.5" width="7" height="6" rx="1.5"/>\n  <rect x="14" y="3.5" width="7" height="6" rx="1.5"/>\n  <rect x="8.5" y="14.5" width="7" height="6" rx="1.5"/>\n  <path d="M10 6.5h4M6.5 9.5v2.7H12v2.3M17.5 9.5v2.7H12"/>\n</symbol>',
  hubTitle: 'Animated Architecture Diagram Tools — Free, No Sign-up | 1234Tools',
  hubDescription: 'Draw or type a diagram and watch it move: animated architecture diagrams, flowcharts and sequence diagrams, exported as GIF, MP4, SVG or PowerPoint. Free and in your browser.',
  hubLede: 'Architecture diagrams, flowcharts and sequence diagrams that move: connectors that flow, steps that build up one at a time, and a walkthrough that lights each part in turn. Export a GIF, an MP4, an SVG or a PowerPoint file. Nothing is uploaded, there is no account and nothing is stamped on the result.',
  also: ['/live/live-presentation/', '/developer/markdown-preview/', '/developer/json-formatter/', '/developer/yaml-json/'],
  alsoTitle: 'Useful alongside a diagram',
  hubPanels:
    '<section class="panel"><h2>Three ways in</h2>' +
    '<p><strong>Draw it</strong> in the Animated Diagram Studio: drag boxes, containers and swimlanes onto a canvas and join them. <strong>Type a conversation</strong> between systems in the Animated Sequence Diagram Maker. <strong>Write the flow</strong> as arrows or Mermaid flowchart text in Text to Diagram, which lays it out for you.</p>' +
    '<p>All three draw with the same engine, so what you see in the preview is what the GIF or video shows.</p></section>\n' +
    '<section class="panel"><h2>Three ways a diagram can move</h2>' +
    '<p><strong>Live flow</strong> keeps everything on screen with the connectors moving, and loops without a jump. <strong>Build up</strong> brings boxes and lines in step by step, with a caption for each step. <strong>Walkthrough</strong> keeps the whole picture and lights one step at a time.</p></section>\n' +
    '<section class="panel"><h2>How your diagram stays on your device</h2>' +
    '<p>The page draws each frame on your own machine and writes the file there. Nothing about the drawing is sent to us. The work in progress is kept in this browser so that closing the tab does not lose it; clearing it, or using a private window, removes it.</p></section>\n',
  hubFaq: [
    { q: 'Is it free, and do I need an account?', a: 'Yes, free, and no account. There is no sign-in, no trial and no watermark added to what you export.' },
    { q: 'What can I export?', a: 'PNG and SVG pictures, an animated SVG, a GIF, an MP4 video, a PowerPoint file with one slide per step, a ZIP of PNG frames for a storyboard, a .drawio file, Mermaid text and the tool’s own JSON file.' },
    { q: 'Is my diagram uploaded?', a: 'No. It is drawn and encoded in this tab. A copy of your work in progress is stored in this browser only.' },
    { q: 'Can I open my draw.io or Mermaid diagrams?', a: 'The Studio opens .drawio files and Mermaid flowchart text, and Text to Diagram reads Mermaid flowchart text. The Sequence Diagram Maker reads sequence diagrams in Mermaid and sequencediagram.org style syntax. Not every feature of those formats is carried over, and each tool lists what it skipped.' },
    { q: 'Are there cloud provider icons?', a: 'The icons are our own drawings of generic things such as servers, databases, queues and gateways. No vendor logos are included; you can add your own picture to a box.' },
    { q: 'Can two people edit at once?', a: 'No. These tools run in one browser with no account and no server copy. Send the .json file or a share link instead.' },
    { q: 'Which browsers work?', a: 'Current Chrome, Edge, Safari and Firefox draw, animate and export pictures and GIFs. MP4 needs a browser that can encode H.264 itself; where it cannot, the page says so.' }
  ],
  homeBeside: ['/developer/', '/design/'],
  /* the release bumps the service worker's version once for everything it ships */
  bumpSw: false
};

if (require.main === module) {
  try { require('./build/media-section.js').run(CONFIG); }
  catch (e) { console.error('\nbuild-architecture.js failed: ' + (e && e.message || e) + '\n'); process.exit(1); }
}
module.exports = { CONFIG, tools: () => require('./build/media-section.js').tools(CONFIG) };
