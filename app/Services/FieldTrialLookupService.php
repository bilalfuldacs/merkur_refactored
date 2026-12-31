<?php

namespace App\Services;

use App\Models\User;
use App\Support\SchemaMemo;
use Illuminate\Support\Facades\DB;

class FieldTrialLookupService
{
    /**
     * @return array<string, mixed>
     */
    public function lookups(User $user): array
    {
        $allowed = $this->accessibleJurisdictionIds($user);
        $hasMarketStatus = SchemaMemo::hasTable('markets_landbased') && SchemaMemo::hasColumn('markets_landbased', 'field_trial_status');
        $marketSelect = ['j.ID', 'j.name_english', 'j.iso3166', 'j.flag'];
        $marketQuery = DB::table('jurisdictions as j')
            ->where('j.segment', 'land-based')
            ->whereNull('j.parent_ID')
            ->where('j.iso3166', 'not like', '(%')
            ->orderBy('j.name_english');
        $this->restrictJurisdictions($marketQuery, 'j.ID', $allowed);
        if (SchemaMemo::hasTable('markets_landbased')) {
            $marketQuery->leftJoin('markets_landbased as ml', 'ml.jurisdiction_ID', '=', 'j.ID');
            $marketSelect[] = 'ml.ID as market_ID';
            if ($hasMarketStatus) {
                $marketSelect[] = 'ml.field_trial_status';
            }
        }
        $markets = $marketQuery->get($marketSelect)
            ->map(fn ($row) => [
                'id' => (int) $row->ID,
                'name' => (string) $row->name_english,
                'iso' => (string) $row->iso3166,
                'flag' => (string) $row->flag,
                'marketId' => isset($row->market_ID) && $row->market_ID !== null ? (int) $row->market_ID : null,
                'fieldTrialStatus' => $hasMarketStatus && isset($row->field_trial_status) && $row->field_trial_status !== null && $row->field_trial_status !== ''
                    ? (string) $row->field_trial_status
                    : '',
            ])
            ->all();

        $partnerMarkets = [];
        $partnerNames = [];
        $venuePartners = DB::table('partners as p')
            ->join('venues as v', 'v.partner_ID', '=', 'p.ID')
            ->where('p.active', 1)
            ->whereNotNull('v.jurisdiction_ID');
        $this->restrictJurisdictions($venuePartners, 'v.jurisdiction_ID', $allowed);
        $venuePartners = $venuePartners->get(['p.ID', 'p.name', 'v.jurisdiction_ID']);
        $activityPartners = DB::table('partners as p')
            ->join('partner_activities as a', 'a.partner_ID', '=', 'p.ID')
            ->where('p.active', 1);
        $this->restrictJurisdictions($activityPartners, 'a.jurisdiction_ID', $allowed);
        $activityPartners = $activityPartners->get(['p.ID', 'p.name', 'a.jurisdiction_ID']);
        foreach ($venuePartners->concat($activityPartners) as $row) {
            $id = (int) $row->ID;
            $partnerNames[$id] = trim((string) $row->name);
            $partnerMarkets[$id][(int) $row->jurisdiction_ID] = true;
        }

        $partners = [];
        foreach ($partnerNames as $id => $name) {
            $marketIds = array_map('intval', array_keys($partnerMarkets[$id] ?? []));
            sort($marketIds);
            $partners[] = [
                'id' => $id,
                'name' => $name,
                'marketIds' => $marketIds,
            ];
        }
        usort($partners, static fn (array $a, array $b): int => strcasecmp($a['name'], $b['name']));

        $venueSelect = [
            'v.ID', 'v.name', 'v.city', 'v.street_address', 'v.partner_ID',
            'p.name as partner_name', 'v.jurisdiction_ID', 'j.name_english as market_name',
        ];
        if (SchemaMemo::hasColumn('venues', 'total_machines')) {
            $venueSelect[] = 'v.total_machines';
        }
        if (SchemaMemo::hasColumn('venues', 'field_trial_status')) {
            $venueSelect[] = 'v.field_trial_status';
        }
        if (SchemaMemo::hasColumn('venues', 'trial_contact')) {
            $venueSelect[] = 'v.trial_contact';
        }
        if (SchemaMemo::hasColumn('venues', 'field_trial_location')) {
            $venueSelect[] = 'v.field_trial_location';
        }

        $venueQuery = DB::table('venues as v')
            ->leftJoin('partners as p', 'p.ID', '=', 'v.partner_ID')
            ->leftJoin('jurisdictions as j', 'j.ID', '=', 'v.jurisdiction_ID')
            ->where('v.active', 1)
            ->orderBy('v.name')
            ->orderBy('v.ID');
        $this->restrictJurisdictions($venueQuery, 'v.jurisdiction_ID', $allowed);
        $venues = $venueQuery
            ->get($venueSelect)
            ->map(function ($row) {
                $city = trim((string) ($row->city ?? ''));
                $street = trim((string) ($row->street_address ?? ''));

                return [
                    'id' => (int) $row->ID,
                    'name' => (string) $row->name,
                    'city' => $city !== '' ? $city : $street,
                    'partnerId' => $row->partner_ID !== null ? (int) $row->partner_ID : null,
                    'partnerName' => $row->partner_name !== null ? trim((string) $row->partner_name) : '',
                    'marketId' => $row->jurisdiction_ID !== null ? (int) $row->jurisdiction_ID : null,
                    'marketName' => $row->market_name !== null ? (string) $row->market_name : '',
                    'fieldTrialStatus' => trim((string) ($row->field_trial_status ?? '')),
                    'trialContact' => trim((string) ($row->trial_contact ?? '')),
                    'totalMachines' => isset($row->total_machines) && $row->total_machines !== null && $row->total_machines !== ''
                        ? (int) $row->total_machines
                        : null,
                    'fieldTrialLocation' => (int) ($row->field_trial_location ?? 0) === 1,
                ];
            })
            ->all();

        $people = [];
        $rows = DB::table('dynamic__users')
            ->where('active', 1)
            ->orderBy('lastname')
            ->orderBy('firstname')
            ->get(['ID', 'firstname', 'lastname', 'jobtitle']);
        foreach ($rows as $row) {
            $name = trim((string) $row->firstname.' '.(string) $row->lastname);
            if ($name === '') {
                continue;
            }
            $people[] = [
                'id' => (int) $row->ID,
                'name' => $name,
                'jobtitle' => trim((string) ($row->jobtitle ?? '')),
            ];
        }

        return [
            'markets' => $markets,
            'partners' => $partners,
            'venues' => $venues,
            'people' => $people,
            'games' => $this->games(),
            'cabinets' => $this->cabinets(),
            'venueInstallations' => $this->venueInstallations($allowed),
            'trialGames' => $this->trialGames($allowed),
            'marketFacts' => $this->marketFacts($allowed),
            'updates' => $this->updates($allowed),
            'marsStatuses' => ['connection intended', 'installation', 'receiving data', 'issues MARS'],
        ];
    }

