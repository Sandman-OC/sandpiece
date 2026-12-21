// ST38-008, drafted from the official card list by scripts/draft-cards.ts.
import type { NewCardDefinition } from '../../define.ts';

export default {
  id: "ST38-008",
  name: "Mr.0(Crocodile)",
  cardType: "character",
  color: [
    "black"
  ],
  rarity: "SR",
  setId: "ST38",
  cost: 7,
  power: 7000,
  attribute: "special",
  traits: [
    "The Seven Warlords of the Sea",
    "Baroque Works"
  ],
  printings: [
    {
      id: "ST38-008",
      rarity: "SR"
    },
    {
      id: "ST38-008_p1",
      rarity: "SR"
    }
  ],
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "choice",
            options: [
              [
                {
                  action: "play",
                  source: {
                    player: "self",
                    zone: "trash"
                  },
                  count: {
                    amount: 1,
                    upTo: true
                  },
                  filters: [
                    {
                      filter: "cost",
                      comparison: "lte",
                      value: 5
                    },
                    {
                      filter: "trait",
                      value: "Baroque Works",
                      match: "includes"
                    },
                    {
                      filter: "cardCategory",
                      value: "character"
                    }
                  ]
                }
              ],
              [
                {
                  action: "ko",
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
                        value: 5
                      }
                    ]
                  }
                }
              ]
            ]
          }
        ]
      },
      {
        trigger: "onKo",
        actions: [
          {
            action: "choice",
            options: [
              [
                {
                  action: "play",
                  source: {
                    player: "self",
                    zone: "trash"
                  },
                  count: {
                    amount: 1,
                    upTo: true
                  },
                  filters: [
                    {
                      filter: "cost",
                      comparison: "lte",
                      value: 5
                    },
                    {
                      filter: "trait",
                      value: "Baroque Works",
                      match: "includes"
                    },
                    {
                      filter: "cardCategory",
                      value: "character"
                    }
                  ]
                }
              ],
              [
                {
                  action: "ko",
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
                        value: 5
                      }
                    ]
                  }
                }
              ]
            ]
          }
        ]
      }
    ]
  }
} satisfies NewCardDefinition;
