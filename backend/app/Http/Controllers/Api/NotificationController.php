<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\NotificationResource;
use App\Models\Notification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $limit = min(100, max(1, (int) $request->query('limit', 40)));

        $notifications = Notification::where('user_id', $request->user()->id)
            ->orderByDesc('created_at')
            ->limit($limit)
            ->get();

        return response()->json([
            'notifications' => NotificationResource::collection($notifications),
            'unreadCount' => Notification::where('user_id', $request->user()->id)->whereNull('read_at')->count(),
        ])->header('Cache-Control', 'no-store');
    }

    public function unreadCount(Request $request): JsonResponse
    {
        return response()->json([
            'unreadCount' => Notification::where('user_id', $request->user()->id)
                ->whereNull('read_at')
                ->count(),
        ])->header('Cache-Control', 'no-store');
    }

    public function markRead(Request $request, Notification $notification): JsonResponse
    {
        abort_if($notification->user_id !== $request->user()->id, 404, 'Notification not found.');

        if ($notification->read_at === null) {
            $notification->forceFill(['read_at' => now()])->save();
        }

        return response()->json([
            'notification' => new NotificationResource($notification),
            'unreadCount' => Notification::where('user_id', $request->user()->id)->whereNull('read_at')->count(),
        ]);
    }

    public function markAllRead(Request $request): JsonResponse
    {
        Notification::where('user_id', $request->user()->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return response()->json(['unreadCount' => 0]);
    }
}
