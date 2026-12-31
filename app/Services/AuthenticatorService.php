<?php

namespace App\Services;

use App\Models\User;
use App\Support\SchemaMemo;
use chillerlan\QRCode\QRCode;
use chillerlan\QRCode\QROptions;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use RuntimeException;

class AuthenticatorService
{
    public const PENDING_TTL = 300;

    public const MAX_ATTEMPTS = 5;

    public const RECOVERY_CODE_COUNT = 8;

    public const ISSUER = 'MERKURflow';

    public function encryptionReady(): bool
    {
        return trim((string) config('merkur.mfa_encryption_key')) !== '';
    }

    public function isEnabled(User $user): bool
    {
        return SchemaMemo::hasColumn('dynamic__users', 'totp_enabled')
            && (bool) $user->totp_enabled
            && filled($user->totp_secret);
    }

    public function unusedRecoveryCount(int $userId): int
    {
        if (! SchemaMemo::hasTable('dynamic__totp_recovery_codes')) {
            return 0;
        }

        return (int) DB::table('dynamic__totp_recovery_codes')
            ->where('user_ID', $userId)
            ->whereNull('used_at')
            ->count();
    }

    public function generateSecret(): string
    {
        return $this->base32Encode(random_bytes(20));
    }

    public function otpauthUri(string $email, string $secret): string
    {
        $label = rawurlencode(self::ISSUER.':'.$email);
        $query = http_build_query([
            'secret' => $secret,
            'issuer' => self::ISSUER,
            'algorithm' => 'SHA1',
            'digits' => 6,
            'period' => 30,
        ], '', '&', PHP_QUERY_RFC3986);

        return "otpauth://totp/{$label}?{$query}";
    }

    public function qrSvg(string $otpauthUri): string
    {
        $options = new QROptions([
            'outputBase64' => false,
            'svgAddXmlHeader' => false,
            'drawCircularModules' => false,
        ]);

        return (string) (new QRCode($options))->render($otpauthUri);
    }

    public function formatSecret(string $secret): string
    {
        return trim(chunk_split($secret, 4, ' '));
    }

    public function currentCode(string $secret, ?int $timestamp = null): string
    {
        return $this->codeAt($secret, $timestamp ?? time());
    }

    public function beginEnrollment(int $userId, string $secret): void
    {
        Cache::put($this->enrollKey($userId), $secret, self::PENDING_TTL);
    }

    public function enrollmentSecret(int $userId): ?string
    {
        $secret = Cache::get($this->enrollKey($userId));

        return is_string($secret) && $secret !== '' ? $secret : null;
    }

    public function clearEnrollment(int $userId): void
    {
        Cache::forget($this->enrollKey($userId));
    }

    /**
     * @return list<string>
     */
    public function confirmEnrollment(User $user, string $code): array
    {
        $secret = $this->enrollmentSecret((int) $user->ID);
        if ($secret === null) {
            throw new RuntimeException('Authenticator setup expired. Start again.');
        }

        $step = $this->verifyTotp($secret, $code, null);
        if ($step === null) {
            throw new RuntimeException('That code is not valid. Check Microsoft Authenticator and try again.');
        }

        $user->totp_secret = $this->encrypt($secret);
        $user->totp_enabled = true;
        $user->totp_confirmed_at = now('UTC');
        $user->totp_last_step = $step;
        $user->save();
        $this->clearEnrollment((int) $user->ID);

        return $this->replaceRecoveryCodes((int) $user->ID);
    }

    public function disable(User $user): void
    {
        $user->totp_secret = null;
        $user->totp_enabled = false;
        $user->totp_confirmed_at = null;
        $user->totp_last_step = null;
        $user->save();

        if (SchemaMemo::hasTable('dynamic__totp_recovery_codes')) {
            DB::table('dynamic__totp_recovery_codes')->where('user_ID', $user->ID)->delete();
        }

        $this->clearEnrollment((int) $user->ID);
    }

