/**
 * The reading part of the Architecture Tools (/architecture/), rendered by
 * build-depth.js in its file-and-text shape (howItWorks in place of formula).
 * Shape and rules: build-depth.js and build/content/_check.js.
 */
'use strict';

module.exports = {
  '/architecture/diagram-studio/': {
    term: 'an animated diagram',
    whatIs: [
      'An animated diagram is a box-and-arrow picture that also shows order and direction: marks travel along the connectors, or the parts appear one at a time while a caption says what is happening.',
      'It answers the question a still picture leaves open, which is what happens first and what follows.'
    ],
    howItWorks: {
      text: 'One drawing routine paints the canvas, the preview and every export, taking a moment in time and drawing the diagram as it stands then.',
      points: [
        'Nothing depends on the clock of your machine, so the same moment always gives the same picture, and a GIF loops without a jump.',
        'A GIF is built frame by frame with a palette of up to 256 colours taken from across the film.',
        'An animated SVG carries the movement inside the file, so it stays sharp at any size.'
      ]
    },
    worked: {
      text: 'The “Order to cash, in swimlanes” template has 9 boxes, 4 lanes, 8 connectors and 5 walkthrough steps. Exported as a GIF at the default settings it was 1000 × 576, ran 17.8 s in 267 frames and weighed 1.04 MB; the PowerPoint export of the same diagram had 6 slides and was 866.5 KB.'
    },
    uses: [
      ['Design authority papers', 'Attach a PowerPoint with one slide per step for people who read before the meeting.'],
      ['Incident reviews', 'Replay the path of a failed request in the order it happened.'],
      ['Customer proposals', 'Show today’s process and the target one as two short films.']
    ],
    mistakes: [
      'Putting every system on one canvas. A film can only be followed if the eye knows where to look.',
      'Animating all connectors when only one path matters. Set the others to Still.',
      'Exporting a long walkthrough as a GIF when the channel accepts video.'
    ],
    faq: [
      { q: 'Which motion should I choose?', a: 'Live flow for a picture left on a screen, Build up to introduce a design, Walkthrough to discuss one part while the rest stays in view.' },
      { q: 'Can I use my company colour?', a: 'Yes. Set an accent colour and it replaces the first colour of the theme.' },
      { q: 'What shape should a video for a presentation be?', a: 'Widescreen 16:9 fills a standard slide; vertical 9:16 suits phones.' }
    ],
    runs: [
      { browser: { page: '/architecture/diagram-studio/', template: 'Order to cash, in swimlanes', format: 'GIF', boxes: 9, lanes: 4, connectors: 8, steps: 5 }, shown: ['1000 × 576', '17.8 s', '267 frames', '1.04 MB'] },
      { browser: { page: '/architecture/diagram-studio/', template: 'Order to cash, in swimlanes', format: 'PowerPoint' }, shown: ['6 slides', '866.5 KB'] }
    ]
  },

  '/architecture/sequence-diagram/': {
    term: 'a sequence diagram',
    whatIs: [
      'A sequence diagram shows who sends what to whom, and in what order. Participants stand in a row with a line dropping from each, and messages are arrows between those lines, read from top to bottom.',
      'Blocks mark choices and repetition: alt for either-or, opt for only-if, loop for again, par for at the same time.'
    ],
    howItWorks: {
      text: 'Each line of text becomes a message, a note or the edge of a block, and the same drawing routine paints the preview and the exported film.',
      points: [
        'A participant appears where you first declare or mention it, so declare them first to fix the order.',
        'The messages are revealed in the order written.',
        'A line that cannot be understood is listed with its number and the rest is still drawn.'
      ]
    },
    worked: {
      text: 'A refund request written as 6 messages between 3 participants, with an alt block for in time and too late, made a 15.3 s film. Its GIF was 888 × 1000, 230 frames and 678.8 KB.'
    },
    uses: [
      ['Payment and refund paths', 'Show the happy path and the declined card as two branches of one alt block.'],
      ['Supplier onboarding', 'Set out which party is waiting on which, approval by approval.'],
      ['Interview and study', 'Practise explaining a login or a cache read while it plays.']
    ],
    mistakes: [
      'Showing internal method calls to readers who care about systems. Draw at one level.',
      'Leaving out what happens when a call fails. Reviewers look for exactly that branch.',
      'Writing whole sentences on the arrows, which pushes the lifelines far apart.'
    ],
    faq: [
      { q: 'What is the difference between a solid and a dashed arrow?', a: 'By convention a solid arrow is a request and a dashed one a reply. With --> you get the dashed form.' },
      { q: 'Can messages be numbered?', a: 'Yes. Add a line saying autonumber before the messages you want counted.' },
      { q: 'Can I group participants?', a: 'Yes, with a box around them, closed with end.' }
    ],
    runs: [
      { browser: { page: '/architecture/sequence-diagram/', input: 'title Refund request; actor Customer; participants Shop and Bank; 6 messages in an alt block', format: 'GIF', messages: 6, participants: 3 }, shown: ['15.3 s', '888 × 1000', '230 frames', '678.8 KB'] }
    ]
  },

  '/architecture/text-to-diagram/': {
    term: 'text to diagram',
    whatIs: [
      'Writing a diagram as text means naming the boxes and the links and letting the computer place them. The text is quick to change, easy to compare between versions and can sit beside code.',
      'It suits flows that are mostly a chain with a few branches.'
    ],
    howItWorks: {
      text: 'The text is read as Mermaid flowchart syntax or as plain arrow lines, the boxes are ranked along the direction of the arrows, and the result is drawn and animated.',
      points: [
        'In plain lines, words after a colon label the arrow, and a box whose name ends in a question mark is drawn as a diamond.',
        'A heading in square brackets puts the lines under it into a container.',
        'A line that cannot be understood is listed with its number.'
      ]
    },
    worked: {
      text: 'Six arrow lines about a support ticket, with a question asked of it (urgent or not), were read as 5 boxes and 6 connectors. The GIF was 1000 × 426, 19.1 s long, 287 frames and 747.1 KB.'
    },
    uses: [
      ['Minutes of a workshop', 'Turn the agreed process into a picture before people leave.'],
      ['Onboarding notes', 'Show a new starter how a ticket travels through the teams.'],
      ['Decision trees', 'Write the questions and answers as arrows with yes and no on them.']
    ],
    mistakes: [
      'Spelling one box two ways, which draws two boxes.',
      'Linking everything to everything. Cross-links make any layout hard to read.',
      'Very long box names; put detail in brackets after the name instead.'
    ],
    faq: [
      { q: 'Can one line point at several boxes?', a: 'Yes. Write the targets with & or commas between them.' },
      { q: 'Are Mermaid subgraphs supported?', a: 'Yes, they become containers.' },
      { q: 'Can I keep the direction I want?', a: 'Yes. Say direction: down or across in the text, or choose Direction on the page.' }
    ],
    runs: [
      { browser: { page: '/architecture/text-to-diagram/', input: 'title: Support ticket; Customer -> Help desk; Help desk -> Urgent?; Urgent? -> On-call engineer and Team queue; both reply to Customer', format: 'GIF', boxes: 5, connectors: 6 }, shown: ['1000 × 426', '19.1 s', '287 frames', '747.1 KB'] }
    ]
  }
};
