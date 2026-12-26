/**
 * Comparisons, fourth batch: the animated diagram tools.
 *
 * Same shape and the same three rules as build/compare.js; build-compare.js
 * polices this page as it polices the others (no disparaging word, no
 * currency amount, at least three points in the gap, a table whose first row
 * is one the other side wins). compare-extra.js concatenates this list.
 *
 * This page names products, so it may only say what their own documentation
 * says. Every statement about another product was read on 25 December 2026
 * from the pages listed in REF below; where a page does not mention something,
 * the text says "we found no mention", never "it cannot". Recheck the sources
 * before changing a date.
 *
 *   draw.io      connector flow animation; SVG export keeps it; animated GIF
 *                export; real-time collaboration (Drive, OneDrive, Confluence);
 *                no account; desktop app; export-formats list has no MP4
 *   Mermaid      edge animation in flowcharts (fast/slow, step-numbered flow);
 *                Live Editor saves SVG, PNG/SVG links through a renderer;
 *                Mermaid Chart: shared workspaces, comments, version history,
 *                plugins for Confluence, Jira, VS Code and others
 *   sequencediagram.org  PNG, SVG, image copy, share link; presentation mode
 *   Excalidraw   real-time collaboration, shape libraries, PNG and SVG;
 *                Excalidraw+: step-by-step presentation animations, PDF/PPTX
 *   Lucidchart   real-time collaboration, 100+ integrations, cloud shape
 *                libraries; PDF, PNG, JPEG, SVG, Visio, slides export; the
 *                export page lists no GIF or video
 */
'use strict';

const REF = {
  drawioAnimate: ['draw.io — Animate connectors', 'https://www.drawio.com/docs/manual/connectors/connector-animate/'],
  drawioGif: ['draw.io — Export a diagram page to an animated GIF', 'https://www.drawio.com/docs/manual/export/export-to-animated-gif/'],
  drawioFormats: ['draw.io — Export formats', 'https://www.drawio.com/blog/export-formats/'],
  drawioFeatures: ['draw.io — Features', 'https://www.drawio.com/features'],
  mermaidFlow: ['Mermaid — Flowchart syntax, animating links', 'https://mermaid.js.org/syntax/flowchart.html'],
  mermaidLive: ['Mermaid Live Editor — README', 'https://github.com/mermaid-js/mermaid-live-editor'],
  mermaidChart: ['Mermaid — Mermaid Chart', 'https://mermaid.js.org/ecosystem/mermaid-chart.html'],
  sdOrg: ['sequencediagram.org — Instructions', 'https://www.sequencediagram.org/instructions.html'],
  excalidrawRepo: ['Excalidraw — README', 'https://github.com/excalidraw/excalidraw'],
  excalidrawPlus: ['Excalidraw+ — Changelog', 'https://plus.excalidraw.com/changelog'],
  lucidPage: ['Lucid — Lucidchart', 'https://lucid.co/lucidchart'],
  lucidExport: ['Lucid help — Export or print a Lucid document', 'https://help.lucid.co/hc/en-us/articles/16324571257492-Export-or-print-a-Lucid-document']
};

const COMPETITORS = ['draw.io', 'diagrams.net', 'Mermaid', 'sequencediagram.org', 'Excalidraw', 'Lucidchart'];