    /**
     * @return list<string>
     */
    public function replaceRecoveryCodes(int $userId): array
    {
        DB::table('dynamic__totp_recovery_codes')->where('user_ID', $userId)->delete();
        $codes = [];
        for ($i = 0; $i < self::RECOVERY_CODE_COUNT; $i++) {
            $code = $this->generateRecoveryCode();
            $codes[] = $code;
            DB::table('dynamic__totp_recovery_codes')->insert([
                'user_ID' => $userId,
                'code_hash' => Hash::make($this->normalizeRecoveryCode($code)),
            ]);
        }

        return $codes;
    }

    public function verifyUserCode(User $user, string $code): bool
    {
        if (! $this->isEnabled($user) || ! filled($user->totp_secret)) {
            return false;
        }

        $secret = $this->decrypt((string) $user->totp_secret);
        $lastStep = $user->totp_last_step !== null ? (int) $user->totp_last_step : null;
        $step = $this->verifyTotp($secret, $code, $lastStep);
        if ($step !== null) {
            $user->totp_last_step = $step;
            $user->save();

            return true;
        }

        return $this->consumeRecoveryCode((int) $user->ID, $code);
    }

    public function beginPendingLogin(User $user): string
    {
        $ticket = Str::random(48);
        Cache::put($this->pendingKey($ticket), [
            'user_id' => (int) $user->ID,
            'attempts' => 0,
        ], self::PENDING_TTL);

        return $ticket;
    }

    /**
     * @return array{user_id: int, attempts: int}|null
     */
    public function pendingLogin(string $ticket): ?array
    {
        $payload = Cache::get($this->pendingKey($ticket));
        if (! is_array($payload) || (int) ($payload['user_id'] ?? 0) < 1) {
            return null;
        }

        return [
            'user_id' => (int) $payload['user_id'],
            'attempts' => (int) ($payload['attempts'] ?? 0),
        ];
    }

    public function remainingAttempts(string $ticket): int
    {
        $pending = $this->pendingLogin($ticket);

        return $pending === null ? 0 : max(0, self::MAX_ATTEMPTS - $pending['attempts']);
    }

    public function registerFailedAttempt(string $ticket): bool
    {
        $pending = $this->pendingLogin($ticket);
        if ($pending === null) {
            return false;
        }

        $attempts = $pending['attempts'] + 1;
        if ($attempts >= self::MAX_ATTEMPTS) {
            $this->clearPendingLogin($ticket);

            return false;
        }

        Cache::put($this->pendingKey($ticket), [
            'user_id' => $pending['user_id'],
            'attempts' => $attempts,
        ], self::PENDING_TTL);

        return true;
    }

    public function pendingUser(string $ticket): ?User
    {
        $pending = $this->pendingLogin($ticket);
        if ($pending === null) {
            return null;
        }

        return User::query()
            ->whereKey($pending['user_id'])
            ->where('active', 1)
            ->first();
    }

    public function clearPendingLogin(string $ticket): void
    {
        Cache::forget($this->pendingKey($ticket));
    }

    private function consumeRecoveryCode(int $userId, string $code): bool
    {
        $normalized = $this->normalizeRecoveryCode($code);
        if ($normalized === '' || strlen($normalized) < 8) {
            return false;
        }

        $rows = DB::table('dynamic__totp_recovery_codes')
            ->where('user_ID', $userId)
            ->whereNull('used_at')
            ->get(['ID', 'code_hash']);

        foreach ($rows as $row) {
            if (Hash::check($normalized, (string) $row->code_hash)) {
                DB::table('dynamic__totp_recovery_codes')
                    ->where('ID', $row->ID)
                    ->whereNull('used_at')
                    ->update(['used_at' => now('UTC')]);

                return true;
            }
        }

        return false;
    }

    private function verifyTotp(string $secret, string $code, ?int $lastStep): ?int
    {
        $code = preg_replace('/\s+/', '', $code) ?? '';
        if (preg_match('/^\d{6}$/', $code) !== 1) {
            return null;
        }

        $now = time();
        for ($offset = -1; $offset <= 1; $offset++) {
            $timestamp = $now + ($offset * 30);
            $step = intdiv($timestamp, 30);
            if ($lastStep !== null && $step <= $lastStep) {
                continue;
            }
            if (hash_equals($this->codeAt($secret, $timestamp), $code)) {
                return $step;
            }
        }

        return null;
    }