    /**
     * @return list<array{id: int, name: string, platform: string}>
     */
    private function games(): array
    {
        if (! SchemaMemo::hasTable('games')) {
            return [];
        }

        $gameNames = [];
        $games = [];
        $seen = [];
        $query = DB::table('games as g');
        if (SchemaMemo::hasTable('versions')) {
            $query->leftJoin('versions as v', 'v.ID', '=', 'g.version_from_ID');
        }
        if (SchemaMemo::hasTable('game_concepts')) {
            $query->leftJoin('game_concepts as gc', 'gc.ID', '=', 'g.concept_ID');
        }
        if (SchemaMemo::hasTable('platforms')) {
            $query->leftJoin('platforms as plat', 'plat.ID', '=', 'g.platform_ID');
        }
        $select = ['g.ID'];
        $select[] = SchemaMemo::hasTable('versions') ? 'v.name as version_name' : DB::raw("'' as version_name");
        $select[] = SchemaMemo::hasTable('game_concepts') ? 'gc.name as concept_name' : DB::raw("'' as concept_name");
        $select[] = SchemaMemo::hasTable('platforms') ? 'plat.name as platform_name' : DB::raw("'' as platform_name");

        foreach ($query->get($select) as $row) {
            $concept = trim((string) ($row->concept_name ?? ''));
            $version = trim((string) ($row->version_name ?? ''));
            $title = $concept !== '' ? $concept : ($this->isGameTitle($version) ? $version : '');
            if ($title === '') {
                continue;
            }
            $gameNames[(int) $row->ID] = $title;
            $key = strtolower($title);
            if (! isset($seen[$key])) {
                $seen[$key] = true;
                $games[] = [
                    'id' => (int) $row->ID,
                    'name' => $title,
                    'platform' => trim((string) ($row->platform_name ?? '')),
                ];
            }
        }

        if (SchemaMemo::hasTable('versions')) {
            foreach (DB::table('versions')->orderBy('name')->get(['ID', 'name']) as $row) {
                $name = trim((string) $row->name);
                if (! $this->isGameTitle($name) || isset($seen[strtolower($name)])) {
                    continue;
                }
                $seen[strtolower($name)] = true;
                $games[] = [
                    'id' => (int) $row->ID,
                    'name' => $name,
                    'platform' => '',
                ];
            }
        }

        usort($games, static fn (array $a, array $b): int => strcasecmp($a['name'], $b['name']));

        return $games;
    }