const COMPARISONS = [
  {
    slug: 'free-animated-diagram-makers',
    glyph: 'i-architecture',
    name: 'Free animated diagram makers compared',
    crumb: 'Animated diagram makers',
    title: 'Free animated diagram makers compared, and what the bigger tools still do better',
    lede: 'Five well-known diagram tools beside our three: who animates, who saves a GIF or a video, and where the others are clearly ahead: co-editing, integrations and vendor icon libraries. Checked against their own documentation.',
    honest: [
      'If your diagrams are edited by a team, live inside Confluence or Jira, or need official cloud provider icons, one of the established tools is the better choice, and this page says which does what before it says anything about ours.',
      'Our tools are for one job: making a diagram move and getting the result out as a file, in a browser, with no account. Several of the tools below animate too, so the difference is in how, and in what you can export.'
    ],
    gap: {
      heading: 'What these tools do that we do not',
      intro: 'Read from each product’s own documentation on 25 December 2026.',
      points: [
        { h: 'Several people can edit at once.', p: 'draw.io offers real-time collaboration through Google Drive, Microsoft OneDrive and Confluence; Excalidraw’s web app and Lucidchart have it too, and Mermaid Chart has shared workspaces with comments and version history. Our tools run in one browser with no server copy.' },
        { h: 'They plug into the tools a company already uses.', p: 'draw.io works with Confluence, Jira, Google Workspace, OneDrive and Notion. Lucid says it has more than 100 integrations. Mermaid Chart lists plugins for Confluence, Jira, VS Code, Google Docs and Office. We have none: you export a file and attach it.' },
        { h: 'They carry far bigger shape libraries.', p: 'draw.io has extensive libraries for network, UML, BPMN and rack diagrams, Lucidchart lists cloud shape libraries, and Excalidraw has shared public libraries. Our shapes and icons are a small set of generic drawings, with no vendor logos.' },
        { h: 'They keep your work for you.', p: 'Accounts, cloud storage or your own drive keep diagrams and their history. Here the work is kept in this browser until you clear it, and saving a file is up to you.' },
        { h: 'They cover more kinds of diagram.', p: 'Mermaid draws many diagram types from text, and draw.io and Lucidchart have templates across a wide range. We cover boxes-and-connectors diagrams, sequence diagrams and flowcharts from text.' }
      ]
    },
    table: {
      us: 'Here, free, in your browser',
      them: 'Other diagram tools',
      rows: [
        { edge: 'them', need: 'Editing together, live', us: 'No.', them: 'draw.io (via Drive, OneDrive or Confluence), Excalidraw, Lucidchart and Mermaid Chart offer it.' },
        { edge: 'them', need: 'Integrations with wikis, trackers and office suites', us: 'No.', them: 'draw.io, Lucidchart and Mermaid Chart list them.' },
        { edge: 'them', need: 'Official or very large shape libraries', us: 'Generic shapes and icons; no vendor logos.', them: 'draw.io, Lucidchart and Excalidraw offer libraries.' },
        { edge: 'them', need: 'Saved documents and history across devices', us: 'Kept in this browser; save a file to move it.', them: 'Drive or account storage in draw.io, Lucidchart and Mermaid Chart.' },
        { edge: 'level', need: 'Moving connectors', us: 'Yes: several connector styles, on every export that moves.', them: 'draw.io has flow animation; Mermaid flowcharts can animate edges.' },
        { edge: 'level', need: 'Animated GIF', us: 'Yes.', them: 'draw.io exports one of connector flow. We found no mention in the Lucidchart or Excalidraw+ export pages.' },
        { edge: 'level', need: 'Animated vector picture', us: 'Animated SVG.', them: 'draw.io’s SVG export keeps connector animation.' },
        { edge: 'level', need: 'Stepping through a story', us: 'Build up and Walkthrough, with a caption for each step.', them: 'Excalidraw+ has step-by-step presentation animations; Lucidchart builds presentations from a diagram; Mermaid numbers edges to play in order.' },
        { edge: 'us', need: 'A video file (MP4)', us: 'Yes, up to 4K, from the same frames as the preview.', them: 'We found no MP4 export in the draw.io, Lucidchart or Excalidraw+ documentation we read.' },
        { edge: 'us', need: 'PowerPoint made from the steps', us: 'A moving first slide, then one slide per step with editable titles and captions.', them: 'Lucidchart and Excalidraw+ can export presentations to PowerPoint, built from slides you set up.' },
        { edge: 'us', need: 'Sequence diagrams that play', us: 'Type the text; the messages arrive one by one.', them: 'sequencediagram.org saves PNG and SVG; its instructions page does not describe animation.' },
        { edge: 'us', need: 'Sign-up', us: 'None, and no watermark on exports.', them: 'Varies: draw.io needs no account; hosted products such as Lucidchart use one.' }
      ]
    },
    buy: {
      heading: 'When one of the others is the better choice',
      intro: 'Honestly, quite often.',
      points: [
        'A team edits the same diagrams and needs comments and history: look at Lucidchart, Mermaid Chart, or draw.io with a shared drive.',
        'Diagrams must live inside Confluence or Jira: draw.io and Lucidchart are built for that.',
        'You need official AWS, Azure or Google Cloud shapes, or strict UML and BPMN sets.',
        'You keep diagrams as code next to a repository and want them rendered in a README: Mermaid is made for it, and you can paste the same text here when you want a video.',
        'You only need one connector-flow GIF from a drawing you already have in draw.io: its own GIF export will do that without leaving it.'
      ]
    },
    freeBlurb: 'These run in your browser with no account. Nothing you draw or type is uploaded.',
    groups: [
      { name: 'Make a diagram that moves', blurb: 'Draw it, or write it.', tools: ['/architecture/diagram-studio/', '/architecture/sequence-diagram/', '/architecture/text-to-diagram/'] },
      { name: 'Around the diagram', blurb: 'Present it, and clean up the data behind it.', tools: ['/live/live-presentation/', '/developer/markdown-preview/', '/developer/json-formatter/'] }
    ],
    faq: [
      { q: 'Does draw.io animate diagrams?', a: 'Yes. Its connectors have a Flow Animation option, an SVG export keeps the animation, and it can export an animated GIF. Its export-formats page does not list MP4.' },
      { q: 'Can I turn a Mermaid diagram into a video?', a: 'Paste a Mermaid flowchart into Text to Diagram, or a Mermaid sequence diagram into the Animated Sequence Diagram Maker, then export MP4 or GIF. The layout and styling are our own, so it will not look identical.' },
      { q: 'Which of these can two people edit at once?', a: 'Not ours. draw.io, Excalidraw, Lucidchart and Mermaid Chart describe real-time collaboration in their own documentation.' },
      { q: 'Do your tools include cloud provider icons?', a: 'No. The icons are generic drawings. You can add your own image to a box.' },
      { q: 'How current is this page?', a: 'The statements about other products were read from their own documentation on 25 December 2026. Products change; the sources are linked below.' }
    ],
    guides: ['make-an-animated-architecture-diagram', 'turn-a-sequence-diagram-into-a-gif'],
    collections: ['architects', 'developers'],
    tableNote: 'The right-hand column was read from each product’s own documentation on 25 December 2026. Products change, so check the sources below.',
    sources: {
      heading: 'Sources, read on 25 December 2026',
      refs: [
        ['drawioAnimate', 'connector flow animation and SVG'],
        ['drawioGif', 'animated GIF export'],
        ['drawioFormats', 'the export formats'],
        ['drawioFeatures', 'collaboration, integrations, libraries, accounts'],
        ['mermaidFlow', 'animated and step-numbered edges'],
        ['mermaidLive', 'what the Live Editor saves'],
        ['mermaidChart', 'collaboration and plugins'],
        ['sdOrg', 'export and presentation mode'],
        ['excalidrawRepo', 'collaboration, libraries, PNG and SVG export'],
        ['excalidrawPlus', 'presentation animations, PDF and PowerPoint export'],
        ['lucidPage', 'collaboration, integrations, shape libraries'],
        ['lucidExport', 'export formats']
      ]
    }
  }
];

module.exports = { COMPARISONS, REF, COMPETITORS };
