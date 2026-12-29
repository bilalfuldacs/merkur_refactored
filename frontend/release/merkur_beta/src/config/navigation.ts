import type { SvgIconComponent } from '@mui/icons-material'
import AdminPanelSettingsOutlinedIcon from '@mui/icons-material/AdminPanelSettingsOutlined'
import ArticleOutlinedIcon from '@mui/icons-material/ArticleOutlined'
import CasinoOutlinedIcon from '@mui/icons-material/CasinoOutlined'
import CelebrationOutlinedIcon from '@mui/icons-material/CelebrationOutlined'
import ChecklistOutlinedIcon from '@mui/icons-material/ChecklistOutlined'
import ConstructionOutlinedIcon from '@mui/icons-material/ConstructionOutlined'
import CropSquareOutlinedIcon from '@mui/icons-material/CropSquareOutlined'
import EmojiEventsOutlinedIcon from '@mui/icons-material/EmojiEventsOutlined'
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined'
import HelpOutlineOutlinedIcon from '@mui/icons-material/HelpOutlineOutlined'
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined'
import LightbulbOutlinedIcon from '@mui/icons-material/LightbulbOutlined'
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined'
import MapOutlinedIcon from '@mui/icons-material/MapOutlined'
import TimelineOutlinedIcon from '@mui/icons-material/TimelineOutlined'
import MemoryOutlinedIcon from '@mui/icons-material/MemoryOutlined'
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined'
import MoreVertIcon from '@mui/icons-material/MoreVert'
import PersonOutlinedIcon from '@mui/icons-material/PersonOutlined'
import RocketLaunchOutlinedIcon from '@mui/icons-material/RocketLaunchOutlined'
import SyncOutlinedIcon from '@mui/icons-material/SyncOutlined'
import TableChartOutlinedIcon from '@mui/icons-material/TableChartOutlined'
import TravelExploreOutlinedIcon from '@mui/icons-material/TravelExploreOutlined'
import TrendingUpOutlinedIcon from '@mui/icons-material/TrendingUpOutlined'
import PublicOutlinedIcon from '@mui/icons-material/PublicOutlined'
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined'
import WorkspacePremiumOutlinedIcon from '@mui/icons-material/WorkspacePremiumOutlined'
import type { AuthUser } from '@/api'
import type { ScoutMenuEvent } from '@/api/scout'
import type { Translate } from '@/i18n/translate'
import { APP_PATHS, ice2027HubPath } from '@/routing'

export const NAV_BREAKPOINTS = {
  /** Full icon+label bar; below this the hamburger drawer is used (phones + compact tablets). */
  desktop: 992,
  lg: 992,
  xl: 1200,
  xxl: 1400,
} as const

export type NavLabelBreakpoint = keyof Omit<typeof NAV_BREAKPOINTS, 'desktop'>
export type NavAction = 'logout'

export type NavLinkItem = {
  type?: 'item'
  id: string
  label: string
  description?: string
  icon?: SvgIconComponent
  emphasize?: boolean
  action?: NavAction
  path?: string
  children?: NavChild[]
}

export type NavDivider = {
  type: 'divider'
}

export type NavHeading = {
  type: 'heading'
  id: string
  label: string
}

export type NavChild = NavLinkItem | NavDivider | NavHeading

export type NavItem = {
  id: string
  label: string
  icon: SvgIconComponent
  emphasize?: boolean
  /** Show the text label from this viewport width; icons stay visible below it. */
  labelFrom?: NavLabelBreakpoint
  path?: string
  children?: NavChild[]
}

const passthrough: Translate = (_key, fallback = '') => fallback