    /**
     * @return list<array{id: int, name: string, formFactor: string}>
     */
    private function cabinets(): array
    {
        if (! SchemaMemo::hasTable('cabinets')) {
            return [];
        }

        $select = ['ID', 'name'];
        if (SchemaMemo::hasColumn('cabinets', 'form_factor')) {
            $select[] = 'form_factor';
        }

        $cabinets = [];
        foreach (DB::table('cabinets')->orderBy('name')->get($select) as $row) {
            $name = trim((string) $row->name);
            if ($name === '') {
                continue;
            }
            $cabinets[] = [
                'id' => (int) $row->ID,
                'name' => $name,
                'formFactor' => trim((string) ($row->form_factor ?? '')),
            ];
        }

        return $cabinets;
    }

    /**
     * @return list<array<string, mixed>>
     */
    /**
     * @param  list<int>|null  $allowed
     * @return list<array<string, mixed>>
     */
    private function venueInstallations(?array $allowed): array
    {
        if (! SchemaMemo::hasTable('installations')) {
            return [];
        }

        $query = DB::table('installations as i')->whereNotNull('i.venue_ID');
        $this->restrictJurisdictions($query, 'i.jurisdiction_ID', $allowed);
        if (SchemaMemo::hasTable('versions')) {
            $query->leftJoin('versions as ver', 'ver.ID', '=', 'i.version_ID');
        }
        $select = ['i.venue_ID', 'i.live', 'i.test', 'i.planned', 'i.tech_rating'];
        $select[] = SchemaMemo::hasTable('versions') ? 'ver.name as version_name' : DB::raw("'' as version_name");

        $stats = [];
        foreach ($query->get($select) as $row) {
            $venueId = (int) $row->venue_ID;
            if (! isset($stats[$venueId])) {
                $stats[$venueId] = [
                    'venueId' => $venueId,
                    'live' => 0,
                    'test' => 0,
                    'planned' => 0,
                    'techRating' => null,
                    'games' => [],
                ];
            }
            $live = (int) ($row->live ?? 0);
            $test = (int) ($row->test ?? 0);
            $planned = (int) ($row->planned ?? 0);
            $stats[$venueId]['live'] += $live;
            $stats[$venueId]['test'] += $test;
            $stats[$venueId]['planned'] += $planned;
            $stats[$venueId]['techRating'] = $this->worseRating($stats[$venueId]['techRating'], $row->tech_rating ?? null);
            $title = trim((string) ($row->version_name ?? ''));
            if (! $this->isGameTitle($title) || ($live + $test + $planned) <= 0) {
                continue;
            }
            $key = strtolower($title);
            if (! isset($stats[$venueId]['games'][$key])) {
                $stats[$venueId]['games'][$key] = [
                    'name' => $title,
                    'live' => 0,
                    'test' => 0,
                    'planned' => 0,
                ];
            }
            $stats[$venueId]['games'][$key]['live'] += $live;
            $stats[$venueId]['games'][$key]['test'] += $test;
            $stats[$venueId]['games'][$key]['planned'] += $planned;
        }

        $rows = [];
        foreach ($stats as $stat) {
            $stat['games'] = array_values($stat['games']);
            $rows[] = $stat;
        }

        return $rows;
    }

