/* Green circuits from ore: 3 cable machines to 2 circuit machines. */
export const example = { nodes: [
  { id: 'n1', recipe: 'mine:copper-ore', machine: 'electric-mining-drill', x: 0, y: 220 }, { id: 'n2', recipe: 'mine:iron-ore', machine: 'electric-mining-drill', x: 0, y: 0 },
  { id: 'n3', recipe: 'copper-plate', machine: 'electric-furnace', x: 250, y: 220 }, { id: 'n4', recipe: 'iron-plate', machine: 'electric-furnace', x: 250, y: 0 },
  { id: 'n5', recipe: 'copper-cable', machine: 'assembling-machine-2', x: 530, y: 220 }, { id: 'n6', recipe: 'electronic-circuit', machine: 'assembling-machine-2', limit: 2, x: 810, y: 110 }],
links: [['n1', 'n3', 'copper-ore'], ['n2', 'n4', 'iron-ore'], ['n3', 'n5', 'copper-plate'], ['n4', 'n6', 'iron-plate'], ['n5', 'n6', 'copper-cable']].map(([from, to, item]) => ({ from, to, item })) };
