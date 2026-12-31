<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\AuthenticatorService;
use App\Services\AuthSessionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class LoginMfaController extends Controller
{
    public function __construct(
        private readonly AuthenticatorService $authenticator,
        private readonly AuthSessionService $sessions,
    ) {}

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ticket' => ['required', 'string', 'max:80'],
            'code' => ['required', 'string', 'max:20'],
        ]);

        if ($this->authenticator->pendingLogin($data['ticket']) === null) {
            return response()->json([
                'message' => 'The authenticator check expired or had too many failed attempts. Please sign in again.',
                'locked' => true,
            ], 401);
        }

        $user = $this->authenticator->pendingUser($data['ticket']);
        if (! $user || ! $this->authenticator->isEnabled($user)) {
            $this->authenticator->clearPendingLogin($data['ticket']);

            return response()->json([
                'message' => 'Please sign in with your e-mail address and password again.',
                'locked' => true,
            ], 401);
        }

        $ticket = $data['ticket'];
        if ($this->authenticator->verifyUserCode($user, $data['code'])) {
            $this->authenticator->clearPendingLogin($ticket);

            return response()->json($this->sessions->issue($user, $request));
        }

        if (! $this->authenticator->registerFailedAttempt($ticket)) {
            return response()->json([
                'message' => 'The authenticator check expired or had too many failed attempts. Please sign in again.',
                'locked' => true,
            ], 401);
        }

        $remaining = $this->authenticator->remainingAttempts($ticket);

        return response()->json([
            'message' => 'That code is not valid. '.$remaining.' attempt'.($remaining === 1 ? '' : 's').' left.',
            'remaining' => $remaining,
        ], 422);
    }

    public function destroy(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ticket' => ['required', 'string', 'max:80'],
        ]);
        $this->authenticator->clearPendingLogin($data['ticket']);

        return response()->json(['message' => 'Sign-in cancelled.']);
    }
}
