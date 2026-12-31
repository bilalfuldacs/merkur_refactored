export { ApiError, apiFile, apiRequest, clearApiCache, downloadApiFile, downloadApiFilePost, getApiBaseUrl, isNetworkError, openApiPdf, subscribeLoading } from './client'
export { changeMyPassword, checkPasswordResetToken, completePasswordReset, deleteMyAvatar, getMe, getMyProfile, isLoginMfaChallenge, login, logout, requestPasswordReset, updateMyPreferences, uploadMyAvatar } from './auth'
export {
  cancelAuthenticatorSetup,
  cancelLoginMfa,
  confirmAuthenticatorSetup,
  disableAuthenticator,
  getAdminAuthenticatorUsers,
  getAuthenticatorStatus,
  regenerateAuthenticatorRecovery,
  resetAdminAuthenticator,
  startAuthenticatorSetup,
  verifyLoginMfa,
} from './authenticator'
export type { AuthenticatorSetup, AuthenticatorStatus, AuthenticatorUser } from './authenticator'
export { getTableView } from './tableView'
export { getTableRows, getTableRow, createTableRow, updateTableRow, deleteTableRow, precheckDeleteTableRow, getTableLookups, getTableRowHistory, exportTable } from './tableRows'
export { downloadTableAsset, getTableRowAssets, modifyTableAsset, uploadTableAsset, viewTableAsset } from './tableAssets'
export type { TableAssetClass, TableAssetFile, TableAssetFolder, TableAssetMoodBoard, TableAssetUploader, TableAssetsPayload } from './tableAssets'
export { emptyMatrix, getMatrixTemplate, parseMatrixValue, summarizeMatrix } from './matrixTemplate'
export type { MatrixValue } from './matrixTemplate'
export type {
  Paginated,
  TableRow,
  TableRowsQuery,
  RelationLookupOption,
  TableExportFormat,
  TableHistoryChange,
  TableHistoryEditor,
  TableHistoryRevision,
  DeleteReference,
} from './tableRows'
export type {
  AuthRole,
  AuthUser,
  ChangePasswordRequest,
  LoginMfaChallenge,
  LoginRequest,
  LoginResponse,
  LoginResult,
  NotificationPreference,
  ProfileLogin,
  ProfilePayload,
  ProfileStake,
  ProfileUpdate,
} from './auth'
export { getGlobalSearch } from './search'
export type { FindCategory, FindItem, FindPayload } from './search'
export { getHomeDashboard } from './homeDashboard'
export type { HomeCatalogItem, HomeChange, HomeDashboard, HomeEditor, HomePost, HomeReport, HomeTable } from './homeDashboard'
export { getLatestChanges, LATEST_CHANGES_COUNTS } from './latestChanges'
export type {
  LatestChangesColumn,
  LatestChangesCount,
  LatestChangesGroup,
  LatestChangesPayload,
  LatestChangesRow,
  LatestChangesTable,
} from './latestChanges'
export { getReportsCatalog } from './reportsCatalog'
export type { ReportsCatalog, ReportsCatalogGroup, ReportsCatalogReport } from './reportsCatalog'
export {
  bdAssetFilePath,
  createBdMarket,
  createBdSegment,
  getBdAssets,
  getBdHistory,
  getBusinessDevelopment,
  uploadBdAsset,
  updateBdMarket,
  updateBdSegment,
} from './businessDevelopment'
export type {
  BdJurisdiction,
  BdMarket,
  BdMarketInput,
  BdMutationResult,
  BdPayload,
  BdPresenceCode,
  BdRegion,
  BdRegionSegmentRow,
  BdRegionSegments,
  BdSegmentInput,
  BdSegmentOption,
  BdStatus,
  BdStatusCode,
} from './businessDevelopment'
export { getInstallationReport } from './installationReport'
export type {
  AvailabilityMarket,
  InstallationJurisdiction,
  InstallationReportPayload,
  InstallationReportPerson,
  InstallationReportRatings,
  InstallationReportTotals,
  InstallationReportVersion,
  InstallationSite,
} from './installationReport'
export { getTasks } from './tasks'
export type {
  TaskJurisdiction,
  TaskPerson,
  TaskRow,
  TaskStatus,
  TaskSubject,
  TasksPayload,
  TasksPeople,
  TasksTime,
} from './tasks'
export { getOnlineUsers } from './onlineUsers'
export type { OnlineUser, OnlineUsersResponse } from './onlineUsers'
export { getTablesCatalog } from './tablesCatalog'
export type { TablesCatalog, TablesCatalogGroup, TablesCatalogTable } from './tablesCatalog'
export { getPeopleMarkets } from './peopleMarkets'
export type {
  PeopleMarketsGroups,
  PeopleMarketsMarket,
  PeopleMarketsMarketRow,
  PeopleMarketsPayload,
  PeopleMarketsPerson,
  PeopleMarketsPersonRow,
} from './peopleMarkets'
export { getMarketReport, isLandbasedMarket, isOnlineMarket } from './marketReport'
export type {
  MarketReportAvailability,
  MarketReportChange,
  MarketReportCustomer,
  MarketReportLandbased,
  MarketReportMatrix,
  MarketReportMatrixCell,
  MarketReportOnline,
  MarketReportPayload,
  MarketReportPerson,
  MarketReportProperty,
  MarketReportSite,
  MarketReportSlice,
  MarketReportVersion,
} from './marketReport'
export {
  downloadProductGamesDocsPackage,
  getProductGamesDocsPackage,
  getProductGamesList,
  getProductPanorama,
  getProductPanoramaResolve,
  getReleaseInformationSheet,
} from './products'
export type {
  ProductBuild,
  ProductCompatibilityGroup,
  ProductFeature,
  ProductGame,
  ProductGamesDocsPackageFile,
  ProductGamesDocsPackagePayload,
  ProductGamesDocsPackageSelection,
  ProductHardwareComponent,
  ProductJurisdiction,
  ProductMarket,
  ProductMilestone,
  ProductPanoramaResponse,
  ProductPlatform,
  ProductScope,
  ProductStatus,
  ProductVersion,
  ReleaseInformationSheetPayload,
} from './products'
export { getHelpFaqs } from './faqs'
export type { FaqArticle, FaqEditor } from './faqs'
export { getRoadmap, getRoadmapAnalystData } from './roadmap'
export {
  addSihRoadmapComment,
  addSihRoadmapEditor,
  addSihRoadmapLink,
  addSihRoadmapQuarter,
  createSihRoadmapMilestone,
  deleteSihRoadmapAttachment,
  deleteSihRoadmapComment,
  deleteSihRoadmapEditor,
  deleteSihRoadmapLink,
  deleteSihRoadmapMilestone,
  deleteSihRoadmapQuarter,
  getSihRoadmap,
  getSihRoadmapEditors,
  moveSihRoadmapMilestone,
  updateSihRoadmapMilestone,
  uploadSihRoadmapAttachment,
} from './sihRoadmap'
export type {
  RoadmapGame,
  RoadmapGameStatus,
  RoadmapGameStatusKey,
  RoadmapJurisdictionPreset,
  RoadmapJurisdictionPresetKey,
  RoadmapLookup,
  RoadmapMilestone,
  RoadmapPayload,
  RoadmapPerson,
  RoadmapRow,
  RoadmapView,
} from './roadmap'
export type {
  SihRoadmapAttachment,
  SihRoadmapAuthor,
  SihRoadmapBoard,
  SihRoadmapComment,
  SihRoadmapCounts,
  SihRoadmapEditor,
  SihRoadmapEditorsResult,
  SihRoadmapLink,
  SihRoadmapMilestone,
  SihRoadmapMutation,
  SihRoadmapQuarter,
  SihRoadmapStatus,
} from './sihRoadmap'
export {
  createCommunityComment,
  createCommunityPost,
  deleteCommunityPost,
  getCommunityComments,
  getCommunityLikes,
  getCommunityPost,
  getCommunityPosts,
  getMentionablePeople,
  toggleCommunityBookmark,
  toggleCommunityLike,
  updateCommunityPost,
} from './community'
export type {
  CommunityComment,
  CommunityFeedView,
  CommunityPerson,
  CommunityPost,
  MentionablePerson,
} from './community'
export {
  createFeedback,
  createPublicFeedback,
  feedbackScreenshotPath,
  getAdminFeedback,
  getMyFeedback,
  openFeedbackScreenshot,
  updateFeedback,
} from './feedback'
export type { FeedbackInput, FeedbackPerson, FeedbackStatus, FeedbackSubmission, FeedbackType } from './feedback'
export {
  downloadFeedbackExport,
  getAdminAttachmentsTrash,
  getAdminTableHistory,
  ensureAdminTableHistory,
  getAdminBasicStats,
  getAdminActiveUsers,
  getAdminReferencingConstraints,
  findAdminAttachments,
  getAdminUserActivity,
  purgeAdminAttachmentsTrash,
} from './admin'
export type { AdminTableHistoryRow, AdminTrashItem, AdminUserActivityRow } from './admin'
export {
  createUser,
  deleteUser,
  getUsers,
  updateUser,
} from './users'
export type { AdminUser, UserCreateInput, UserUpdateInput } from './users'
export {
  createRole,
  deleteRole,
  getRoles,
  updateRole,
} from './roles'
export type { AdminRole, RoleInput, RoleUpdate } from './roles'
export {
  createMerkuriosityWord,
  deleteMerkuriosityWord,
  getMerkuriosityWords,
} from './merkuriosity'
export type { MerkuriosityWord } from './merkuriosity'
export {
  createStaticDoc,
  deleteStaticDoc,
  getStaticDocs,
  openStaticDocPdf,
  staticDocPdfPath,
  staticDocThumbnailPath,
  updateStaticDoc,
} from './docs'
export type { StaticDoc, StaticDocCreator, StaticDocInput } from './docs'
export {
  clearAccessToken,
  clearSession,
  expireSession,
  getAccessToken,
  getStoredUser,
  setAccessToken,
  setStoredUser,
  subscribeSessionExpired,
} from './session'
export {
  addIceCompetitor,
  addIceGame,
  deleteIceCompetitor,
  deleteIceGame,
  getIce2027,
  getIceAdmin,
  getIceDashboard,
  getIceDashboardGame,
  getIceEvaluation,
  getIceOpenQuestionnaire,
  getIceProgress,
  getIceQuestionnaire,
  downloadIceDashboardExport,
  addIceTeam,
  renameIceTeam,
  saveIceAttendants,
  saveIceEvaluation,
  saveIceOpenQuestionnaire,
  saveIceQuestionnaire,
  saveIceTeam,
  setIceAttendant,
  setIceTeamMembers,
  updateIceCompetitor,
  updateIceGame,
} from './ice2027'
export { createScoutEvent, getScoutAdminEvents, getScoutMenu, updateScoutEvent } from './scout'
export type { ScoutEventRecord, ScoutMenuEvent } from './scout'
export type {
  IceAdminPayload,
  IceAdminStats,
  IceBootstrap,
  IceCompetitor,
  IceEvalRow,
  IceEvaluationPayload,
  IceGame,
  IceMe,
  IceMultigameProduct,
  IcePerson,
  IceQuestionnaireHistory,
  IceQuestionnairePayload,
  IceQuestionnaireProducts,
  IceScoutProduct,
  IceStandardProduct,
  IceEvent,
  IceTeam,
  IceTeamMember,
  IceProgressGameCheck,
  IceProgressGameRow,
  IceProgressPayload,
  IceProgressPerson,
  IceProgressPhoto,
  IceProgressTeam,
} from './ice2027'
