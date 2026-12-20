<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class AuthController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'username' => ['required', 'string'],
            'password' => ['required', 'string'],
        ]);

        $user = User::query()
            ->where('username', $credentials['username'])
            ->where('active', 1)
            ->first();

        $passwordMatches = false;
        if ($user) {
            try {
                $passwordMatches = Hash::check($credentials['password'], $user->getAuthPassword());
            } catch (\RuntimeException) {
                $passwordMatches = false;
            }
        }

        if (! $passwordMatches) {
            return response()->json([
                'message' => 'These credentials do not match our records.',
            ], 401);
        }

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

        return response()->json([
            'token' => $token,
            'token_type' => 'Bearer',
            'user' => new UserResource($user->load('role')),
            'expires_in' => (int) config('sanctum.expiration', 480) * 60,
        ]);
    }

    public function show(Request $request): UserResource
    {
        return new UserResource($request->user()->load('role'));
    }

    public function profile(Request $request): JsonResponse
    {
        $viewer = $request->user();
        $personId = $request->integer('p');
        $user = $personId > 0
            ? User::query()->where('active', 1)->whereKey($personId)->firstOrFail()->load('role')
            : $viewer->load('role');
        $own = (int) $user->ID === (int) $viewer->ID;

        $stakes = $user->jurisdictionStakes()
            ->with('jurisdiction')
            ->get()
            ->sortBy(fn ($stake) => mb_strtolower((string) ($stake->jurisdiction?->name_english ?? '')))
            ->values()
            ->map(fn ($stake) => [
                'jurisdiction_ID' => $stake->jurisdiction_ID,
                'iso3166' => $stake->jurisdiction?->iso3166,
                'segment_name' => $stake->jurisdiction?->segment_name,
                'flag' => $stake->jurisdiction?->flag,
                'as_deputy' => (bool) $stake->as_deputy,
            ]);

        $logins = $own
            ? $user->logins()
                ->orderByDesc('when')
                ->limit(10)
                ->get(['when', 'IP', 'agent'])
                ->map(fn ($login) => [
                    'when' => $login->when?->utc()->format('Y-m-d H:i:s'),
                    'IP' => $login->IP,
                    'agent' => $login->agent,
                ])
            : [];

        $payload = (new UserResource($user))->resolve($request);
        if (! $own && filled($user->avatar)) {
            $payload['avatar_url'] = '/users/'.$user->ID.'/avatar?v='.rawurlencode((string) $user->avatar);
        }

        return response()->json([
            'user' => $payload,
            'stakes' => $stakes,
            'logins' => $logins,
            'own' => $own,
        ]);
    }

    public function userAvatar(Request $request, User $user): BinaryFileResponse|JsonResponse
    {
        if (! filled($user->avatar)) {
            return response()->json(['message' => 'No profile picture uploaded.'], 404);
        }

        $path = Storage::disk('local')->path('avatars/'.$user->avatar);
        if (! is_file($path)) {
            return response()->json(['message' => 'No profile picture uploaded.'], 404);
        }

        return response()->file($path, [
            'Cache-Control' => 'private, max-age=3600',
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $data = $request->validate([
            'decolorize_avatars' => ['sometimes', 'boolean'],
            'jobtitle' => ['sometimes', 'nullable', 'string', 'max:255'],
            'bcolor' => ['sometimes', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'color' => ['sometimes', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'notifications' => ['sometimes', 'string', 'in:off,daily,weekly'],
        ]);

        $user = $request->user();
        $user->fill($data);
        $user->save();

        return response()->json([
            'user' => (new UserResource($user->load('role')))->resolve($request),
        ]);
    }

    public function password(Request $request): JsonResponse
    {
        $data = $request->validate([
            'current_password' => ['required', 'string', 'max:50'],
            'password' => ['required', 'string', 'max:50', 'confirmed', 'regex:/^(?=.*[0-9])(?=.*[a-z])(?=.*[A-Z])\S{10,}$/'],
        ], [
            'password.regex' => 'The new password must be at least 10 characters and include a lowercase letter, an uppercase letter, and a digit.',
        ]);

        $user = $request->user();

        if (! Hash::check($data['current_password'], $user->getAuthPassword())) {
            return response()->json([
                'message' => 'The current password you entered does not match.',
            ], 422);
        }

        $user->password = Hash::make($data['password']);
        $user->save();
        $user->tokens()->delete();

        return response()->json([
            'message' => 'Password changed. Please sign in again.',
        ]);
    }

    public function uploadAvatar(Request $request): JsonResponse
    {
        $data = $request->validate([
            'avatar' => ['required', 'file', 'image', 'max:2048', 'mimes:jpg,jpeg,png,webp,gif'],
        ]);

        $user = $request->user();
        $file = $data['avatar'];
        $extension = strtolower((string) $file->getClientOriginalExtension()) ?: 'jpg';
        if (! in_array($extension, ['jpg', 'jpeg', 'png', 'webp', 'gif'], true)) {
            $extension = 'jpg';
        }

        $filename = $user->ID.'-'.Str::lower(Str::random(8)).'.'.$extension;
        $disk = Storage::disk('local');
        $disk->makeDirectory('avatars');

        if (filled($user->avatar)) {
            $disk->delete('avatars/'.$user->avatar);
        }

        $disk->putFileAs('avatars', $file, $filename);
        $user->avatar = $filename;
        $user->save();

        return response()->json([
            'user' => (new UserResource($user->load('role')))->resolve($request),
        ]);
    }

    public function avatar(Request $request): BinaryFileResponse|JsonResponse
    {
        $user = $request->user();
        if (! filled($user->avatar)) {
            return response()->json(['message' => 'No profile picture uploaded.'], 404);
        }

        $path = Storage::disk('local')->path('avatars/'.$user->avatar);
        if (! is_file($path)) {
            return response()->json(['message' => 'No profile picture uploaded.'], 404);
        }

        return response()->file($path, [
            'Cache-Control' => 'private, max-age=3600',
        ]);
    }

    public function destroyAvatar(Request $request): JsonResponse
    {
        $user = $request->user();
        if (filled($user->avatar)) {
            Storage::disk('local')->delete('avatars/'.$user->avatar);
            $user->avatar = null;
            $user->save();
        }

        return response()->json([
            'user' => (new UserResource($user->load('role')))->resolve($request),
        ]);
    }

    public function destroy(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(status: 204);
    }
}
