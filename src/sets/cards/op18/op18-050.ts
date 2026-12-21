// OP18-050, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-050",
  name: "Mr.3 & Miss.Goldenweek",
  cardType: "character",
  color: [
    "blue"
  ],
  rarity: "R",
  setId: "OP18",
  cost: 5,
  power: 6000,
  counter: 1000,
  attribute: [
    "special",
    "wisdom"
  ],
  traits: [
    "Baroque Works"
  ],
  printings: [
    {
      id: "OP18-050",
      rarity: "R"
    }
  ],
  effects: {
    keywords: [
      "blocker"
    ],
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "leaderTrait",
            trait: "Baroque Works",
            match: "includes"
          }
        ],
        actions: [
          {
            action: "cannotAttack",
            target: {
              player: "opponent",
              zones: [
                "character"
              ],
              count: {
                amount: 1,
                upTo: true
              },
              filters: [
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 7
                }
              ]
            },
            duration: "untilEndOfOpponentNextEndPhase"
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
