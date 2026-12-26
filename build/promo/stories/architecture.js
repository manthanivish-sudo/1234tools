'use strict';
/* Kit v2 story data: Architecture Tools (/architecture/). Contract: kit2-schema.md,
   sections 1 and 2. Every claim here is one the tool pages make and the tests in
   build/tests/arch/ check: nothing uploaded, no account, no watermark, the export
   formats. No figure is quoted that has not been measured. */
module.exports = {
  '/architecture/diagram-studio/': {
    persona: 'Architects, analysts and anyone presenting how a system works',
    hook: 'Your architecture diagram, but it moves.',
    pain: 'A slide full of arrows leaves the room asking what happens first.',
    usual: ['Clicking through hand-built slide animations', 'Screen-recording a diagram while pointing at it', 'Arrows and numbers that nobody follows'],
    promise: 'Draw the boxes, choose how they move, and export a GIF, an MP4 or a PowerPoint file.',
    steps: ['Start from a template', 'Choose Live flow or Walkthrough', 'Export a GIF or MP4'],
    proof: ['Free', 'No sign-up', 'Nothing uploaded'],
    example: { kind: 'schematic', input: 'A diagram of services, a queue and a database', output: 'A GIF with the connectors moving' },
    howTo: 'How to make an animated architecture diagram, free',
    cta: 'Animate a diagram'
  },
  '/architecture/sequence-diagram/': {
    persona: 'Developers and analysts explaining who calls whom',
    hook: 'Type the calls. Watch them happen in order.',
    pain: 'A tall sequence diagram is hard to follow from the top when everything is shown at once.',
    usual: ['Dragging lifelines around by hand', 'A screenshot with numbered arrows', 'Explaining the order out loud again'],
    promise: 'One line of text per message; the messages play one by one and save as a GIF or MP4.',
    steps: ['Type or paste the messages', 'Press play to check the order', 'Export a GIF or MP4'],
    proof: ['Free', 'No sign-up', 'Nothing uploaded'],
    example: { kind: 'schematic', input: 'Customer->Shop: Place order', output: 'An animated sequence diagram' },
    howTo: 'How to turn a sequence diagram into a GIF, free',
    cta: 'Make a sequence diagram'
  },
  '/architecture/text-to-diagram/': {
    persona: 'People with a flow in their head or a Mermaid block in a README',
    hook: 'Arrows in, animated flowchart out.',
    pain: 'Dragging boxes into line takes longer than writing down the flow.',
    usual: ['Nudging boxes until they line up', 'Pasting a static picture into a deck', 'Redrawing the README diagram for slides'],
    promise: 'Write the links or paste Mermaid flowchart text; the layout is done for you.',
    steps: ['Type arrows or paste Mermaid', 'Pick a theme and direction', 'Export GIF, MP4 or SVG'],
    proof: ['Free', 'No sign-up', 'Nothing uploaded'],
    example: { kind: 'schematic', input: 'Order -> Payment -> Dispatch', output: 'A laid-out, animated flowchart' },
    howTo: 'How to turn text into an animated flowchart, free',
    cta: 'Make a flowchart'
  }
};
