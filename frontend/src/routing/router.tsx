import { lazy } from 'react'
import { tableFromBrowsePath } from '@/config/tablePages'
import { Navigate, createBrowserRouter, useLocation, useParams } from 'react-router-dom'
import { PublicOnlyLayout, ProtectedLayout } from './layouts'
import { routerBasename } from './basename'
import { APP_PATHS } from './paths'
import { RouteError } from './RouteError'
import { CypressPageMarker } from '@/testing/CypressPageMarker'

const LoginPage = lazy(() => import('@/pages/LoginPage'))
const ForgotPasswordPage = lazy(() => import('@/pages/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('@/pages/ResetPasswordPage'))
const PublicFeedbackPage = lazy(() => import('@/pages/PublicFeedbackPage'))
const HomePage = lazy(() => import('@/pages/HomePage'))
const TablesPage = lazy(() => import('@/pages/TablesPage'))
const TableBrowsePage = lazy(() =>
  import('@/pages/TableBrowsePage').then((module) => ({ default: module.TableBrowsePage })),
)
const PeopleMarketsPage = lazy(() => import('@/pages/PeopleMarketsPage'))
const MarketReportPage = lazy(() => import('@/pages/MarketReportPage'))
const ProductsPage = lazy(() => import('@/pages/ProductsPage'))
const ProductGamesListPage = lazy(() => import('@/pages/ProductGamesListPage'))
const ProductGamesDocsPackagePage = lazy(() => import('@/pages/ProductGamesDocsPackagePage'))
const ReleaseInformationSheetPage = lazy(() => import('@/pages/ReleaseInformationSheetPage'))
const CommunityPage = lazy(() => import('@/pages/CommunityPage'))
const DocsPage = lazy(() => import('@/pages/DocsPage'))
const HelpPage = lazy(() => import('@/pages/HelpPage'))
const FeedbackPage = lazy(() => import('@/pages/FeedbackPage'))
const FeedbackAdminPage = lazy(() => import('@/pages/FeedbackAdminPage'))
const AdminPage = lazy(() => import('@/pages/AdminPage'))
const UsersAdminPage = lazy(() => import('@/pages/UsersAdminPage'))
const RolesAdminPage = lazy(() => import('@/pages/RolesAdminPage'))
const AdminAttachmentsTrashPage = lazy(() => import('@/pages/AdminAttachmentsTrashPage'))
const AdminUserActivityPage = lazy(() => import('@/pages/AdminUserActivityPage'))
const AdminTableHistoryPage = lazy(() => import('@/pages/AdminTableHistoryPage'))
const AdminBasicStatsPage = lazy(() => import('@/pages/AdminOpsPages').then((module) => ({ default: module.AdminBasicStatsPage })))
const AdminActiveUsersPage = lazy(() => import('@/pages/AdminOpsPages').then((module) => ({ default: module.AdminActiveUsersPage })))
const AdminConstraintsPage = lazy(() => import('@/pages/AdminOpsPages').then((module) => ({ default: module.AdminConstraintsPage })))
const AdminFindAttachmentPage = lazy(() => import('@/pages/AdminOpsPages').then((module) => ({ default: module.AdminFindAttachmentPage })))
const ProfilePage = lazy(() => import('@/pages/ProfilePage'))
const AuthenticatorPage = lazy(() => import('@/pages/AuthenticatorPage'))
const AdminAuthenticatorPage = lazy(() => import('@/pages/AdminAuthenticatorPage'))
const ReportsPage = lazy(() => import('@/pages/ReportsPage'))
const LatestChangesPage = lazy(() => import('@/pages/LatestChangesPage'))
const InstallationsReportPage = lazy(() => import('@/pages/InstallationsReportPage'))
const FocusGroupsReportPage = lazy(() => import('@/pages/FocusGroupsReportPage'))
const IssuesReportPage = lazy(() => import('@/pages/IssuesReportPage'))
const FieldTrialsPage = lazy(() => import('@/pages/FieldTrialsPage'))
const BusinessDevelopmentPage = lazy(() => import('@/pages/BusinessDevelopmentPage'))
const RoadmapPage = lazy(() => import('@/pages/RoadmapPage'))
const RoadmapDocsPage = lazy(() => import('@/pages/RoadmapDocsPage'))
const RoadmapAnalystPage = lazy(() => import('@/pages/RoadmapAnalystPage'))
const TeamRoadmapPage = lazy(() => import('@/pages/TeamRoadmapPage'))
const TasksPage = lazy(() => import('@/pages/TasksPage'))
const FindPage = lazy(() => import('@/pages/FindPage'))
const ScoutEventsPage = lazy(() => import('@/pages/ScoutEventsPage'))
const Ice2027Page = lazy(() => import('@/pages/Ice2027Page'))
const Ice2027EvaluationPage = lazy(() => import('@/pages/Ice2027EvaluationPage'))
const Ice2027AdminPage = lazy(() => import('@/pages/Ice2027AdminPage'))
const Ice2027DashboardPage = lazy(() => import('@/pages/Ice2027DashboardPage'))
const Ice2027DashboardGamePage = lazy(() => import('@/pages/Ice2027DashboardGamePage'))
const Ice2027ProgressPage = lazy(() => import('@/pages/Ice2027ProgressPage'))
const Ice2027WorkPage = lazy(() => import('@/pages/Ice2027WorkPage'))
const MerkuriosityPage = lazy(() => import('@/pages/MerkuriosityPage'))
const MerkuriosityWordsAdminPage = lazy(() => import('@/pages/MerkuriosityWordsAdminPage'))

function IceMediaRedirect() {
  const { search } = useLocation()
  return <Navigate to={{ pathname: '../work', search }} replace />
}

function DeeplinkRedirect() {
  const { search } = useLocation()
  if (new URLSearchParams(search).has('modex')) {
    return <Navigate to="/tables/cabinets?id=14" replace />
  }
  return <Navigate to={APP_PATHS.home} replace />
}

function TableBrowseRoute() {
  const { table } = useParams()
  const name = tableFromBrowsePath(`/tables/${table ?? ''}`)
  if (!name) {
    return <Navigate to={APP_PATHS.home} replace />
  }
  return <TableBrowsePage key={name} table={name} />
}

const basename = routerBasename()

export const router = createBrowserRouter(
  [
    {
      element: <CypressPageMarker />,
      errorElement: <RouteError />,
      children: [
    { path: 'share-feedback', element: <PublicFeedbackPage />, errorElement: <RouteError /> },
    {
      element: <PublicOnlyLayout />,
      errorElement: <RouteError />,
      children: [
        { path: 'login', element: <LoginPage /> },
        { path: 'forgot-password', element: <ForgotPasswordPage /> },
        { path: 'reset-password', element: <ResetPasswordPage /> },
      ],
    },
    {
      element: <ProtectedLayout />,
      errorElement: <RouteError />,
      children: [
        { index: true, element: <HomePage /> },
        {
          path: 'tables',
          children: [
            { index: true, element: <TablesPage /> },
            { path: ':table', element: <TableBrowseRoute /> },
          ],
        },
        {
          path: 'people-markets',
          children: [
            { index: true, element: <PeopleMarketsPage /> },
            { path: 'report', element: <MarketReportPage /> },
          ],
        },
        {
          path: 'products',
          children: [
            { index: true, element: <ProductsPage /> },
            { path: 'games-list', element: <ProductGamesListPage /> },
            { path: 'games-list/docs-package', element: <ProductGamesDocsPackagePage /> },
            { path: 'release-sheet', element: <ReleaseInformationSheetPage /> },
          ],
        },
        { path: 'community', element: <CommunityPage /> },
        { path: 'docs', element: <DocsPage /> },
        { path: 'help', element: <HelpPage /> },
        {
          path: 'feedback',
          children: [
            { index: true, element: <FeedbackPage /> },
            { path: 'admin', element: <FeedbackAdminPage /> },
          ],
        },
        {
          path: 'admin',
          children: [
            { index: true, element: <AdminPage /> },
            { path: 'users', element: <UsersAdminPage /> },
            { path: 'roles', element: <RolesAdminPage /> },
            { path: 'attachments-trash', element: <AdminAttachmentsTrashPage /> },
            { path: 'user-activity', element: <AdminUserActivityPage /> },
            { path: 'table-history', element: <AdminTableHistoryPage /> },
            { path: 'basic-stats', element: <AdminBasicStatsPage /> },
            { path: 'active-users', element: <AdminActiveUsersPage /> },
            { path: 'constraints', element: <AdminConstraintsPage /> },
            { path: 'find-attachment', element: <AdminFindAttachmentPage /> },
            { path: 'authenticator', element: <AdminAuthenticatorPage /> },
          ],
        },
        { path: 'profile', element: <ProfilePage /> },
        { path: 'profile/authenticator', element: <AuthenticatorPage /> },
        {
          path: 'reports',
          children: [
            { index: true, element: <ReportsPage /> },
            { path: 'latest-changes', element: <LatestChangesPage /> },
            { path: 'installations', element: <InstallationsReportPage /> },
            { path: 'focus-groups', element: <FocusGroupsReportPage /> },
            { path: 'issues', element: <IssuesReportPage /> },
          ],
        },
        {
          path: 'roadmap',
          children: [
            { index: true, element: <RoadmapPage /> },
            { path: 'games', element: <RoadmapPage /> },
            { path: 'docs', element: <RoadmapDocsPage /> },
            { path: 'analyst', element: <RoadmapAnalystPage /> },
          ],
        },
        { path: 'team-roadmap', element: <TeamRoadmapPage /> },
        { path: 'field-trials', element: <FieldTrialsPage /> },
        { path: 'business-development', element: <BusinessDevelopmentPage /> },
        { path: 'tasks', element: <TasksPage /> },
        { path: 'find', element: <FindPage /> },
        { path: 'deeplink', element: <DeeplinkRedirect /> },
        { path: 'scout/events', element: <ScoutEventsPage /> },
        {
          path: 'ice2027',
          children: [
            { index: true, element: <Ice2027Page /> },
            { path: 'evaluation', element: <Ice2027EvaluationPage /> },
            { path: 'admin', element: <Ice2027AdminPage /> },
            { path: 'dashboard', element: <Ice2027DashboardPage /> },
            { path: 'dashboard/game', element: <Ice2027DashboardGamePage /> },
            { path: 'progress', element: <Ice2027ProgressPage /> },
            { path: 'work', element: <Ice2027WorkPage /> },
            { path: 'media', element: <IceMediaRedirect /> },
          ],
        },
        {
          path: 'merkuriosity',
          children: [
            { index: true, element: <MerkuriosityPage /> },
            { path: 'words', element: <MerkuriosityWordsAdminPage /> },
          ],
        },
        { path: '*', element: <Navigate to={APP_PATHS.home} replace /> },
      ],
    },
      ],
    },
  ],
  { basename },
)