export function getMainNavigation(
  user: AuthUser | null,
  scoutEvents: ScoutMenuEvent[] = [],
  translate: Translate = passthrough,
): NavItem[] {
  const displayName =
    user?.name_COMBINED?.trim() ||
    [user?.firstname, user?.lastname].filter(Boolean).join(' ') ||
    user?.username ||
    translate('nav.profileFallback', 'Profile')
  const roleName = user?.role?.name ?? translate('nav.noRole', 'No role')
  const isSuperuser = Boolean(user?.role?.['may_create-update-delete_system-items'])
  const visibleScoutEvents = scoutEvents.filter((event) => event.active)
  const exhibitionEvents = visibleScoutEvents.filter((event) => event.kind !== 'market_visit')
  const marketVisitEvents = visibleScoutEvents.filter((event) => event.kind === 'market_visit')
  const competitorChildren: NavChild[] = []
  if (exhibitionEvents.length > 0) {
    competitorChildren.push({
      type: 'heading',
      id: 'ci-exhibitions',
      label: translate('nav.exhibitions', 'Exhibitions'),
    })
    competitorChildren.push(
      ...exhibitionEvents.map((event) => ({
        id: `scout-${event.slug}`,
        label: event.name,
        path: ice2027HubPath(event.slug),
      })),
    )
  }
  if (marketVisitEvents.length > 0) {
    if (competitorChildren.length > 0) {
      competitorChildren.push({ type: 'divider' })
    }
    competitorChildren.push({
      type: 'heading',
      id: 'ci-visits',
      label: translate('nav.marketVisits', 'Market Visits'),
    })
    competitorChildren.push(
      ...marketVisitEvents.map((event) => ({
        id: `scout-${event.slug}`,
        label: event.name,
        path: ice2027HubPath(event.slug),
      })),
    )
  }

  return [
    {
      id: 'people-markets',
      label: translate('nav.peopleMarkets', 'People & Markets'),
      icon: GroupsOutlinedIcon,
      labelFrom: 'xl',
      path: APP_PATHS.peopleMarkets,
    },
    {
      id: 'products',
      label: translate('nav.products', 'Products'),
      icon: Inventory2OutlinedIcon,
      labelFrom: 'xl',
      path: APP_PATHS.products,
    },
    {
      id: 'roadmap',
      label: translate('nav.roadmap', 'Roadmap'),
      icon: MapOutlinedIcon,
      labelFrom: 'xxl',
      path: APP_PATHS.roadmap,
      children: [
        { id: 'roadmap-team', label: translate('nav.roadmapTeam', 'SIH Roadmap'), icon: TimelineOutlinedIcon, path: APP_PATHS.teamRoadmap },
        { type: 'divider' },
        { id: 'roadmap-games', label: translate('nav.roadmapGames', '… by Games'), path: APP_PATHS.roadmapGames },
        { id: 'roadmap-versions', label: translate('nav.roadmapVersions', '… by Versions'), path: APP_PATHS.roadmap },
        { type: 'divider' },
        { id: 'roadmap-docs', label: translate('nav.roadmapDocs', 'Roadmap Docs'), path: APP_PATHS.roadmapDocs },
        { type: 'divider' },
        { id: 'roadmap-analyst', label: translate('nav.roadmapAnalyst', 'Roadmap Analyst (BETA)'), path: APP_PATHS.roadmapAnalyst },
      ],
    },
    ...(competitorChildren.length > 0
      ? [
          {
            id: 'competitor-intelligence',
            label: translate('nav.competitorIntelligence', 'Competitive Intelligence'),
            icon: TravelExploreOutlinedIcon,
            labelFrom: 'xl' as const,
            path: ice2027HubPath(visibleScoutEvents[0]?.slug),
            children: competitorChildren,
          },
        ]
      : []),
    {
      id: 'reports',
      label: translate('nav.reports', 'Reports'),
      icon: ArticleOutlinedIcon,
      labelFrom: 'xxl',
      path: APP_PATHS.reports,
      children: [
        { id: 'reports-all', label: translate('nav.allReports', 'All Reports'), path: APP_PATHS.reports },
        { type: 'divider' },
        { id: 'reports-installations', label: translate('nav.installations', 'Installations'), icon: RocketLaunchOutlinedIcon, path: APP_PATHS.installationsReport },
        { id: 'reports-latest-changes', label: translate('nav.latestChanges', 'Latest Changes'), icon: SyncOutlinedIcon, path: APP_PATHS.latestChanges },
        { id: 'reports-field-trials', label: translate('nav.fieldTrials', 'Field Trials'), icon: ScienceOutlinedIcon, path: APP_PATHS.fieldTrials },
        { id: 'reports-business-development', label: translate('nav.globalOverview', 'Global Overview'), icon: PublicOutlinedIcon, path: APP_PATHS.businessDevelopment },
      ],
    },
    {
      id: 'tables',
      label: translate('nav.tables', 'Tables'),
      icon: TableChartOutlinedIcon,
      labelFrom: 'xxl',
      children: [
        { id: 'tables-all', label: translate('nav.allTables', 'All Tables'), path: '/tables' },
        { type: 'divider' },
        { id: 'tables-games', label: translate('nav.games', 'Games'), icon: CasinoOutlinedIcon, path: '/tables/games' },
        { id: 'tables-features', label: translate('nav.features', 'Features'), icon: WorkspacePremiumOutlinedIcon, path: '/tables/features' },
        { id: 'tables-versions', label: translate('nav.versions', 'Versions'), icon: Inventory2OutlinedIcon, path: '/tables/versions' },
        { id: 'tables-builds', label: translate('nav.builds', 'Builds'), icon: ConstructionOutlinedIcon, path: '/tables/builds' },
        { id: 'tables-dongles', label: translate('nav.dongles', 'Dongles'), icon: MemoryOutlinedIcon, path: '/tables/dongles' },
        { type: 'divider' },
        { id: 'tables-cabinets', label: translate('nav.cabinets', 'Cabinets'), icon: CropSquareOutlinedIcon, path: '/tables/cabinets' },
        { type: 'divider' },
        { id: 'tables-availabilities', label: translate('nav.availabilities', 'Availabilities'), icon: ChecklistOutlinedIcon, path: '/tables/availabilities' },
        { id: 'tables-installations', label: translate('nav.installations', 'Installations'), icon: RocketLaunchOutlinedIcon, path: '/tables/installations' },
        { id: 'tables-releases', label: translate('nav.releases', 'Releases'), icon: CelebrationOutlinedIcon, path: '/tables/releases' },
        { type: 'divider' },
        { id: 'tables-markets-landbased', label: translate('nav.marketsLandbased', 'Mkts Land-Based'), icon: TrendingUpOutlinedIcon, path: '/tables/markets_landbased' },
        { id: 'tables-markets-online', label: translate('nav.marketsOnline', 'Mkts Online'), icon: TrendingUpOutlinedIcon, path: '/tables/markets_online' },
      ],
    },
    {
      id: 'docs',
      label: translate('nav.docs', 'Docs'),
      icon: MenuBookOutlinedIcon,
      labelFrom: 'xxl',
      path: APP_PATHS.docs,
    },
    {
      id: 'more',
      label: translate('nav.more', 'More'),
      icon: MoreVertIcon,
      labelFrom: 'xl',
      children: [
        {
          id: 'profile',
          label: displayName,
          description: roleName,
          icon: PersonOutlinedIcon,
          path: APP_PATHS.profile,
        },
        { id: 'logout', label: translate('nav.logout', 'Log out'), icon: LogoutOutlinedIcon, action: 'logout' },
        { type: 'divider' },
        { id: 'feedback', label: translate('nav.feedback', 'Feedback'), icon: LightbulbOutlinedIcon, path: APP_PATHS.feedback },
        { id: 'help', label: translate('nav.help', 'Help & FAQ'), icon: HelpOutlineOutlinedIcon, path: APP_PATHS.help },
        ...(isSuperuser
          ? [{ id: 'admin', label: translate('nav.admin', 'Admin'), icon: AdminPanelSettingsOutlinedIcon, path: APP_PATHS.admin }]
          : []),
        { type: 'divider' },
        {
          id: 'merkuriosity',
          label: translate('nav.merkuriosity', 'MERKURiosity Daily Quiz'),
          icon: EmojiEventsOutlinedIcon,
          path: APP_PATHS.merkuriosity,
        },
      ],
    },
  ]
}
