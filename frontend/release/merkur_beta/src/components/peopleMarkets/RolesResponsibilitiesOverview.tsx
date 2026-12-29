import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { PeopleMarketsGroups, PeopleMarketsPerson } from '@/api'
import { UserAvatar } from '@/components/user'
import { useI18n } from '@/i18n'
import { ORG_GROUP_LABELS } from './OrgGroupsView'
import type { OrgGroupKey } from './OrgGroupsView'
import { personLabel } from './format'
import { PanoramaPane } from './PanoramaPane'

const ROLE_RESPONSIBILITIES: Record<
  OrgGroupKey,
  { summary: string; responsibilities: string[] }
> = {
  product_organization: {
    summary: 'Owns product strategy, market prioritization, and cross-team delivery.',
    responsibilities: [
      'Define market product priorities',
      'Coordinate launches and roadmaps',
      'Align sales and design stakeholders',
    ],
  },
  sales: {
    summary: 'Owns commercial relationships and market coverage for jurisdictions.',
    responsibilities: [
      'Primary contact for assigned markets',
      'Track opportunities and partners',
      'Escalate market needs to product',
    ],
  },
  c_level: {
    summary: 'Sets direction and sponsors strategic market and product decisions.',
    responsibilities: [
      'Approve strategic initiatives',
      'Sponsor critical markets',
      'Resolve cross-org conflicts',
    ],
  },
  global_game_design: {
    summary: 'Guides global game systems and shared design standards.',
    responsibilities: [
      'Own global concept direction',
      'Share best practices across studios',
      'Review market-critical designs',
    ],
  },
  game_design: {
    summary: 'Creates and adapts game concepts for target markets.',
    responsibilities: [
      'Design concepts and variants',
      'Partner with development on delivery',
      'Support market-specific adaptations',
    ],
  },
  development: {
    summary: 'Builds, integrates, and maintains product platforms and games.',
    responsibilities: [
      'Deliver builds and releases',
      'Support technical readiness',
      'Maintain platform quality',
    ],
  },
  other: {
    summary: 'Supports markets with read access or specialized contributions.',
    responsibilities: [
      'Consume market insights',
      'Contribute specialist input',
      'Follow ownership decisions',
    ],
  },
}

const ORDER: OrgGroupKey[] = [
  'product_organization',
  'sales',
  'c_level',
  'global_game_design',
  'game_design',
  'development',
  'other',
]

export function RolesResponsibilitiesOverview({
  groups,
  marketCounts,
  decolorize,
  onSelectPerson,
}: {
  groups: PeopleMarketsGroups
  marketCounts: Map<number, number>
  decolorize: boolean
  onSelectPerson: (personId: number) => void
}) {
  const { t } = useI18n()

  return (
    <Box sx={{ mb: 4 }}>
      <Box sx={{ mb: 2.5, maxWidth: 720 }}>
        <Typography sx={{ fontWeight: 800, fontSize: { xs: 20, md: 24 }, mb: 0.75 }}>
          {t('peopleMarkets.rolesTitle', 'Roles & Responsibilities')}
        </Typography>
        <Typography color="text.secondary" sx={{ fontSize: 14, lineHeight: 1.5 }}>
          {t(
            'peopleMarkets.rolesIntro',
            'Who owns what across People & Markets. Select a person to open their market assignments.',
          )}
        </Typography>
      </Box>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(3, minmax(0, 1fr))' },
          gap: 2.5,
        }}
      >
        {ORDER.map((key) => {
          const people = groups[key] ?? []
          const meta = ROLE_RESPONSIBILITIES[key]
          return (
            <PanoramaPane
              key={key}
              title={ORG_GROUP_LABELS[key]}
              hint={meta.summary}
              count={people.length}
              sx={{ height: 'auto', minHeight: 220 }}
            >
              <Box sx={{ px: 2, pb: 1.5 }}>
                <Box component="ul" sx={{ m: 0, pl: 2.25, mb: 1.5, color: 'text.secondary', fontSize: 13 }}>
                  {meta.responsibilities.map((item) => (
                    <Box component="li" key={item} sx={{ mb: 0.35 }}>
                      {item}
                    </Box>
                  ))}
                </Box>
                {people.length === 0 ? (
                  <Typography sx={{ color: 'text.secondary', fontSize: 13 }}>
                    {t('peopleMarkets.noPeopleInRole', 'No people in this role yet.')}
                  </Typography>
                ) : (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                    {people.slice(0, 6).map((person) => (
                      <PersonRow
                        key={person.ID}
                        person={person}
                        markets={marketCounts.get(person.ID) ?? 0}
                        decolorize={decolorize}
                        onSelect={() => onSelectPerson(person.ID)}
                      />
                    ))}
                    {people.length > 6 ? (
                      <Typography sx={{ color: 'text.secondary', fontSize: 12, pt: 0.5 }}>
                        {t('peopleMarkets.morePeople', '+{count} more', { count: people.length - 6 })}
                      </Typography>
                    ) : null}
                  </Box>
                )}
              </Box>
            </PanoramaPane>
          )
        })}
      </Box>
    </Box>
  )
}

function PersonRow({
  person,
  markets,
  decolorize,
  onSelect,
}: {
  person: PeopleMarketsPerson
  markets: number
  decolorize: boolean
  onSelect: () => void
}) {
  return (
    <Box
      component="button"
      type="button"
      onClick={onSelect}
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        width: '100%',
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 1.5,
        bgcolor: 'background.paper',
        px: 1,
        py: 0.75,
        textAlign: 'left',
        cursor: 'pointer',
        '&:hover': { borderColor: 'info.main', bgcolor: 'rgba(0,159,227,0.04)' },
      }}
    >
      <UserAvatar user={person} decolorize={decolorize} />
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography sx={{ fontWeight: 700, fontSize: 13, lineHeight: 1.2 }} noWrap>
          {personLabel(person)}
        </Typography>
        <Typography color="text.secondary" sx={{ fontSize: 11 }} noWrap>
          {[person.role, person.jobtitle].filter(Boolean).join(' · ') || '—'}
        </Typography>
      </Box>
      <Typography sx={{ fontSize: 11, fontWeight: 700, color: 'text.secondary', flexShrink: 0 }}>
        {markets}
      </Typography>
    </Box>
  )
}
