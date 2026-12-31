<?php

use App\Http\Controllers\Api\AdminAttachmentsTrashController;
use App\Http\Controllers\Api\AdminOpsController;
use App\Http\Controllers\Api\AdminTableHistoryController;
use App\Http\Controllers\Api\AdminUserActivityController;
use App\Http\Controllers\Api\AdminAuthenticatorController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\AuthenticatorController;
use App\Http\Controllers\Api\LoginMfaController;
use App\Http\Controllers\Api\PasswordResetController;
use App\Http\Controllers\Api\CommunityCommentController;
use App\Http\Controllers\Api\CommunityPostController;
use App\Http\Controllers\Api\FeedbackSubmissionController;
use App\Http\Controllers\Api\BusinessDevelopmentController;
use App\Http\Controllers\Api\FieldTrialController;
use App\Http\Controllers\Api\FocusGroupsReportController;
use App\Http\Controllers\Api\GlobalSearchController;
use App\Http\Controllers\Api\HomeDashboardController;
use App\Http\Controllers\Api\Ice2027AdminController;
use App\Http\Controllers\Api\Ice2027Controller;
use App\Http\Controllers\Api\InstallationReportController;
use App\Http\Controllers\Api\IssuesReportController;
use App\Http\Controllers\Api\LatestChangesController;
use App\Http\Controllers\Api\MarsApiController;
use App\Http\Controllers\Api\ReportsCatalogController;
use App\Http\Controllers\Api\MerkuriosityController;
use App\Http\Controllers\Api\MerkuriosityDictionaryController;
use App\Http\Controllers\Api\MerkuriosityWordController;
use App\Http\Controllers\Api\OnlineUserController;
use App\Http\Controllers\Api\MarketReportController;
use App\Http\Controllers\Api\PeopleMarketsController;
use App\Http\Controllers\Api\ProductGamesDocsPackageController;
use App\Http\Controllers\Api\ProductGamesListController;
use App\Http\Controllers\Api\ProductPanoramaController;
use App\Http\Controllers\Api\ReleaseInformationSheetController;
use App\Http\Controllers\Api\RoadmapController;
use App\Http\Controllers\Api\SihRoadmapController;
use App\Http\Controllers\Api\RoleController;
use App\Http\Controllers\Api\ScoutEventController;
use App\Http\Controllers\Api\ScoutRemindController;
use App\Http\Controllers\Api\StaticDocController;
use App\Http\Controllers\Api\StaticFaqController;
use App\Http\Controllers\Api\MatrixTemplateLookupController;
use App\Http\Controllers\Api\TableAssetsController;
use App\Http\Controllers\Api\VirtualAssetsController;
use App\Http\Controllers\Api\TableRowsController;
use App\Http\Controllers\Api\TasksController;
use App\Http\Controllers\Api\TablesCatalogController;
use App\Http\Controllers\Api\TableViewSchemaController;
use App\Http\Controllers\Api\TranslationController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Route;

Route::middleware('throttle:api')->group(function () {
    Route::get('/translations', [TranslationController::class, 'index']);
    Route::get('/translations/{locale}', [TranslationController::class, 'show'])
        ->where('locale', '[a-z]{2}');
});

Route::post('/login', [AuthController::class, 'store'])->middleware('throttle:login');
Route::post('/login/mfa', [LoginMfaController::class, 'store'])->middleware('throttle:login');
Route::post('/login/mfa/cancel', [LoginMfaController::class, 'destroy'])->middleware('throttle:login');
Route::post('/password/forgot', [PasswordResetController::class, 'forgot'])->middleware('throttle:password-reset');
Route::get('/password/reset', [PasswordResetController::class, 'show'])->middleware('throttle:password-reset');
Route::post('/password/reset', [PasswordResetController::class, 'reset'])->middleware('throttle:password-reset');
Route::get('/scout/remind', ScoutRemindController::class)->middleware('throttle:30,1');
Route::post('/public/feedback', [FeedbackSubmissionController::class, 'storePublic'])->middleware('throttle:api');

Route::prefix('mars')->middleware(\App\Http\Middleware\AuthenticateMarsToken::class)->group(function () {
    Route::get('/', [MarsApiController::class, 'index']);
    Route::get('business-partners', [MarsApiController::class, 'businessPartners']);
    Route::get('venues', [MarsApiController::class, 'venues']);
    Route::get('versions', [MarsApiController::class, 'versions']);
});