    /**
     * @return list<array<string, mixed>>
     */
    /**
     * @param  list<int>|null  $allowed
     * @return list<array<string, mixed>>
     */
    private function trialGames(?array $allowed): array
    {
        if (! SchemaMemo::hasTable('field_trial_games')) {
            return [];
        }

        $gameNames = $this->gameNameMap();
        $statusNames = [];
        if (SchemaMemo::hasTable('config__statuses')) {
            foreach (DB::table('config__statuses')->get(['ID', 'name']) as $row) {
                $statusNames[(int) $row->ID] = trim((string) $row->name);
            }
        }

        $query = DB::table('field_trial_games as g')->orderBy('g.trial_date')->orderBy('g.ID');
        if (SchemaMemo::hasTable('venues')) {
            $query->leftJoin('venues as v', 'v.ID', '=', 'g.venue_ID');
            $this->restrictJurisdictions($query, 'v.jurisdiction_ID', $allowed);
        }
        if (SchemaMemo::hasTable('cabinets')) {
            $query->leftJoin('cabinets as c', 'c.ID', '=', 'g.cabinet_ID');
        }
        $select = [
            'g.ID', 'g.venue_ID', 'g.cabinet_ID', 'g.machine_count', 'g.trial_date',
            'g.general_status', 'g.status_update', 'g.mars_status', 'g.mars_status_update', 'g.remarks',
        ];
        $select[] = SchemaMemo::hasTable('cabinets') ? 'c.name as cabinet_name' : DB::raw("'' as cabinet_name");
        if (SchemaMemo::hasColumn('field_trial_games', 'game_ids')) {
            $select[] = 'g.game_ids';
        }
        if (SchemaMemo::hasColumn('field_trial_games', 'game_ID')) {
            $select[] = 'g.game_ID';
        }
        if (SchemaMemo::hasColumn('field_trial_games', 'concept_ID')) {
            $select[] = 'g.concept_ID';
        }

        $conceptNames = [];
        if (SchemaMemo::hasTable('game_concepts')) {
            foreach (DB::table('game_concepts')->get(['ID', 'name']) as $row) {
                $conceptNames[(int) $row->ID] = trim((string) $row->name);
            }
        }

        $rows = [];
        foreach ($query->get($select) as $row) {
            $titles = [];
            foreach ($this->gameIds($row->game_ids ?? null) as $gameId) {
                if (isset($gameNames[$gameId])) {
                    $titles[] = $gameNames[$gameId];
                }
            }
            $gameId = isset($row->game_ID) ? (int) $row->game_ID : 0;
            if ($gameId && isset($gameNames[$gameId])) {
                $titles[] = $gameNames[$gameId];
            }
            $conceptId = isset($row->concept_ID) ? (int) $row->concept_ID : 0;
            if ($conceptId && isset($conceptNames[$conceptId]) && $conceptNames[$conceptId] !== '') {
                $titles[] = $conceptNames[$conceptId];
            }
            $rawStatus = $row->general_status ?? '';
            $statusId = is_numeric($rawStatus) ? (int) $rawStatus : 0;
            $status = $statusId && isset($statusNames[$statusId])
                ? $statusNames[$statusId]
                : trim((string) $rawStatus);
            $rows[] = [
                'id' => (int) $row->ID,
                'venueId' => (int) $row->venue_ID,
                'games' => array_values(array_unique($titles)),
                'cabinet' => trim((string) ($row->cabinet_name ?? '')),
                'machineCount' => $row->machine_count !== null ? (int) $row->machine_count : null,
                'trialDate' => $row->trial_date !== null ? (string) $row->trial_date : '',
                'status' => $status,
                'statusUpdate' => trim((string) ($row->status_update ?? '')),
                'marsStatus' => trim((string) ($row->mars_status ?? '')),
                'marsUpdate' => trim((string) ($row->mars_status_update ?? '')),
                'remarks' => trim((string) ($row->remarks ?? '')),
            ];
        }

        return $rows;
    }

