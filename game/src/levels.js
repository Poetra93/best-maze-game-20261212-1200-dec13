// The six wings of the conservatory. Each wing is bigger, asks for more
// sunseeds, and adds a reason to hurry: thorn beds, then gear gates that
// swing shut, then more moth wardens hunting the corridors.

export const WINGS = [
  {
    name: 'Sprout Court',
    cols: 13, rows: 9, seeds: 2, moths: 1, thorns: 0, gates: 0,
    seconds: 110, braid: 0.10,
    lesson: 'Gather every sunseed, then reach the glass door.',
  },
  {
    name: 'Fern Gallery',
    cols: 15, rows: 11, seeds: 3, moths: 1, thorns: 6, gates: 0,
    seconds: 130, braid: 0.12,
    lesson: 'Thorn beds bite: crossing one burns 6 seconds.',
  },
  {
    name: 'The Gearhouse',
    cols: 17, rows: 11, seeds: 3, moths: 2, thorns: 6, gates: 3,
    seconds: 145, braid: 0.14,
    lesson: 'Gear gates swing shut on a rhythm. Time your crossing.',
  },
  {
    name: 'Thorn Vault',
    cols: 19, rows: 13, seeds: 4, moths: 2, thorns: 12, gates: 4,
    seconds: 165, braid: 0.15,
    lesson: 'Dead ends hide the best seeds — and the moths know it.',
  },
  {
    name: 'Moth Belfry',
    cols: 21, rows: 13, seeds: 4, moths: 3, thorns: 12, gates: 5,
    seconds: 180, braid: 0.16,
    lesson: 'Wardens chase when they see you. Break their line, then run.',
  },
  {
    name: 'Dawn Dome',
    cols: 23, rows: 15, seeds: 5, moths: 4, thorns: 16, gates: 6,
    seconds: 210, braid: 0.18,
    lesson: 'The last wing. Five seeds, four wardens, one sunrise.',
  },
];

export const TOOL_KINDS = ['lantern', 'chalk', 'boots', 'heart'];

export const TOOL_INFO = {
  lantern: { label: 'Lantern oil', short: 'LANTERN', blurb: 'map reveals wider' },
  chalk: { label: 'Route chalk', short: 'CHALK', blurb: 'draws the way on' },
  boots: { label: 'Spring boots', short: 'BOOTS', blurb: 'faster feet' },
  heart: { label: 'Dawn heart', short: 'HEART', blurb: '+20 seconds' },
};
