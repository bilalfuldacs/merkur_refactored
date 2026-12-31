<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use App\Services\AuthenticatorService;
use App\Support\SchemaMemo;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class AuthenticatorTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        $this->createAuthSchema();
        SchemaMemo::flush();
        config(['merkur.mfa_encryption_key' => 'test-mfa-encryption-key']);
    }

    public function test_password_login_still_works_without_authenticator(): void
    {
        $this->makeUser('ada@example.com');

        $this->postJson('/api/login', [
            'username' => 'ada@example.com',
            'password' => 'password',
        ])->assertOk()->assertJsonPath('user.username', 'ada@example.com');
    }

    public function test_login_asks_for_authenticator_code_when_enabled(): void
    {
        $user = $this->makeUser('ada@example.com');
        $secret = $this->enableAuthenticator($user);

        $login = $this->postJson('/api/login', [
            'username' => 'ada@example.com',
            'password' => 'password',
        ]);

        $login->assertOk()
            ->assertJsonPath('mfa_required', true)
            ->assertJsonMissingPath('token');

        $code = app(AuthenticatorService::class)->currentCode($secret);
        $this->postJson('/api/login/mfa', [
            'ticket' => $login->json('mfa_ticket'),
            'code' => $code,
        ])->assertOk()->assertJsonPath('user.username', 'ada@example.com');
    }

    public function test_invalid_authenticator_code_is_rejected(): void
    {
        $user = $this->makeUser('ada@example.com');
        $this->enableAuthenticator($user);

        $ticket = $this->postJson('/api/login', [
            'username' => 'ada@example.com',
            'password' => 'password',
        ])->json('mfa_ticket');

        $this->postJson('/api/login/mfa', [
            'ticket' => $ticket,
            'code' => '000000',
        ])->assertStatus(422);
    }

    public function test_user_can_enroll_microsoft_authenticator(): void
    {
        $user = $this->makeUser('ada@example.com');
        $token = $user->createToken('api')->plainTextToken;

        $this->withToken($token)->postJson('/api/me/authenticator/start')
            ->assertOk()
            ->assertJsonPath('setup.account', 'ada@example.com');

        $secret = app(AuthenticatorService::class)->enrollmentSecret((int) $user->ID);
        $this->assertNotNull($secret);

        $confirm = $this->withToken($token)->postJson('/api/me/authenticator/confirm', [
            'code' => app(AuthenticatorService::class)->currentCode($secret),
        ]);

        $confirm->assertOk()->assertJsonCount(8, 'recovery_codes');
        $this->assertTrue((bool) $user->fresh()->totp_enabled);
    }

    private function enableAuthenticator(User $user): string
    {
        $service = app(AuthenticatorService::class);
        $secret = $service->generateSecret();
        $service->beginEnrollment((int) $user->ID, $secret);
        $service->confirmEnrollment($user, $service->currentCode($secret));
        $user->refresh();
        $user->totp_last_step = 0;
        $user->save();

        return $secret;
    }

    private function makeUser(string $username): User
    {
        $role = Role::query()->create([
            'name' => 'Tester',
            'description' => 'Test role',
            'needs_subscriptions' => false,
            'may_create-update_items' => true,
            'may_delete_items' => false,
            'may_create-update-delete_system-items' => false,
            'may_use_tlp-red' => false,
            'may_access_unsubscribed-markets' => true,
        ]);

        return User::query()->create([
            'initials' => strtoupper(substr(md5($username), 0, 3)),
            'active' => true,
            'lastname' => 'Admin',
            'firstname' => 'Ada',
            'prefix' => null,
            'username' => $username,
            'password' => Hash::make('password'),
            'role_ID' => $role->ID,
            'beta' => false,
            'jobtitle' => 'Tester',
            'decolorize_avatars' => false,
            'appearance' => 'auto',
            'notifications' => 'off',
        ]);
    }

    private function createAuthSchema(): void
    {
        Schema::dropIfExists('personal_access_tokens');
        Schema::dropIfExists('dynamic__totp_recovery_codes');
        Schema::dropIfExists('dynamic__logins');
        Schema::dropIfExists('dynamic__users');
        Schema::dropIfExists('config__roles');

        Schema::create('config__roles', function (Blueprint $table) {
            $table->increments('ID');
            $table->string('name', 50)->unique();
            $table->string('description', 280);
            $table->boolean('needs_subscriptions')->default(false);
            $table->boolean('may_create-update_items');
            $table->boolean('may_delete_items');
            $table->boolean('may_create-update-delete_system-items');
            $table->boolean('may_use_tlp-red');
            $table->boolean('may_access_unsubscribed-markets');
        });

        Schema::create('dynamic__users', function (Blueprint $table) {
            $table->increments('ID');
            $table->string('initials', 3)->unique();
            $table->boolean('active');
            $table->string('lastname', 30);
            $table->string('firstname', 30);
            $table->string('prefix', 15)->nullable();
            $table->string('username', 50)->unique();
            $table->string('password', 255);
            $table->string('totp_secret', 512)->nullable();
            $table->boolean('totp_enabled')->default(false);
            $table->dateTime('totp_confirmed_at')->nullable();
            $table->unsignedInteger('totp_last_step')->nullable();
            $table->unsignedInteger('role_ID');
            $table->boolean('beta');
            $table->string('jobtitle', 140);
            $table->boolean('decolorize_avatars')->default(false);
            $table->string('appearance', 10)->default('auto');
            $table->string('notifications', 10)->default('off');
            $table->string('avatar', 120)->nullable();
            $table->boolean('iceattendent2027')->default(false);
        });

        Schema::create('dynamic__logins', function (Blueprint $table) {
            $table->increments('ID');
            $table->timestamp('when')->nullable();
            $table->unsignedInteger('user_ID');
            $table->string('IP', 45)->nullable();
            $table->string('agent', 512)->nullable();
        });

        Schema::create('dynamic__totp_recovery_codes', function (Blueprint $table) {
            $table->increments('ID');
            $table->unsignedInteger('user_ID');
            $table->string('code_hash', 255);
            $table->dateTime('used_at')->nullable();
        });

        Schema::create('personal_access_tokens', function (Blueprint $table) {
            $table->id();
            $table->morphs('tokenable');
            $table->text('name');
            $table->string('token', 64)->unique();
            $table->text('abilities')->nullable();
            $table->timestamp('last_used_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamps();
        });
    }
}
