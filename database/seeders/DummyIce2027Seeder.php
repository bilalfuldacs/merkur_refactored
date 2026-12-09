<?php

namespace Database\Seeders;

use App\Models\Ice2027Competitor;
use App\Models\Ice2027Team;
use App\Models\Ice2027TeamMember;
use App\Models\ScoutEvent;
use App\Models\ScoutQuestionnaire;
use App\Models\User;
use App\Services\Ice2027Service;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class DummyIce2027Seeder extends Seeder
{
    public function run(): void
    {
        $people = $this->people();
        $this->seedIce($people);
        $this->seedLocation($people);
        $this->seedAssignedCompetitor();
    }

    /**
     * @return array<string, User>
     */
    private function people(): array
    {
        $defs = [
            'admin@dummy.test' => ['firstname' => 'Dummy', 'lastname' => 'Admin', 'initials' => 'ADM', 'jobtitle' => 'Dummy scout', 'role_ID' => 1],
            'editor@dummy.test' => ['firstname' => 'Dummy', 'lastname' => 'Editor', 'initials' => 'EDT', 'jobtitle' => 'Dummy scout', 'role_ID' => 6],
            'sales@dummy.test' => ['firstname' => 'Dummy', 'lastname' => 'Sales', 'initials' => 'SAL', 'jobtitle' => 'Dummy scout', 'role_ID' => 8],
            'viewer@dummy.test' => ['firstname' => 'Dummy', 'lastname' => 'Viewer', 'initials' => 'VEW', 'jobtitle' => 'Dummy scout', 'role_ID' => 9],
        ];

        $people = [];
        foreach ($defs as $username => $data) {
            $user = User::query()->firstOrNew(['username' => $username]);
            if (! $user->exists) {
                $user->fill($data + [
                    'username' => $username,
                    'active' => true,
                    'password' => Hash::make('password'),
                    'beta' => false,
                    'decolorize_avatars' => false,
                    'appearance' => 'auto',
                    'notifications' => 'off',
                ]);
                $user->save();
            }
            $people[$username] = $user->fresh();
        }

        return $people;
    }

    /**
     * @param  array<string, User>  $people
     */
    private function seedIce(array $people): void
    {
        $event = ScoutEvent::fromSlug('ice2027');
        if ($event === null || Ice2027Team::query()->where('event_ID', $event->ID)->where('name', 'Dummy Floor')->exists()) {
            return;
        }

        $service = app(Ice2027Service::class)->forEvent((int) $event->ID);
        foreach ($people as $person) {
            $service->setAttendant((int) $person->ID, true, false);
        }

        $admin = $people['admin@dummy.test'];
        $editor = $people['editor@dummy.test'];
        $sales = $people['sales@dummy.test'];
        $viewer = $people['viewer@dummy.test'];

        $service->addTeam('Dummy Floor', [(int) $admin->ID, (int) $editor->ID], (int) $admin->ID);
        $service->addTeam('Dummy Hall', [(int) $sales->ID, (int) $viewer->ID], (int) $admin->ID);
        $floor = $this->teamId((int) $event->ID, 'Dummy Floor');
        $hall = $this->teamId((int) $event->ID, 'Dummy Hall');

        $aristocrat = $this->competitor($service, (int) $event->ID, 'Aristocrat', $floor, (int) $admin->ID);
        $igt = $this->competitor($service, (int) $event->ID, 'IGT', $floor, (int) $admin->ID);
        $konami = $this->competitor($service, (int) $event->ID, 'Konami', $floor, (int) $admin->ID);
        $light = $this->competitor($service, (int) $event->ID, 'Light & Wonder', $hall, (int) $sales->ID);
        $novomatic = $this->competitor($service, (int) $event->ID, 'Novomatic', $hall, (int) $sales->ID);
        $ags = $this->competitor($service, (int) $event->ID, 'AGS', $hall, (int) $sales->ID);

        $dragon = $service->findOrCreateGameId($aristocrat, 'Dragon Link', 'mlp', (int) $admin->ID);
        $stacks = $service->findOrCreateGameId($aristocrat, 'Gold Stacks', 'mlp', (int) $admin->ID);
        $service->findOrCreateGameId($aristocrat, 'Buffalo Gold', 'mlp', (int) $admin->ID);
        $lightning = $service->findOrCreateGameId($aristocrat, 'Lightning Cash', 'sap', (int) $editor->ID);
        $wheel = $service->findOrCreateGameId($igt, 'Wheel of Fortune', 'mlp', (int) $admin->ID);
        $cleopatra = $service->findOrCreateGameId($igt, 'Cleopatra', 'mlp', (int) $admin->ID);
        $shores = $service->findOrCreateGameId($konami, 'China Shores', 'mlp', (int) $admin->ID);
        $mystery = $service->findOrCreateGameId($konami, 'China Mystery', 'mlp', (int) $admin->ID);
        $huff = $service->findOrCreateGameId($light, 'Huff N More Puff', 'mlp', (int) $sales->ID);
        $invaders = $service->findOrCreateGameId($light, 'Invaders from the Planet Moolah', 'mlp', (int) $sales->ID);
        $book = $service->findOrCreateGameId($novomatic, 'Book of Ra Deluxe', 'mlp', (int) $sales->ID);
        $service->findOrCreateGameId($ags, 'Jin Ji Bao Xi', 'mlp', (int) $sales->ID);

        $service->saveQuestionnaire((int) $admin->ID, $aristocrat, ['products' => [
            $this->product($dragon, 'Dragon Link', 'Aristocrat', 'mlp', $this->scores(5), 'yes'),
            $this->product($stacks, 'Gold Stacks', 'Aristocrat', 'mlp', $this->scores(4), 'yes'),
        ]]);
        $service->saveQuestionnaire((int) $admin->ID, $igt, ['products' => [
            $this->product($wheel, 'Wheel of Fortune', 'IGT', 'mlp', $this->scores(3), 'unsure'),
            $this->product($cleopatra, 'Cleopatra', 'IGT', 'mlp', $this->scores(4), 'yes'),
        ]]);
        $service->saveQuestionnaire((int) $admin->ID, $konami, ['products' => [
            $this->product($shores, 'China Shores', 'Konami', 'mlp', $this->scores(3), 'no'),
            $this->product($mystery, 'China Mystery', 'Konami', 'mlp', null, ''),
        ]]);
        $service->saveQuestionnaire((int) $sales->ID, $light, ['products' => [
            $this->product($huff, 'Huff N More Puff', 'Light & Wonder', 'mlp', $this->scores(5), 'yes'),
            $this->product($invaders, 'Invaders from the Planet Moolah', 'Light & Wonder', 'mlp', $this->scores(2), 'no'),
        ]]);
        $service->saveQuestionnaire((int) $sales->ID, $novomatic, ['products' => [
            $this->product($book, 'Book of Ra Deluxe', 'Novomatic', 'mlp', $this->scores(4), 'unsure'),
        ]]);

        $service->saveQuestionnaireDraft((int) $editor->ID, $aristocrat, 'dummy-lightning', [
            'is_new_product' => false,
            'game_name' => 'Lightning Cash',
            'competitor_name' => 'Aristocrat',
            'category' => 'sap',
            'game_ids' => [$lightning],
            'theme' => 'Treasure Hunt',
            'usp' => 'Dummy draft, not submitted',
            'rating' => ['graphic' => 3, 'sound' => 3],
            'would_play' => '',
        ]);
    }

    /**
     * @param  array<string, User>  $people
     */
    private function seedLocation(array $people): void
    {
        $event = ScoutEvent::fromSlug('location');
        if ($event === null || Ice2027Team::query()->where('event_ID', $event->ID)->where('name', 'Dummy Route')->exists()) {
            return;
        }

        $service = app(Ice2027Service::class)->forEvent((int) $event->ID);
        foreach ($people as $person) {
            $service->setAttendant((int) $person->ID, true, false);
        }

        $admin = $people['admin@dummy.test'];
        $editor = $people['editor@dummy.test'];
        $sales = $people['sales@dummy.test'];
        $viewer = $people['viewer@dummy.test'];

        $service->addTeam('Dummy Route', [(int) $admin->ID, (int) $editor->ID], (int) $admin->ID);
        $service->addTeam('Dummy Sites', [(int) $sales->ID, (int) $viewer->ID], (int) $admin->ID);
        $route = $this->teamId((int) $event->ID, 'Dummy Route');
        $sites = $this->teamId((int) $event->ID, 'Dummy Sites');

        $barcrest = $this->competitor($service, (int) $event->ID, 'Barcrest', $route, (int) $admin->ID);
        $inspired = $this->competitor($service, (int) $event->ID, 'Inspired', $route, (int) $admin->ID);
        $reflex = $this->competitor($service, (int) $event->ID, 'Reflex', $route, (int) $admin->ID);
        $blueprint = $this->competitor($service, (int) $event->ID, 'Blueprint', $sites, (int) $sales->ID);

        $games = [
            'Local Jackpot' => $service->findOrCreateGameId($barcrest, 'Local Jackpot', 'mlp', (int) $admin->ID),
            'Pub Fruit' => $service->findOrCreateGameId($barcrest, 'Pub Fruit', 'mlp', (int) $admin->ID),
            'Crown Jewels' => $service->findOrCreateGameId($barcrest, 'Crown Jewels', 'sap', (int) $admin->ID),
            'Cash Strike' => $service->findOrCreateGameId($barcrest, 'Cash Strike', 'mlp', (int) $admin->ID),
            'Rainbow Riches' => $service->findOrCreateGameId($barcrest, 'Rainbow Riches', 'mlp', (int) $admin->ID),
        ];
        $service->findOrCreateGameId($inspired, 'Centurion', 'mlp', (int) $admin->ID);
        $note = $service->findOrCreateGameId($reflex, 'Floor Note', 'cabinet', (int) $admin->ID);
        $eye = $service->findOrCreateGameId($blueprint, 'Eye of Horus', 'mlp', (int) $sales->ID);

        $service->saveQuestionnaire((int) $admin->ID, $barcrest, ['products' => [
            $this->product($games['Local Jackpot'], 'Local Jackpot', 'Barcrest', 'mlp', $this->scores(5), 'yes'),
            $this->product($games['Pub Fruit'], 'Pub Fruit', 'Barcrest', 'mlp', $this->scores(4), 'yes'),
            $this->product($games['Crown Jewels'], 'Crown Jewels', 'Barcrest', 'sap', $this->scores(3), 'unsure'),
            $this->product($games['Cash Strike'], 'Cash Strike', 'Barcrest', 'mlp', $this->scores(4), 'yes'),
            $this->product($games['Rainbow Riches'], 'Rainbow Riches', 'Barcrest', 'mlp', $this->scores(2), 'no'),
        ]]);
        $service->saveQuestionnaire((int) $admin->ID, $reflex, ['products' => [
            $this->cabinet($note, 'Floor Note', 'Reflex'),
        ]]);
        $service->saveQuestionnaire((int) $sales->ID, $blueprint, ['products' => [
            $this->product($eye, 'Eye of Horus', 'Blueprint', 'mlp', $this->scores(5), 'yes'),
        ]]);
    }

    private function seedAssignedCompetitor(): void
    {
        $event = ScoutEvent::fromSlug('ice2027');
        if ($event === null) {
            return;
        }

        $team = Ice2027Team::query()->where('event_ID', $event->ID)->where('name', 'comp1')->first();
        $competitor = Ice2027Competitor::query()
            ->where('event_ID', $event->ID)
            ->where('name', 'comp1')
            ->where('hidden', false)
            ->first();
        if ($team === null || $competitor === null) {
            return;
        }
        if (ScoutQuestionnaire::query()->where('event_ID', $event->ID)->where('competitor_ID', $competitor->ID)->exists()) {
            return;
        }

        $memberId = (int) Ice2027TeamMember::query()->where('team_ID', $team->ID)->orderBy('ID')->value('user_ID');
        if ($memberId < 1) {
            return;
        }

        $service = app(Ice2027Service::class)->forEvent((int) $event->ID);
        $names = ['Neon Harbor', 'Marina Lights', 'Coral Coins', 'Dockside Derby', 'Pier Pressure'];
        $plays = ['yes', 'unsure', 'yes', 'no', 'yes'];
        $bases = [4, 3, 5, 2, 4];
        $products = [];
        foreach ($names as $index => $name) {
            $gameId = $service->findOrCreateGameId((int) $competitor->ID, $name, 'mlp', $memberId);
            $products[] = $this->product($gameId, $name, 'comp1', 'mlp', $this->scores($bases[$index]), $plays[$index]);
        }
        $service->findOrCreateGameId((int) $competitor->ID, 'Silent Reel', 'mlp', $memberId);
        $draftId = $service->findOrCreateGameId((int) $competitor->ID, 'Harbor Draft', 'sap', $memberId);

        $service->saveQuestionnaire($memberId, (int) $competitor->ID, ['products' => $products]);
        if (! DB::table('scout_questionnaire_drafts')->where('event_ID', $event->ID)->where('competitor_ID', $competitor->ID)->where('draft_key', 'dummy-harbor')->exists()) {
            $service->saveQuestionnaireDraft($memberId, (int) $competitor->ID, 'dummy-harbor', [
                'is_new_product' => false,
                'game_name' => 'Harbor Draft',
                'competitor_name' => 'comp1',
                'category' => 'sap',
                'game_ids' => [$draftId],
                'theme' => 'Ocean & Underwater',
                'usp' => 'Dummy draft, not submitted',
                'rating' => ['graphic' => 3],
                'would_play' => '',
            ]);
        }
    }

    private function teamId(int $eventId, string $name): int
    {
        return (int) Ice2027Team::query()->where('event_ID', $eventId)->where('name', $name)->value('ID');
    }

    private function competitor(Ice2027Service $service, int $eventId, string $name, int $teamId, int $userId): int
    {
        $existing = Ice2027Competitor::query()
            ->where('event_ID', $eventId)
            ->where('name', $name)
            ->where('hidden', false)
            ->value('ID');
        if ($existing) {
            return (int) $existing;
        }

        $service->addCompetitor($name, $teamId, $userId);

        return (int) Ice2027Competitor::query()
            ->where('event_ID', $eventId)
            ->where('name', $name)
            ->where('hidden', false)
            ->value('ID');
    }

    /**
     * @return array<string, int>
     */
    private function scores(int $base): array
    {
        $scores = [];
        foreach (array_keys(Ice2027Service::EVAL_CRITERIA) as $index => $field) {
            $scores[$field] = max(1, min(5, $base - ($index % 3 === 2 ? 1 : 0)));
        }

        return $scores;
    }

    /**
     * @param  array<string, int>|null  $rating
     * @return array<string, mixed>
     */
    private function product(int $gameId, string $game, string $competitor, string $category, ?array $rating, string $wouldPlay): array
    {
        $product = [
            'is_new_product' => false,
            'game_name' => $game,
            'competitor_name' => $competitor,
            'category' => $category,
            'game_ids' => [$gameId],
            'progressive_jp' => 'yes',
            'no_of_pots' => '3',
            'functionality' => ['freegames'],
            'win_lines' => '40',
            'theme' => 'Treasure Hunt',
            'usp' => 'Dummy seeded product',
            'photos' => [],
        ];
        if ($rating !== null) {
            $product['rating'] = $rating;
            $product['would_play'] = $wouldPlay;
            $product['eval_note'] = 'Dummy evaluation note';
        }

        return $product;
    }

    /**
     * @return array<string, mixed>
     */
    private function cabinet(int $gameId, string $game, string $competitor): array
    {
        return $this->product($gameId, $game, $competitor, 'cabinet', null, '') + [
            'number_of_monitors' => '2',
            'monitor_size' => '43',
            'uhd' => 'yes',
            'video_button_panel' => 'no',
        ];
    }
}
