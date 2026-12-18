import type { Beat } from './types';

/**
 * The story told on the world map, from docs/STORY.md. What is said during a battle is in its level, in src/world/levels.
 * Each beat is shown once, at its moment. Example:
 *
 * {
 *   id: 'opening', when: { at: 'begin' },
 *   pages: [{ title: 'A title', speaker: 'Who speaks', text: 'What they say.' }],
 *   sets: ['met-the-steward'],
 * }
 *
 * See docs/WORLD.md for every moment, and for opening regions.
 */
export const beats: Beat[] = [
  {
    id: 'two-roads', when: { at: 'won', region: 'home' },
    pages: [
      { title: 'Two roads', text: "In Westhold you learn that the king's army came through, and split here. Part went north to Greenhollow, part went south to Fenwater. Nobody in town knows why." },
      { speaker: 'Harl', text: 'Two roads, one army. I say we start with whichever you like, and finish with the other.' },
      { speaker: 'Maud', text: 'For once I agree. We will need what both towns can teach us.' },
    ],
  },
  {
    id: 'greenhollow-won', when: { at: 'won', region: 'green' },
    pages: [
      { title: 'Greenhollow', text: "The hunters and woodcutters here know these woods, and how to shoot in them. Their bows are yours.\nThe Crimson soldiers in these woods were hiding, not scouting. They will not say from what." },
      { speaker: 'Harl', text: 'Now we have an army, not a crowd.' },
    ],
  },
  {
    id: 'fenwater-won', when: { at: 'won', region: 'fen' },
    pages: [
      { title: 'Fenwater', text: 'Healers keep an old shrine here, and a shield wall guards them. Both are yours now.\nThe king left his wounded with them, and an order: let no one follow me.' },
      { speaker: 'Harl', text: 'A wall that heals. I could get used to that.' },
    ],
  },
  {
    id: 'facing-east', when: { at: 'won' }, after: ['green', 'fen'],
    pages: [
      { title: 'The west is yours', text: "The two accounts do not fit an invasion. Crimson's soldiers are hungry and badly supplied, and they post their guards to the east." },
      { speaker: 'You', text: 'What are they afraid of?' },
      { speaker: 'Maud', text: 'Winter, I should think. We have the west back, my prince. That is enough for one year.' },
      { speaker: 'Harl', text: "...Midvale next. If that's what you want." },
    ],
  },
];
