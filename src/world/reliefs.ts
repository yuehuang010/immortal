import type { Relief } from '../sim/relief';

/**
 * Who can be freed in a region's battle, and how that helps to win it, by region id. What they bring is the region's `unlocks`. From "What each level
 * unlocks" in docs/STORY.md. After Elderwood neither Harl nor Maud is there to speak.
 */
export const reliefs: Record<string, Relief> = {
  green: {
    opening: [
      ['Harl', "Crimson keeps spears at the gate of its town. They will stop any charge, but not an arrow."],
      ['Maud', "The hunters here are the best bows in the north. Crimson is holding them in their own camp, my prince. Free them first."],
    ],
    goal: 'Free the hunters of Greenhollow', next: 'Bring the bows against their spears, and take every Crimson settlement',
    captors: [{ name: 'Crimson Patrol', front: 'footman' }],
    near: [['Harl', "That's the camp, and only a patrol on guard. Quickly, before they send for more."]],
    joins: [{ name: 'The Hunters of Greenhollow', front: 'footman', support: ['archer', 'archer'] }],
    freed: [
      ['Hunter', "A year we've hidden in these woods with our bows. Show us where to shoot."],
      ['Maud', 'With a barracks you can muster more of them. Barracks eat wood, so build a sawmill too.'],
    ],
    guards: [{ name: 'Crimson Spears', front: 'spearman' }],
  },
  fen: {
    opening: [
      ['Harl', "Spears and bows at their town. They'll bleed us a little at a time. I want a wall in front of us."],
      ['Maud', 'There is one, my prince. A shield wall guards the old shrine in this marsh, and the healers with it. Crimson has them surrounded.'],
    ],
    goal: 'Break through to the healers and their shield wall', next: 'Put the shield wall in front, and take every Crimson settlement',
    captors: [{ name: 'Crimson Siege Line', front: 'footman' }],
    near: [['Harl', 'There they are. Shields up, and nowhere to go. Give them somewhere to go.']],
    joins: [{ name: 'The Shrine Guard', front: 'shieldbearer', support: ['priest', 'priest'] }],
    freed: [
      ['Healer', "You carry the king's banner. Then our shields are yours, and our hands."],
      ['Maud', 'You can muster their kind now. Shields need a forge, and healers need a shrine. Plan for both.'],
    ],
    guards: [{ name: 'Crimson Spears', front: 'spearman', support: ['archer', 'archer'] }],
  },
  mid: {
    opening: [
      ['Harl', 'Archers and mages around their town. On foot we would be walking into that for a long time.'],
      ['Maud', "The king's horses came home to this vale, my prince. Crimson has penned them up."],
    ],
    goal: "Free the king's horses from Crimson's riders", next: 'Ride down their archers and mages, and take every Crimson settlement',
    captors: [{ name: 'Crimson Riders', front: 'lancer' }],
    near: [['Harl', 'Riders on guard. Put the shields in front of them.']],
    joins: [{ name: 'The Riders of Midvale', front: 'lancer' }, { name: 'The Pikes of Midvale', front: 'spearman', support: ['archer', null] }],
    freed: [
      ['Townsfolk', 'They came home alone, every one of them. But there are some of us who can ride.'],
      ['Townsfolk', "And the rest of us kept the king's spears. Let their riders come."],
      ['Harl', "Then saddle up. Archers don't like horses, and mages like them less."],
    ],
    guards: [{ name: 'Crimson Bows', front: 'footman', support: ['archer', 'mage'] }],
  },
  brow: {
    opening: [
      ['Maud', 'The fire-keepers are holding out in these hills. Crimson wants them alive, and will not say why.'],
      ['Harl', "And that's heavy plate in front of their town. Our blades will go blunt on it. Fire won't."],
    ],
    goal: 'Relieve the fire-keepers in the hills', next: 'Burn through the plate, and take every Crimson settlement',
    captors: [{ name: 'Crimson Shields', front: 'shieldbearer' }],
    joins: [{ name: 'The Fire-Keepers', front: 'footman', support: ['mage', 'mage'] }],
    freed: [
      ['Fire-keeper', 'They only ever asked how long our fire would burn. We never told them.'],
      ['Harl', "Armour's no help against that. Keep them behind the front line, and let them work."],
    ],
    guards: [{ name: 'Crimson Plate', front: 'shieldbearer', support: ['archer', null] }],
  },
  reeds: {
    opening: [
      ['Harl', "Priests at their town. Cut one down and he's up again. Somebody has to get behind that line."],
      ['Maud', 'The smugglers here go wherever they like, my prince. Crimson caught them before we could ask.'],
    ],
    goal: 'Free the smugglers', next: 'Set the assassins on their companies, and take every Crimson settlement',
    captors: [{ name: 'Crimson Wardens', front: 'footman', support: ['priest', null] }],
    joins: [{ name: 'The Quiet Company', front: 'footman', support: ['assassin', 'assassin'] }],
    freed: [
      ['Smuggler', 'My people go past the front line, quietly, and finish whoever is weakest. Wound someone first and they will find him.'],
      ['Harl', "I don't like it. ...It'll work."],
    ],
    guards: [{ name: 'Crimson Faithful', front: 'footman', support: ['priest', 'priest'] }],
  },
  cross: {
    opening: [
      ['Scout', "The last of the king's guard are cut off ahead of us, my prince. They are still fighting."],
      ['You', 'Then so are we.'],
    ],
    goal: "Reach the last of the king's guard", next: "Lead the king's guard, and take every Crimson settlement",
    captors: [{ name: 'Crimson Spears', front: 'spearman', support: ['archer', null] }, { name: 'Crimson Siege Line', front: 'footman', support: ['mage', null] }],
    joins: [{ name: "The King's Guard", front: 'vanguard', support: ['sentinel', 'sentinel'] }],
    freed: [["King's guard", 'We held this ground for the king. We will hold the next for you.']],
    guards: [{ name: 'Crimson Spears', front: 'spearman', support: ['mage', 'priest'] }, { name: 'Crimson Faithful', front: 'spearman', support: ['archer', 'priest'] }],
  },
  salt: {
    opening: [['Scout', 'There is a garrison out on the causeway, my prince. The banner over it is a year old.']],
    goal: 'Relieve the lost garrison', next: 'Take every Crimson settlement with the garrison beside you',
    captors: [{ name: 'Crimson Riders', front: 'lancer', support: ['archer', null] }, { name: 'Crimson Siege Line', front: 'footman', support: ['mage', null] }],
    joins: [{ name: 'The Lost Garrison', front: 'halberdier', support: ['embermage', 'archbishop'] }],
    freed: [
      ['Garrison captain', 'Nobody told us the war was lost.'],
      ['You', "It isn't."],
      ['Garrison captain', "The shrine's keepers are in here with us. They know healing, and they know fire."],
    ],
    guards: [{ name: 'Crimson Riders', front: 'lancer', support: ['archer', null] }, { name: 'Crimson Plate', front: 'shieldbearer', support: ['priest', null] }],
  },
  east: {
    opening: [['Scout', "The king's warhorses are penned ahead of us, my prince, and some of his household with them."]],
    goal: "Free the king's household", next: "Ride with the king's household, and take every Crimson settlement",
    captors: [{ name: 'Crimson Bows', front: 'footman', support: ['archer', 'archer'] }, { name: 'Crimson Shields', front: 'shieldbearer', support: ['priest', null] }],
    joins: [{ name: "The King's Riders", front: 'knight' }, { name: "The King's Household", front: 'ironguard', support: ['nightblade', 'nightblade'] }],
    freed: [["King's rider", "These were your father's horses, my prince. We kept them for you."], ["King's rider", 'There are a few more of us that you will not see. Neither will they.']],
    guards: [{ name: 'Crimson Bows', front: 'spearman', support: ['archer', 'mage'] }, { name: 'Crimson Faithful', front: 'footman', support: ['mage', 'priest'] }],
  },
};
