<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\AuthenticatorService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

class AuthenticatorController extends Controller
{
    public function __construct(private readonly AuthenticatorService $authenticator) {}

    public function show(Request $request): JsonResponse
    {
        $user = $request->user();
        $enabled = $this->authenticator->isEnabled($user);
        $secret = $enabled ? null : $this->authenticator->enrollmentSecret((int) $user->ID);
        $payload = [
            'enabled' => $enabled,
            'encryption_ready' => $this->authenticator->encryptionReady(),
            'recovery_left' => $enabled ? $this->authenticator->unusedRecoveryCount((int) $user->ID) : 0,
            'setup' => null,
        ];

        if ($secret !== null) {
            $otpauth = $this->authenticator->otpauthUri((string) $user->username, $secret);
            $payload['setup'] = [
                'secret' => $this->authenticator->formatSecret($secret),
                'otpauth_uri' => $otpauth,
                'qr_svg' => $this->authenticator->qrSvg($otpauth),
                'account' => $user->username,
            ];
        }

        return response()->json($payload);
    }

    public function start(Request $request): JsonResponse
    {
        $user = $request->user();
        if (! $this->authenticator->encryptionReady()) {
            return response()->json(['message' => 'Authenticator setup is not configured on this server.'], 503);
        }
        if ($this->authenticator->isEnabled($user)) {
            return response()->json(['message' => 'Microsoft Authenticator is already enabled.'], 422);
        }

        $this->authenticator->beginEnrollment((int) $user->ID, $this->authenticator->generateSecret());

        return $this->show($request);
    }

    public function cancel(Request $request): JsonResponse
    {
        $this->authenticator->clearEnrollment((int) $request->user()->ID);

        return $this->show($request);
    }

    public function confirm(Request $request): JsonResponse
    {
        $data = $request->validate([
            'code' => ['required', 'string', 'max:20'],
        ]);

        try {
            $codes = $this->authenticator->confirmEnrollment($request->user(), $data['code']);
        } catch (RuntimeException $exception) {
            return response()->json(['message' => $exception->getMessage()], 422);
        }

        return response()->json([
            'message' => 'Microsoft Authenticator is now enabled. Save your recovery codes before you leave this page.',
            'recovery_codes' => $codes,
            'status' => $this->show($request)->getData(true),
        ]);
    }

    public function disable(Request $request): JsonResponse
    {
        $data = $request->validate([
            'password' => ['required', 'string'],
            'code' => ['required', 'string', 'max:20'],
        ]);

        $user = $request->user();
        if (! $this->authenticator->isEnabled($user)) {
            return response()->json(['message' => 'Microsoft Authenticator is not enabled.'], 422);
        }
        if (! Hash::check($data['password'], $user->getAuthPassword())) {
            return response()->json(['message' => 'The password is not correct.'], 422);
        }
        if (! $this->authenticator->verifyUserCode($user, $data['code'])) {
            return response()->json(['message' => 'The authenticator or recovery code is not valid.'], 422);
        }

        $this->authenticator->disable($user);

        return response()->json([
            'message' => 'Microsoft Authenticator has been turned off.',
            'status' => $this->show($request)->getData(true),
        ]);
    }

    public function recovery(Request $request): JsonResponse
    {
        $data = $request->validate([
            'password' => ['required', 'string'],
            'code' => ['required', 'string', 'max:20'],
        ]);

        $user = $request->user();
        if (! $this->authenticator->isEnabled($user)) {
            return response()->json(['message' => 'Microsoft Authenticator is not enabled.'], 422);
        }
        if (! Hash::check($data['password'], $user->getAuthPassword())) {
            return response()->json(['message' => 'The password is not correct.'], 422);
        }
        if (! $this->authenticator->verifyUserCode($user, $data['code'])) {
            return response()->json(['message' => 'The authenticator or recovery code is not valid.'], 422);
        }

        return response()->json([
            'message' => 'New recovery codes are ready. The old codes no longer work.',
            'recovery_codes' => $this->authenticator->replaceRecoveryCodes((int) $user->ID),
            'status' => $this->show($request)->getData(true),
        ]);
    }
}
