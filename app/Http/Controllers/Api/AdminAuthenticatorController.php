<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuthenticatorService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminAuthenticatorController extends Controller
{
    public function __construct(private readonly AuthenticatorService $authenticator) {}

    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()?->isSuperuser(), 403, 'Superuser access required.');

        $users = User::query()
            ->where('active', 1)
            ->where('totp_enabled', 1)
            ->orderBy('lastname')
            ->orderBy('firstname')
            ->get(['ID', 'firstname', 'lastname', 'username'])
            ->map(fn (User $user) => [
                'ID' => $user->ID,
                'firstname' => $user->firstname,
                'lastname' => $user->lastname,
                'username' => $user->username,
            ]);

        return response()->json(['users' => $users]);
    }

    public function reset(Request $request): JsonResponse
    {
        abort_unless($request->user()?->isSuperuser(), 403, 'Superuser access required.');

        $data = $request->validate([
            'user_ID' => ['required', 'integer'],
        ]);

        $user = User::query()->whereKey($data['user_ID'])->first();
        if (! $user || ! $this->authenticator->isEnabled($user)) {
            return response()->json([
                'message' => 'That user does not have Microsoft Authenticator enabled.',
            ], 422);
        }

        $this->authenticator->disable($user);

        return response()->json([
            'message' => 'Microsoft Authenticator was turned off for that user. They can sign in with their password and set it up again.',
        ]);
    }
}