    private function codeAt(string $secret, int $timestamp): string
    {
        $key = $this->base32Decode($secret);
        $step = intdiv($timestamp, 30);
        $binaryStep = pack('N*', 0, $step);
        $hash = hash_hmac('sha1', $binaryStep, $key, true);
        $index = ord($hash[19]) & 0x0f;
        $truncated = (
            ((ord($hash[$index]) & 0x7f) << 24) |
            ((ord($hash[$index + 1]) & 0xff) << 16) |
            ((ord($hash[$index + 2]) & 0xff) << 8) |
            (ord($hash[$index + 3]) & 0xff)
        );

        return str_pad((string) ($truncated % 1000000), 6, '0', STR_PAD_LEFT);
    }

    private function encrypt(string $plain): string
    {
        $nonce = random_bytes(12);
        $tag = '';
        $cipher = openssl_encrypt($plain, 'aes-256-gcm', $this->encryptionKey(), OPENSSL_RAW_DATA, $nonce, $tag);
        if ($cipher === false || $tag === '') {
            throw new RuntimeException('Could not protect the authenticator secret.');
        }

        return base64_encode($nonce.$tag.$cipher);
    }

    private function decrypt(string $payload): string
    {
        $raw = base64_decode($payload, true);
        if ($raw === false || strlen($raw) < 29) {
            throw new RuntimeException('Stored authenticator secret is invalid.');
        }

        $plain = openssl_decrypt(
            substr($raw, 28),
            'aes-256-gcm',
            $this->encryptionKey(),
            OPENSSL_RAW_DATA,
            substr($raw, 0, 12),
            substr($raw, 12, 16),
        );
        if ($plain === false) {
            throw new RuntimeException('Could not read the authenticator secret.');
        }

        return $plain;
    }

    private function encryptionKey(): string
    {
        $configured = trim((string) config('merkur.mfa_encryption_key'));
        if ($configured === '') {
            throw new RuntimeException('MFA_ENCRYPTION_KEY is missing from the environment file.');
        }

        return hash('sha256', $configured, true);
    }

    private function generateRecoveryCode(): string
    {
        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        $raw = '';
        for ($i = 0; $i < 8; $i++) {
            $raw .= $alphabet[random_int(0, strlen($alphabet) - 1)];
        }

        return substr($raw, 0, 4).'-'.substr($raw, 4, 4);
    }

    private function normalizeRecoveryCode(string $code): string
    {
        return strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $code) ?? '');
    }

    private function base32Encode(string $data): string
    {
        $alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
        $binary = '';
        foreach (str_split($data) as $char) {
            $binary .= str_pad(decbin(ord($char)), 8, '0', STR_PAD_LEFT);
        }

        $encoded = '';
        foreach (str_split($binary, 5) as $chunk) {
            $encoded .= $alphabet[bindec(str_pad($chunk, 5, '0', STR_PAD_RIGHT))];
        }

        return $encoded;
    }

    private function base32Decode(string $secret): string
    {
        $alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
        $secret = strtoupper(preg_replace('/[^A-Z2-7]/', '', $secret) ?? '');
        $binary = '';
        foreach (str_split($secret) as $char) {
            $index = strpos($alphabet, $char);
            if ($index === false) {
                continue;
            }
            $binary .= str_pad(decbin($index), 5, '0', STR_PAD_LEFT);
        }

        $decoded = '';
        foreach (str_split($binary, 8) as $chunk) {
            if (strlen($chunk) === 8) {
                $decoded .= chr(bindec($chunk));
            }
        }

        return $decoded;
    }

    private function enrollKey(int $userId): string
    {
        return 'mfa.enroll.'.$userId;
    }

    private function pendingKey(string $ticket): string
    {
        return 'mfa.pending.'.$ticket;
    }
}
