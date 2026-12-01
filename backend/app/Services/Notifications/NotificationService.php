<?php

namespace App\Services\Notifications;

use App\Jobs\SendNotification;
use App\Models\Notification;
use App\Models\User;

class NotificationService
{
    public function notify(User $user, string $title, string $body, string $category = 'account', array $meta = []): Notification
    {
        $notification = Notification::create([
            'user_id' => $user->id,
            'title' => $title,
            'body' => $body,
            'category' => $category,
            'meta' => $meta,
        ]);

        SendNotification::dispatch($notification->id)->onQueue('notifications');

        return $notification;
    }
}
