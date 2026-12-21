// OP18-023, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-023",
  name: "Gaimon",
  cardType: "character",
  color: [
    "green"
  ],
  rarity: "C",
  setId: "OP18",
  cost: 1,
  power: 0,
  counter: 2000,
  attribute: "wisdom",
  traits: [
    "East Blue"
  ],
  printings: [
    {
      id: "OP18-023",
      rarity: "C"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "grantKeyword",
            target: {
              player: "self",
              zones: [
                "leader",
                "character"
              ],
              count: {
                amount: 1,
                upTo: true
              },
              filters: [
                {
                  filter: "trait",
                  value: "East Blue",
                  match: "exact"
                }
              ]
            },
            keyword: "banish",
            duration: "thisTurn"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
