<?php

namespace App\Services;

use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class AuthSessionService
{
    /**
     * @return array{token: string, token_type: string, user: UserResource, expires_in: int}
     */
    public function issue(User $user, Request $request): array
    {
        $token = $user->createToken('api')->plainTextToken;

        // Keep at most a few concurrent API sessions per user.
        // Use LIMIT (not bare OFFSET) so MariaDB accepts the query.
        $keepIds = $user->tokens()->orderByDesc('id')->limit(4)->pluck('id');
        $user->tokens()
            ->whereNotIn('id', $keepIds)
            ->delete();

        try {
            $user->logins()->create([
                'when' => now(),
                'IP' => $request->ip() ?? '0.0.0.0',
                'agent' => Str::limit((string) $request->userAgent(), 512, ''),
            ]);
        } catch (\Throwable) {
            // A failed login-history row must not block a valid sign-in.
        }

        return [
            'token' => $token,
            'token_type' => 'Bearer',
            'user' => new UserResource($user->load('role')),
            'expires_in' => (int) config('sanctum.expiration', 480) * 60,
        ];
    }
}