    /**
     * @return list<array<string, mixed>>
     */
    /**
     * @param  list<int>|null  $allowed
     * @return list<array<string, mixed>>
     */
    private function marketFacts(?array $allowed): array
    {
        if (! SchemaMemo::hasTable('markets_landbased')) {
            return [];
        }

        $hasStatus = SchemaMemo::hasColumn('markets_landbased', 'field_trial_status');
        $select = [
            'j.name_english as market_name', 'ml.notes', 'ml.immediate', 'ml.medium_term', 'ml.opportunities',
            'ml.top_competitors', 'ml.top_games', 'ml.top_games_comment', 'ml.key_perf_metrics', 'ml.key_perf_metrics_comment',
            'ml.emerging_competitors',
        ];
        if ($hasStatus) {
            $select[] = 'ml.field_trial_status';
        }

        $facts = [];
        $factsQuery = DB::table('markets_landbased as ml')
            ->join('jurisdictions as j', 'j.ID', '=', 'ml.jurisdiction_ID');
        $this->restrictJurisdictions($factsQuery, 'ml.jurisdiction_ID', $allowed);
        foreach ($factsQuery->get($select) as $row) {
            $facts[] = [
                'market' => (string) $row->market_name,
                'status' => $hasStatus ? trim((string) ($row->field_trial_status ?? '')) : '',
                'notes' => $this->plain($row->notes ?? '', 900),
                'immediate' => $this->plain($row->immediate ?? '', 900),
                'mediumTerm' => $this->plain($row->medium_term ?? '', 900),
                'opportunities' => $this->plain($row->opportunities ?? '', 700),
                'topGamesComment' => $this->plain($row->top_games_comment ?? '', 700),
                'perfComment' => $this->plain($row->key_perf_metrics_comment ?? '', 500),
                'emergingCompetitors' => $this->plain($row->emerging_competitors ?? '', 700),
                'topCompetitors' => $this->jsonRows($row->top_competitors ?? '', 6),
                'topGames' => $this->jsonRows($row->top_games ?? '', 8),
                'perfMetrics' => $this->jsonRows($row->key_perf_metrics ?? '', 9),
            ];
        }

        return $facts;
    }

    /**
     * @param  list<int>|null  $allowed
     * @return list<array<string, mixed>>
     */
    private function updates(?array $allowed): array
    {
        if (! SchemaMemo::hasTable('field_trial_updates')) {
            return [];
        }

        $updates = [];
        $updatesQuery = DB::table('field_trial_updates as u')
            ->leftJoin('jurisdictions as j', 'j.ID', '=', 'u.jurisdiction_ID')
            ->orderByDesc('u.mod_date')
            ->orderByDesc('u.ID');
        $this->restrictJurisdictions($updatesQuery, 'u.jurisdiction_ID', $allowed);
        foreach ($updatesQuery
            ->get([
                'u.ID', 'u.game_ID', 'u.jurisdiction_ID', 'j.name_english as market_name', 'u.scope', 'u.situation', 'u.outlook', 'u.issues',
                'u.risk_level', 'u.owner', 'u.update_status', 'u.target_resolution', 'u.operator_feedback', 'u.player_feedback',
            ]) as $row) {
            $updates[] = [
                'id' => (int) $row->ID,
                'gameId' => $row->game_ID !== null ? (int) $row->game_ID : null,
                'market' => (string) ($row->market_name ?? ''),
                'scope' => (string) ($row->scope ?? ''),
                'situation' => $this->plain($row->situation ?? '', 900),
                'outlook' => $this->plain($row->outlook ?? '', 900),
                'issues' => $this->plain($row->issues ?? '', 900),
                'risk' => trim((string) ($row->risk_level ?? '')),
                'owner' => trim((string) ($row->owner ?? '')),
                'status' => trim((string) ($row->update_status ?? '')),
                'target' => $row->target_resolution !== null ? (string) $row->target_resolution : '',
                'operatorFeedback' => $this->plain($row->operator_feedback ?? '', 700),
                'playerFeedback' => $this->plain($row->player_feedback ?? '', 700),
            ];
        }

        return $updates;
    }

    /**
     * @return array<int, string>
     */
    private function gameNameMap(): array
    {
        $names = [];
        foreach ($this->games() as $game) {
            $names[$game['id']] = $game['name'];
        }
        if (! SchemaMemo::hasTable('games')) {
            return $names;
        }
        $query = DB::table('games as g');
        if (SchemaMemo::hasTable('versions')) {
            $query->leftJoin('versions as v', 'v.ID', '=', 'g.version_from_ID');
        }
        if (SchemaMemo::hasTable('game_concepts')) {
            $query->leftJoin('game_concepts as gc', 'gc.ID', '=', 'g.concept_ID');
        }
        $select = ['g.ID'];
        $select[] = SchemaMemo::hasTable('versions') ? 'v.name as version_name' : DB::raw("'' as version_name");
        $select[] = SchemaMemo::hasTable('game_concepts') ? 'gc.name as concept_name' : DB::raw("'' as concept_name");
        foreach ($query->get($select) as $row) {
            $concept = trim((string) ($row->concept_name ?? ''));
            $version = trim((string) ($row->version_name ?? ''));
            $title = $concept !== '' ? $concept : ($this->isGameTitle($version) ? $version : '');
            if ($title !== '') {
                $names[(int) $row->ID] = $title;
            }
        }

        return $names;
    }