Route::middleware(['auth:sanctum', 'throttle:api'])->group(function () {
    Route::get('/me', [AuthController::class, 'show']);
    Route::get('/me/profile', [AuthController::class, 'profile']);
    Route::patch('/me', [AuthController::class, 'update']);
    Route::post('/me/password', [AuthController::class, 'password']);
    Route::get('/me/avatar', [AuthController::class, 'avatar']);
    Route::get('/users/{user}/avatar', [AuthController::class, 'userAvatar'])->whereNumber('user');
    Route::post('/me/avatar', [AuthController::class, 'uploadAvatar']);
    Route::delete('/me/avatar', [AuthController::class, 'destroyAvatar']);
    Route::post('/logout', [AuthController::class, 'destroy']);
    Route::get('/me/authenticator', [AuthenticatorController::class, 'show']);
    Route::post('/me/authenticator/start', [AuthenticatorController::class, 'start']);
    Route::post('/me/authenticator/cancel', [AuthenticatorController::class, 'cancel']);
    Route::post('/me/authenticator/confirm', [AuthenticatorController::class, 'confirm']);
    Route::post('/me/authenticator/disable', [AuthenticatorController::class, 'disable']);
    Route::post('/me/authenticator/recovery', [AuthenticatorController::class, 'recovery']);
    Route::get('/people-markets', [PeopleMarketsController::class, 'index']);
    Route::get('/people-markets/report', [MarketReportController::class, 'show']);
    Route::get('/online-users', [OnlineUserController::class, 'index']);
    Route::get('/home-dashboard', [HomeDashboardController::class, 'index']);
    Route::get('/search', [GlobalSearchController::class, 'index']);
    Route::get('/reports-catalog', [ReportsCatalogController::class, 'index']);
    Route::get('/reports/latest-changes', [LatestChangesController::class, 'index']);
    Route::get('/reports/installations', [InstallationReportController::class, 'show']);
    Route::get('/reports/focus-groups', [FocusGroupsReportController::class, 'show']);
    Route::get('/reports/issues', [IssuesReportController::class, 'show']);
    Route::get('/business-development', [BusinessDevelopmentController::class, 'show']);
    Route::post('/business-development/create-market', [BusinessDevelopmentController::class, 'createMarket']);
    Route::post('/business-development/update-market', [BusinessDevelopmentController::class, 'updateMarket']);
    Route::post('/business-development/create-segment', [BusinessDevelopmentController::class, 'createSegment']);
    Route::post('/business-development/update-segment', [BusinessDevelopmentController::class, 'updateSegment']);
    Route::get('/business-development/{table}/{id}/assets', [BusinessDevelopmentController::class, 'assets'])
        ->where('table', 'bd_markets|bd_segments')
        ->whereNumber('id');
    Route::post('/business-development/{table}/{id}/assets', [BusinessDevelopmentController::class, 'storeAsset'])
        ->where('table', 'bd_markets|bd_segments')
        ->whereNumber('id');
    Route::get('/business-development/{table}/{id}/assets/file', [BusinessDevelopmentController::class, 'assetFile'])
        ->where('table', 'bd_markets|bd_segments')
        ->whereNumber('id');
    Route::get('/business-development/{table}/{id}/history', [BusinessDevelopmentController::class, 'history'])
        ->where('table', 'bd_markets|bd_segments')
        ->whereNumber('id');
    Route::get('/field-trials/lookups', [FieldTrialController::class, 'lookups']);
    Route::get('/field-trials/catalog', [FieldTrialController::class, 'catalog']);
    Route::put('/field-trials/catalog', [FieldTrialController::class, 'saveCatalog']);
    Route::get('/field-trials/assets', [FieldTrialController::class, 'assets']);
    Route::post('/field-trials/assets', [FieldTrialController::class, 'uploadAsset']);
    Route::get('/field-trials/assets/{id}/file', [FieldTrialController::class, 'assetFile'])->whereNumber('id');
    Route::delete('/field-trials/assets/{id}', [FieldTrialController::class, 'deleteAsset'])->whereNumber('id');
    Route::get('/tasks', [TasksController::class, 'index']);
    Route::get('/tables-catalog', [TablesCatalogController::class, 'index']);
    Route::get('/tables/{table}/view', [TableViewSchemaController::class, 'show'])
        ->where('table', '[A-Za-z_][A-Za-z0-9_]*');
    Route::get('/tables/{table}/columns/{column}/matrix-template', [MatrixTemplateLookupController::class, 'show'])
        ->where('table', '[A-Za-z_][A-Za-z0-9_]*')
        ->where('column', '[A-Za-z_][A-Za-z0-9_]*');
    Route::get('/tables/{table}/export', [TableRowsController::class, 'export'])
        ->where('table', '[A-Za-z_][A-Za-z0-9_]*');
    Route::get('/tables/{table}/lookups', [TableRowsController::class, 'lookups'])
        ->where('table', '[A-Za-z_][A-Za-z0-9_]*');
    Route::get('/tables/{table}/rows', [TableRowsController::class, 'index'])
        ->where('table', '[A-Za-z_][A-Za-z0-9_]*');
    Route::post('/tables/{table}/rows', [TableRowsController::class, 'store'])
        ->where('table', '[A-Za-z_][A-Za-z0-9_]*');
    Route::get('/tables/{table}/rows/{id}/history', [TableRowsController::class, 'history'])
        ->where('table', '[A-Za-z_][A-Za-z0-9_]*')
        ->whereNumber('id');
    Route::get('/virtual-tables/{table}/assets', [VirtualAssetsController::class, 'index'])
        ->where('table', 'roadmap');
    Route::post('/virtual-tables/{table}/assets', [VirtualAssetsController::class, 'store'])
        ->where('table', 'roadmap');
    Route::patch('/virtual-tables/{table}/assets', [VirtualAssetsController::class, 'update'])
        ->where('table', 'roadmap');
    Route::get('/virtual-tables/{table}/assets/file', [VirtualAssetsController::class, 'show'])
        ->where('table', 'roadmap');
    Route::get('/tables/{table}/rows/{id}/assets', [TableAssetsController::class, 'index'])
        ->where('table', '[A-Za-z_][A-Za-z0-9_]*')
        ->whereNumber('id');
    Route::post('/tables/{table}/rows/{id}/assets', [TableAssetsController::class, 'store'])
        ->where('table', '[A-Za-z_][A-Za-z0-9_]*')
        ->whereNumber('id');
    Route::patch('/tables/{table}/rows/{id}/assets', [TableAssetsController::class, 'update'])
        ->where('table', '[A-Za-z_][A-Za-z0-9_]*')
        ->whereNumber('id');
    Route::get('/tables/{table}/rows/{id}/assets/file', [TableAssetsController::class, 'show'])
        ->where('table', '[A-Za-z_][A-Za-z0-9_]*')
        ->whereNumber('id');
    Route::get('/tables/{table}/rows/{id}/delete-precheck', [TableRowsController::class, 'deletePrecheck'])
        ->where('table', '[A-Za-z_][A-Za-z0-9_]*')
        ->whereNumber('id');
    Route::get('/tables/{table}/rows/{id}', [TableRowsController::class, 'show'])
        ->where('table', '[A-Za-z_][A-Za-z0-9_]*')
        ->whereNumber('id');
    Route::patch('/tables/{table}/rows/{id}', [TableRowsController::class, 'update'])
        ->where('table', '[A-Za-z_][A-Za-z0-9_]*')
        ->whereNumber('id');
    Route::delete('/tables/{table}/rows/{id}', [TableRowsController::class, 'destroy'])
        ->where('table', '[A-Za-z_][A-Za-z0-9_]*')
        ->whereNumber('id');

    Route::apiResource('users', UserController::class);
    Route::apiResource('roles', RoleController::class);
    Route::get('products/panorama/resolve', [ProductPanoramaController::class, 'resolveLink']);
    Route::get('products/panorama', [ProductPanoramaController::class, 'index']);
    Route::get('products/panorama/{version}', [ProductPanoramaController::class, 'show']);
    Route::get('products/games-list/{version}', [ProductGamesListController::class, 'show'])
        ->whereNumber('version');
    Route::get('products/games-list/{version}/docs-package', [ProductGamesDocsPackageController::class, 'show'])
        ->whereNumber('version');
    Route::post('products/games-list/{version}/docs-package', [ProductGamesDocsPackageController::class, 'download'])
        ->whereNumber('version');
    Route::get('releases/{release}/information-sheet', [ReleaseInformationSheetController::class, 'show'])
        ->whereNumber('release');
    Route::get('roadmap', [RoadmapController::class, 'index']);
    Route::get('roadmap/analyst-data', [RoadmapController::class, 'analystData']);
    Route::get('sih-roadmap', [SihRoadmapController::class, 'index']);
    Route::post('sih-roadmap/milestones', [SihRoadmapController::class, 'store']);
    Route::patch('sih-roadmap/milestones/{milestone}', [SihRoadmapController::class, 'update'])->whereNumber('milestone');
    Route::delete('sih-roadmap/milestones/{milestone}', [SihRoadmapController::class, 'destroy'])->whereNumber('milestone');
    Route::post('sih-roadmap/milestones/{milestone}/move', [SihRoadmapController::class, 'move'])->whereNumber('milestone');
    Route::post('sih-roadmap/quarters', [SihRoadmapController::class, 'storeQuarter']);
    Route::delete('sih-roadmap/quarters/{quarter}', [SihRoadmapController::class, 'destroyQuarter'])->whereNumber('quarter');
    Route::get('sih-roadmap/editors', [SihRoadmapController::class, 'editors']);
    Route::post('sih-roadmap/editors', [SihRoadmapController::class, 'storeEditor']);
    Route::delete('sih-roadmap/editors/{editor}', [SihRoadmapController::class, 'destroyEditor'])->whereNumber('editor');
    Route::post('sih-roadmap/milestones/{milestone}/links', [SihRoadmapController::class, 'storeLink'])->whereNumber('milestone');
    Route::delete('sih-roadmap/milestones/{milestone}/links/{link}', [SihRoadmapController::class, 'destroyLink'])->whereNumber('milestone')->whereNumber('link');
    Route::post('sih-roadmap/milestones/{milestone}/comments', [SihRoadmapController::class, 'storeComment'])->whereNumber('milestone');
    Route::delete('sih-roadmap/milestones/{milestone}/comments/{comment}', [SihRoadmapController::class, 'destroyComment'])->whereNumber('milestone')->whereNumber('comment');
    Route::post('sih-roadmap/milestones/{milestone}/attachments', [SihRoadmapController::class, 'storeAttachment'])->whereNumber('milestone');
    Route::delete('sih-roadmap/milestones/{milestone}/attachments/{attachment}', [SihRoadmapController::class, 'destroyAttachment'])->whereNumber('milestone')->whereNumber('attachment');
    Route::get('sih-roadmap/milestones/{milestone}/attachments/{attachment}', [SihRoadmapController::class, 'showAttachment'])->whereNumber('milestone')->whereNumber('attachment');
    Route::get('help/faqs', [StaticFaqController::class, 'help']);
    Route::apiResource('static-faqs', StaticFaqController::class)
        ->parameters(['static-faqs' => 'staticFaq']);
    Route::get('community/mentionables', [CommunityPostController::class, 'mentionables']);
    Route::get('community-posts/{dynamicPost}/preview', [CommunityPostController::class, 'preview']);
    Route::apiResource('community-posts', CommunityPostController::class)
        ->parameters(['community-posts' => 'dynamicPost']);
    Route::post('community-posts/{dynamicPost}/like', [CommunityPostController::class, 'toggleLike']);
    Route::post('community-posts/{dynamicPost}/dislike', [CommunityPostController::class, 'toggleDislike']);
    Route::post('community-posts/{dynamicPost}/bookmark', [CommunityPostController::class, 'toggleBookmark']);
    Route::get('community-posts/{dynamicPost}/likes', [CommunityPostController::class, 'likes']);
    Route::get('community-posts/{dynamicPost}/dislikes', [CommunityPostController::class, 'dislikes']);
    Route::apiResource('community-posts.comments', CommunityCommentController::class)
        ->parameters([
            'community-posts' => 'dynamicPost',
            'comments' => 'dynamicComment',
        ]);
    Route::post('static-docs/{staticDoc}', [StaticDocController::class, 'update'])
        ->whereNumber('staticDoc');
    Route::apiResource('static-docs', StaticDocController::class)
        ->parameters(['static-docs' => 'staticDoc']);
    Route::get('static-docs/{staticDoc}/thumbnail', [StaticDocController::class, 'thumbnail']);
    Route::get('static-docs/{staticDoc}/pdf', [StaticDocController::class, 'pdf']);
    Route::get('feedback-submissions/export', [FeedbackSubmissionController::class, 'export']);
    Route::get('feedback-submissions/{feedbackSubmission}/screenshot', [FeedbackSubmissionController::class, 'screenshot'])
        ->whereNumber('feedbackSubmission');
    Route::apiResource('feedback-submissions', FeedbackSubmissionController::class)
        ->parameters(['feedback-submissions' => 'feedbackSubmission']);

    Route::get('admin/attachments-trash', [AdminAttachmentsTrashController::class, 'index']);
    Route::post('admin/attachments-trash/purge', [AdminAttachmentsTrashController::class, 'destroy']);
    Route::get('admin/user-activity', [AdminUserActivityController::class, 'index']);
    Route::get('admin/table-history', [AdminTableHistoryController::class, 'index']);
    Route::post('admin/table-history/{table}', [AdminTableHistoryController::class, 'store'])
        ->where('table', '[A-Za-z_][A-Za-z0-9_]*');
    Route::get('admin/authenticator', [AdminAuthenticatorController::class, 'index']);
    Route::post('admin/authenticator/reset', [AdminAuthenticatorController::class, 'reset']);
    Route::get('admin/basic-stats', [AdminOpsController::class, 'stats']);
    Route::get('admin/active-users', [AdminOpsController::class, 'activeUsers']);
    Route::get('admin/referencing-constraints', [AdminOpsController::class, 'constraints']);
    Route::get('admin/attachments-find', [AdminOpsController::class, 'findAttachment']);
    Route::get('merkuriosity/daily-word', [MerkuriosityController::class, 'dailyWord']);
    Route::post('merkuriosity/guess', [MerkuriosityController::class, 'guess']);
    Route::apiResource('merkuriosity/words', MerkuriosityWordController::class)
        ->parameters(['words' => 'merkuriosityWord']);
    Route::apiResource('merkuriosity/dictionary', MerkuriosityDictionaryController::class)
        ->parameters(['dictionary' => 'merkuriosityDictionary']);

    Route::get('scout/events', [ScoutEventController::class, 'menu']);
    Route::get('scout/admin/events', [ScoutEventController::class, 'index']);
    Route::post('scout/admin/events', [ScoutEventController::class, 'store']);
    Route::patch('scout/admin/events/{event}', [ScoutEventController::class, 'update']);

    Route::get('ice2027', [Ice2027Controller::class, 'bootstrap']);
    Route::get('ice2027/questionnaire/open', [Ice2027Controller::class, 'openQuestionnaire']);
    Route::put('ice2027/questionnaire/open', [Ice2027Controller::class, 'saveOpenQuestionnaire']);
    Route::get('ice2027/questionnaire/{competitor}', [Ice2027Controller::class, 'questionnaire'])
        ->whereNumber('competitor');
    Route::put('ice2027/questionnaire/{competitor}', [Ice2027Controller::class, 'saveQuestionnaire'])
        ->whereNumber('competitor');
    Route::get('ice2027/evaluation', [Ice2027Controller::class, 'evaluation']);
    Route::put('ice2027/evaluation', [Ice2027Controller::class, 'saveEvaluation']);
    Route::get('ice2027/dashboard', [Ice2027Controller::class, 'dashboard']);
    Route::get('ice2027/dashboard/export', [Ice2027Controller::class, 'dashboardExport']);
    Route::get('ice2027/dashboard/game', [Ice2027Controller::class, 'dashboardGame']);
    Route::get('ice2027/progress', [Ice2027Controller::class, 'progress']);
    Route::get('ice2027/photo', [Ice2027Controller::class, 'photo']);
    Route::post('ice2027/photo', [Ice2027Controller::class, 'uploadPhoto']);
    Route::post('ice2027/photo/delete', [Ice2027Controller::class, 'deletePhoto']);
    Route::get('ice2027/work', [Ice2027Controller::class, 'work']);
    Route::get('ice2027/media', [Ice2027Controller::class, 'media']);
    Route::get('ice2027/game-media', [Ice2027Controller::class, 'gameMedia']);
    Route::post('ice2027/draft', [Ice2027Controller::class, 'saveDraft']);
    Route::get('ice2027/admin', [Ice2027AdminController::class, 'show']);
    Route::post('ice2027/admin/reminders', [Ice2027AdminController::class, 'sendReminders']);
    Route::put('ice2027/admin/attendants', [Ice2027AdminController::class, 'saveAttendants']);
    Route::patch('ice2027/admin/attendants/{user}', [Ice2027AdminController::class, 'setAttendant'])
        ->whereNumber('user');
    Route::post('ice2027/admin/teams', [Ice2027AdminController::class, 'storeTeam']);
    Route::patch('ice2027/admin/teams/{team}', [Ice2027AdminController::class, 'renameTeam'])
        ->whereNumber('team');
    Route::put('ice2027/admin/teams/{team}/members', [Ice2027AdminController::class, 'setMembers'])
        ->whereNumber('team');
    Route::post('ice2027/admin/competitors', [Ice2027AdminController::class, 'storeCompetitor']);
    Route::patch('ice2027/admin/competitors/{competitor}', [Ice2027AdminController::class, 'updateCompetitor'])
        ->whereNumber('competitor');
    Route::delete('ice2027/admin/competitors/{competitor}', [Ice2027AdminController::class, 'destroyCompetitor'])
        ->whereNumber('competitor');
    Route::post('ice2027/admin/games', [Ice2027AdminController::class, 'storeGame']);
    Route::patch('ice2027/admin/games/{game}', [Ice2027AdminController::class, 'updateGame'])
        ->whereNumber('game');
    Route::delete('ice2027/admin/games/{game}', [Ice2027AdminController::class, 'destroyGame'])
        ->whereNumber('game');
});
