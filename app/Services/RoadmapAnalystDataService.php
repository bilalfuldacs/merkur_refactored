<?php

namespace App\Services;

use App\Support\SchemaMemo;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class RoadmapAnalystDataService
{
    /**
     * Column order matches the Roadmap Analyst template.
     * Indexes 52 and 53 are V24 fields that exist in MERKURflow but were not in the original 52.
     *
     * @var list<string>
     */
    public const HEADERS = [
        'Game Name',
        'Game Design Studio',
        'If "3rd Party", which?',
        'Trademarked for EU? (Y/N)',
        'Trademarked for UK? (Y/N)',
        'Trademarked for US? (Y/N)',
        'Trademarked for CAN? (Y/N)',
        'Trademarked for AUS & NZL? (Y/N)',
        'Licensed Brand? (Y/N)',
        'Assigned to Roadmapslot? (Y/N/Cancelled)',
        'Development Type',
        'If "Iteration" or "Port", which Origin Game?',
        'Market Segment',
        'Primary Design target market',
        'Targeted Release to US Fieldtrial',
        'Cabinet Type',
        'Game Type',
        'Player Selectable Single Game / Multi Game',
        'Progressive Type',
        'Cabinet',
        'Supported CPU Module',
        'Button Panel',
        'SW Foundation',
        'Game Engine',
        'Foundation Details',
        'Signage Content? (Y/N)',
        'Portfolio Strategy',
        'If "Competetive Response" or "Evolution …", which Origin Game?',
        'Reel Matrix Basegame (# of reels x # of rows)',
        'Game Theme',
        'Base Game USP',
        'Feature Game USP',
        'Cash On Reels? (Y/N)',
        'Hold&Spin? (Y/N)',
        'Perceived Persistence (# of Pots, counting combinations of individual pots as well)',
        'True Persistence? (Y/N)',
        'Feature In Feature? (Y/N)',
        'Estimated Design/Development/Test Effort',
        'Targeted Accepted Product Ask',
        'Actual Accepted Product Ask',
        'Targeted Roadmap Assignment',
        'Actual Roadmap Assignment',
        'Targeted Game Design Sign Off',
        'Actual Game Design Sign Off',
        'Targeted Submission Date',
        'Targeted Release to Pre-Fieldtrial (prior to QA Release)',
        'Targeted Release to Fieldtrial (QA Release)',
        'Actual Release for Fieldtrial',
        'Targeted Operational Readiness',
        'Actual Operational Readiness',
        'Status',
        'Additional Information',
        'Project / Game ID',
        'Studio / Development Owner',
    ];

    /**
     * @return array{file: string, headers: list<string>, rows: list<list<string>>, note: string}
     */
    public function payload(): array
    {
        $hasGameType = SchemaMemo::hasTable('game_types') && SchemaMemo::hasColumn('game_concepts', 'concept_type');
        $gameTypeSelect = $hasGameType ? 'gt.name AS game_type' : 'NULL AS game_type';
        $gameTypeJoin = $hasGameType ? 'LEFT JOIN game_types gt ON gt.ID = c.concept_type' : '';
        $segmentSelect = SchemaMemo::hasColumn('jurisdictions', 'segment_type')
            ? 'j.segment_type'
            : "CASE
                    WHEN LOWER(COALESCE(j.segment, '')) LIKE 'online%' THEN 'online'
                    WHEN LOWER(COALESCE(j.segment_name, '')) LIKE '%casino%' THEN 'casino'
                    WHEN LOWER(COALESCE(j.segment_name, '')) LIKE '%arcade%' THEN 'arcade'
                    WHEN LOWER(COALESCE(j.segment_name, '')) IN ('pub', 'horeca') THEN 'pub'
                    WHEN LOWER(COALESCE(j.segment, '')) = 'land-based' THEN 'land-based (undifferentiated)'
                    ELSE j.segment
                END AS segment_type";

        $sql = <<<SQL
            SELECT
                c.name AS game_name,
                studio.name AS studio_name,
                third.name AS third_party,
                c.trademarked_EU,
                c.trademarked_UK,
                c.trademarked_US,
                c.trademarked_CA,
                c.`trademarked_AU-NZ` AS trademarked_AU_NZ,
                c.IP_licensed,
                g.in_roadmap_g,
                g.status_ID,
                variant.name AS variant_of,
                {$segmentSelect},
                j.long_name_COMBINED AS market,
                {$gameTypeSelect},
                g.progressive_type,
                plat.name AS platform_name,
                g.engine,
                ver.name_name2_COMBINED AS version_name,
                g.supports_signage,
                c.portfolio_strategy,
                g.reels,
                c.theme,
                c.base_game_USP,
                c.feature_game_USP,
                g.cash_on_reels,
                g.hold_and_spin,
                g.num_PP_pots,
                g.true_persistence,
                g.feature_in_feature,
                g.estimated_effort,
                ms.us_fieldtrial_expected,
                ms.product_ask_expected,
                ms.product_ask_actual,
                ms.roadmap_expected,
                ms.roadmap_actual,
                ms.submission_expected,
                ms.pre_fieldtrial_expected,
                ms.fieldtrial_expected,
                ms.fieldtrial_actual,
                ms.readiness_expected,
                ms.readiness_actual,
                stat.name AS status_name,
                g.notes,
                g.ID_text,
                owner.name_COMBINED AS studio_owner
            FROM games g
            INNER JOIN game_concepts c ON c.ID = g.concept_ID
            LEFT JOIN teams studio ON studio.ID = c.studio_ID
            LEFT JOIN dynamic__users owner ON owner.ID = studio.primary_contact_ID
            LEFT JOIN teams third ON third.ID = c.`3rd_party`
            LEFT JOIN game_concepts variant ON variant.ID = c.variant_of_concept_ID
            LEFT JOIN jurisdictions j ON j.ID = c.pry_design_target_mkt
            {$gameTypeJoin}
            LEFT JOIN platforms plat ON plat.ID = g.platform_ID
            LEFT JOIN versions ver ON ver.ID = g.version_from_ID
            LEFT JOIN config__statuses stat ON stat.ID = g.status_ID
            LEFT JOIN (
                SELECT
                    game_ID,
                    MAX(CASE WHEN expected_status_ID = 411 THEN expected_date END) AS us_fieldtrial_expected,
                    MAX(CASE WHEN expected_status_ID = 200 THEN expected_date END) AS product_ask_expected,
                    MAX(CASE WHEN expected_status_ID = 200 THEN actual_date END) AS product_ask_actual,
                    MAX(CASE WHEN expected_status_ID = 210 THEN expected_date END) AS roadmap_expected,
                    MAX(CASE WHEN expected_status_ID = 210 THEN actual_date END) AS roadmap_actual,
                    MAX(CASE WHEN expected_status_ID = 305 THEN expected_date END) AS submission_expected,
                    MAX(CASE WHEN expected_status_ID = 410 THEN expected_date END) AS pre_fieldtrial_expected,
                    MAX(CASE WHEN expected_status_ID = 400 THEN expected_date END) AS fieldtrial_expected,
                    MAX(CASE WHEN expected_status_ID = 400 THEN actual_date END) AS fieldtrial_actual,
                    MAX(CASE WHEN expected_status_ID = 600 THEN expected_date END) AS readiness_expected,
                    MAX(CASE WHEN expected_status_ID = 600 THEN actual_date END) AS readiness_actual
                FROM game_milestones
                GROUP BY game_ID
            ) ms ON ms.game_ID = g.ID
            WHERE c.name IS NOT NULL AND c.name <> ''
            ORDER BY c.name ASC, g.ID_text ASC, g.ID ASC
        SQL;

        try {
            $records = DB::select($sql);
        } catch (\Throwable $e) {
            report($e);
            throw new RuntimeException('Could not read MERKURflow games', 0, $e);
        }

        $rows = [];
        foreach ($records as $record) {
            $rows[] = $this->toAnalystRow((array) $record);
        }

        return [
            'file' => 'MERKURflow',
            'headers' => self::HEADERS,
            'rows' => $rows,
            'note' => count($rows).' games loaded from MERKURflow. Blank columns are not stored yet: Development Type, Cabinet Type, Player Selectable Single Game / Multi Game, Cabinet, Supported CPU Module, Button Panel, competitive or evolution origin game, and Game Design Sign Off dates. Status is the game’s current MERKURflow status.',
        ];
    }

    /**
     * @param  array<string, mixed>  $row
     * @return list<string>
     */
    private function toAnalystRow(array $row): array
    {
        return [
            $this->text($row['game_name'] ?? null),
            $this->text($row['studio_name'] ?? null),
            $this->text($row['third_party'] ?? null),
            $this->yesNo($row['trademarked_EU'] ?? null),
            $this->yesNo($row['trademarked_UK'] ?? null),
            $this->yesNo($row['trademarked_US'] ?? null),
            $this->yesNo($row['trademarked_CA'] ?? null),
            $this->yesNo($row['trademarked_AU_NZ'] ?? null),
            $this->yesNo($row['IP_licensed'] ?? null),
            $this->roadmapSlot($row['in_roadmap_g'] ?? null, $row['status_ID'] ?? null),
            '',
            $this->text($row['variant_of'] ?? null),
            $this->segment($row['segment_type'] ?? null),
            $this->text($row['market'] ?? null),
            $this->date($row['us_fieldtrial_expected'] ?? null),
            '',
            $this->text($row['game_type'] ?? null),
            '',
            $this->text($row['progressive_type'] ?? null),
            '',
            '',
            '',
            $this->text($row['platform_name'] ?? null),
            $this->engine($row['engine'] ?? null),
            $this->text($row['version_name'] ?? null),
            $this->yesNo($row['supports_signage'] ?? null),
            $this->text($row['portfolio_strategy'] ?? null),
            '',
            $this->text($row['reels'] ?? null),
            $this->text($row['theme'] ?? null),
            $this->text($row['base_game_USP'] ?? null),
            $this->text($row['feature_game_USP'] ?? null),
            $this->yesNo($row['cash_on_reels'] ?? null),
            $this->yesNo($row['hold_and_spin'] ?? null),
            $this->pots($row['num_PP_pots'] ?? null),
            $this->truePersistence($row['true_persistence'] ?? null),
            $this->yesNo($row['feature_in_feature'] ?? null),
            $this->text($row['estimated_effort'] ?? null),
            $this->date($row['product_ask_expected'] ?? null),
            $this->date($row['product_ask_actual'] ?? null),
            $this->date($row['roadmap_expected'] ?? null),
            $this->date($row['roadmap_actual'] ?? null),
            '',
            '',
            $this->date($row['submission_expected'] ?? null),
            $this->date($row['pre_fieldtrial_expected'] ?? null),
            $this->date($row['fieldtrial_expected'] ?? null),
            $this->date($row['fieldtrial_actual'] ?? null),
            $this->date($row['readiness_expected'] ?? null),
            $this->date($row['readiness_actual'] ?? null),
            $this->text($row['status_name'] ?? null),
            $this->text($row['notes'] ?? null),
            $this->text($row['ID_text'] ?? null),
            $this->text($row['studio_owner'] ?? null),
        ];
    }

    private function text(mixed $value): string
    {
        $text = trim(str_replace("\xc2\xa0", ' ', (string) ($value ?? '')));

        return preg_replace('/\s+/', ' ', $text) ?? $text;
    }

    private function yesNo(mixed $value): string
    {
        if ($value === null || $value === '') {
            return '';
        }

        return (int) $value === 1 ? 'Yes' : 'No';
    }

    private function roadmapSlot(mixed $flag, mixed $statusId): string
    {
        if ((int) $statusId === 999) {
            return 'Cancelled';
        }
        if ($flag === null || $flag === '') {
            return '';
        }

        return (int) $flag === 1 ? 'Yes' : 'No';
    }

    private function segment(mixed $value): string
    {
        $text = strtolower($this->text($value));

        return match (true) {
            $text === 'casino' || str_contains($text, 'casino') => 'Casino',
            $text === 'arcade' || str_contains($text, 'arcade') => 'Arcade',
            $text === 'pub' || $text === 'horeca' => 'Pub',
            $text === 'land-based (undifferentiated)' || $text === 'land-based' => 'Land-Based (Undifferentiated)',
            $text === 'online' || str_starts_with($text, 'online') => 'Online',
            $text === '' => '',
            default => $this->text($value),
        };
    }

    private function engine(mixed $value): string
    {
        return match ($this->text($value)) {
            'proprietary' => 'Proprietary',
            '' => '',
            default => $this->text($value),
        };
    }

    private function pots(mixed $value): string
    {
        if ($value === null || $value === '') {
            return '';
        }

        return (string) (int) $value;
    }

    private function truePersistence(mixed $value): string
    {
        $text = $this->text($value);
        if ($text === '') {
            return '';
        }

        return $text === 'none' ? 'No' : 'Yes';
    }

    private function date(mixed $value): string
    {
        $text = $this->text($value);
        if ($text === '' || str_starts_with($text, '0000')) {
            return '';
        }

        return substr($text, 0, 10);
    }
}
