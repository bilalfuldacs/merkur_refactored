export type LinkedCreateStep =
  | {
      key: string
      kind: 'fixed'
      table: string
      label: string
      /** FK column to preset from a previous step's saved ID */
      foreignKey?: string
      /** Step key whose saved ID fills `foreignKey` */
      fromStepKey?: string
    }
  | {
      key: string
      kind: 'marketBySegment'
      label: string
      foreignKey: string
      fromStepKey: string
    }

export type LinkedCreateChain = {
  id: string
  rootTable: string
  label: string
  steps: LinkedCreateStep[]
}

export const linkedCreateChains: LinkedCreateChain[] = [
  {
    id: 'jurisdiction-market-venue',
    rootTable: 'jurisdictions',
    label: 'Jurisdiction → Market → Venue',
    steps: [
      { key: 'jurisdiction', kind: 'fixed', table: 'jurisdictions', label: 'Jurisdiction' },
      {
        key: 'market',
        kind: 'marketBySegment',
        label: 'Market',
        foreignKey: 'jurisdiction_ID',
        fromStepKey: 'jurisdiction',
      },
      {
        key: 'venue',
        kind: 'fixed',
        table: 'venues',
        label: 'Venue',
        foreignKey: 'jurisdiction_ID',
        fromStepKey: 'jurisdiction',
      },
    ],
  },
  {
    id: 'game-concept-game',
    rootTable: 'game_concepts',
    label: 'Game Concept → Game',
    steps: [
      { key: 'concept', kind: 'fixed', table: 'game_concepts', label: 'Game Concept' },
      {
        key: 'game',
        kind: 'fixed',
        table: 'games',
        label: 'Game',
        foreignKey: 'concept_ID',
        fromStepKey: 'concept',
      },
    ],
  },
]

export function linkedCreateChainForTable(table: string): LinkedCreateChain | null {
  return linkedCreateChains.find((chain) => chain.rootTable === table) ?? null
}

export function marketTableForSegment(segment: unknown): 'markets_landbased' | 'markets_online' | null {
  const value = String(segment ?? '')
    .trim()
    .toLowerCase()
  if (value === 'land-based' || value === 'landbased') {
    return 'markets_landbased'
  }
  if (value === 'online') {
    return 'markets_online'
  }
  return null
}
