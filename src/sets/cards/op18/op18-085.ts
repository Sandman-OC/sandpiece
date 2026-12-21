// OP18-085, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "OP18-085",
  name: "Cerberus",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "UC",
  setId: "OP18",
  cost: 1,
  power: 0,
  counter: 2000,
  attribute: "slash",
  traits: [
    "Holy Knights of God"
  ],
  printings: [
    {
      id: "OP18-085",
      rarity: "UC"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "returnThisToHand"
          }
        ],
        actions: [
          {
            action: "choice",
            options: [
              [
                {
                  action: "grantKeyword",
                  target: {
                    player: "self",
                    zones: [
                      "character"
                    ],
                    count: {
                      amount: 1,
                      upTo: true
                    },
                    filters: [
                      {
                        filter: "name",
                        value: "Saint Shamrock"
                      }
                    ]
                  },
                  keyword: "rush",
                  duration: "thisTurn"
                }
              ],
              [
                {
                  action: "grantKeyword",
                  target: {
                    player: "self",
                    zones: [
                      "character"
                    ],
                    count: {
                      amount: 1,
                      upTo: true
                    },
                    filters: [
                      {
                        filter: "name",
                        value: "Saint Shamrock"
                      }
                    ]
                  },
                  keyword: "banish",
                  duration: "thisTurn"
                }
              ],
              [
                {
                  action: "grantKeyword",
                  target: {
                    player: "self",
                    zones: [
                      "character"
                    ],
                    count: {
                      amount: 1,
                      upTo: true
                    },
                    filters: [
                      {
                        filter: "name",
                        value: "Saint Shamrock"
                      }
                    ]
                  },
                  keyword: "unblockable",
                  duration: "thisTurn"
                }
              ]
            ]
          }
        ],
        optional: true
      }
    ]
  }
} satisfies NewCardDefinition;