    private function utf8(string $text): string
    {
        if ($text === '' || mb_check_encoding($text, 'UTF-8')) {
            return $text;
        }

        $converted = mb_convert_encoding($text, 'UTF-8', 'UTF-8');

        return is_string($converted) ? $converted : '';
    }

    private function isGameTitle(string $name): bool
    {
        $name = trim($name);
        if ($name === '' || ! preg_match('/[A-Za-z]{3,}/', $name)) {
            return false;
        }

        return ! preg_match('/^\d+(\.\d+)+/', $name);
    }

    /**
     * @return list<int>
     */
    private function gameIds(mixed $raw): array
    {
        if (is_array($raw)) {
            $ids = $raw;
        } else {
            $decoded = json_decode((string) $raw, true);
            $ids = is_array($decoded) ? $decoded : [];
        }
        $clean = [];
        foreach ($ids as $id) {
            $id = (int) $id;
            if ($id > 0) {
                $clean[$id] = $id;
            }
        }

        return array_values($clean);
    }

    private function worseRating(?string $current, mixed $next): ?string
    {
        $rank = ['green' => 1, 'yellow' => 2, 'red' => 3];
        $next = $next !== null ? strtolower(trim((string) $next)) : '';
        if ($next === '' || ! isset($rank[$next])) {
            return $current;
        }
        if ($current === null || ! isset($rank[$current]) || $rank[$next] > $rank[$current]) {
            return $next;
        }

        return $current;
    }

    private function plain(mixed $value, int $limit = 1200): string
    {
        $text = trim(html_entity_decode(strip_tags((string) $value), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
        $text = $this->utf8($text);
        $text = preg_replace("/[ \t]+/", ' ', $text) ?? $text;
        $text = preg_replace("/\n{3,}/", "\n\n", $text) ?? $text;
        if (mb_strlen($text, 'UTF-8') > $limit) {
            $text = rtrim(mb_substr($text, 0, $limit - 1, 'UTF-8')).'…';
        }

        return $text;
    }

    /**
     * @return list<array<string, string>>
     */
    private function jsonRows(mixed $raw, int $limit = 8): array
    {
        $decoded = json_decode((string) $raw, true);
        if (! is_array($decoded) || ! isset($decoded['data']) || ! is_array($decoded['data'])) {
            return [];
        }
        $headers = [];
        if (isset($decoded['col_headers']) && is_array($decoded['col_headers'])) {
            foreach ($decoded['col_headers'] as $header) {
                $headers[] = $this->plain((string) $header, 80);
            }
        }
        $rowHeaders = [];
        if (isset($decoded['row_headers']) && is_array($decoded['row_headers'])) {
            foreach ($decoded['row_headers'] as $header) {
                $rowHeaders[] = $this->plain((string) $header, 80);
            }
        }
        $rows = [];
        foreach ($decoded['data'] as $rowIndex => $row) {
            if (! is_array($row)) {
                continue;
            }
            $item = [];
            if (($rowHeaders[$rowIndex] ?? '') !== '') {
                $item[''] = $rowHeaders[$rowIndex];
            }
            foreach ($row as $index => $value) {
                $key = $headers[$index] ?? ('col'.$index);
                $item[$key] = $this->plain((string) $value, 180);
            }
            if (implode('', $item) === '') {
                continue;
            }
            $rows[] = $item;
            if (count($rows) >= $limit) {
                break;
            }
        }

        return $rows;
    }

    /**
     * @return list<int>|null
     */
    private function accessibleJurisdictionIds(User $user): ?array
    {
        $user->loadMissing('role');
        if ($user->canAccessUnsubscribedMarkets()) {
            return null;
        }

        return DB::table('stakes_jurisdictions')
            ->where('person_ID', $user->ID)
            ->pluck('jurisdiction_ID')
            ->map(fn ($id) => (int) $id)
            ->all();
    }

    /**
     * @param  list<int>|null  $allowed
     */
    private function restrictJurisdictions(mixed $query, string $column, ?array $allowed): void
    {
        if ($allowed === null) {
            return;
        }
        if ($allowed === []) {
            $query->whereRaw('1 = 0');

            return;
        }
        $query->whereIn($column, $allowed);
    }
}
