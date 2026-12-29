import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { MarketReportPerson } from '@/api'
import { readSectionOwners, writeSectionOwners } from './sectionOwners'
import type { SectionOwnerMap } from './sectionOwners'

export type ReportSnippetContextValue = {
  jurisdictionId: number
  marketTable: string | null
  marketId: number | null
  canEdit: boolean
  stakeholders: MarketReportPerson[]
  decolorize: boolean
  expandedId: string | null
  setExpandedId: (id: string | null) => void
  openSnippet: (id: string) => void
  owners: SectionOwnerMap
  setOwner: (sectionId: string, personId: number | null) => void
  onTopicSaved: () => void
}

const ReportSnippetContext = createContext<ReportSnippetContextValue | null>(null)

export function ReportSnippetProvider({
  jurisdictionId,
  marketTable,
  marketId,
  canEdit,
  stakeholders,
  decolorize,
  onTopicSaved,
  children,
}: {
  jurisdictionId: number
  marketTable: string | null
  marketId: number | null
  canEdit: boolean
  stakeholders: MarketReportPerson[]
  decolorize: boolean
  onTopicSaved: () => void
  children: ReactNode
}) {
  const [expandedId, setExpandedId] = useState<string | null>(() => {
    const hash = window.location.hash.replace('#', '')
    return hash || null
  })
  const [owners, setOwners] = useState<SectionOwnerMap>(() => readSectionOwners(jurisdictionId))

  useEffect(() => {
    setOwners(readSectionOwners(jurisdictionId))
    const hash = window.location.hash.replace('#', '')
    setExpandedId(hash || null)
  }, [jurisdictionId])

  const setOwner = useCallback(
    (sectionId: string, personId: number | null) => {
      setOwners((current) => {
        const next = { ...current }
        if (personId === null) {
          delete next[sectionId]
        } else {
          next[sectionId] = personId
        }
        writeSectionOwners(jurisdictionId, next)
        return next
      })
    },
    [jurisdictionId],
  )

  const openSnippet = useCallback((id: string) => {
    setExpandedId(id)
    window.requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }, [])

  const value = useMemo(
    () => ({
      jurisdictionId,
      marketTable,
      marketId,
      canEdit,
      stakeholders,
      decolorize,
      expandedId,
      setExpandedId,
      openSnippet,
      owners,
      setOwner,
      onTopicSaved,
    }),
    [
      canEdit,
      decolorize,
      expandedId,
      jurisdictionId,
      marketId,
      marketTable,
      onTopicSaved,
      openSnippet,
      owners,
      setOwner,
      stakeholders,
    ],
  )

  return <ReportSnippetContext.Provider value={value}>{children}</ReportSnippetContext.Provider>
}

export function useReportSnippet(): ReportSnippetContextValue | null {
  return useContext(ReportSnippetContext)
}
