<?php

namespace App\Jobs;

use App\Models\Notification;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;

class SendNotification implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public array $backoff = [10, 60, 300];

    public function __construct(public int $notificationId)
    {
        $this->onQueue('notifications');
    }

    public function handle(): void
    {
        $notification = Notification::find($this->notificationId);

        if (! $notification) {
            return;
        }

        $meta = $notification->meta ?? [];
        $meta['delivered_at'] = now()->toIso8601String();
        $notification->forceFill(['meta' => $meta])->save();

        Log::channel('stack')->info('notification.delivered', [
            'notification' => $notification->public_id,
            'category' => $notification->category,
        ]);
    }

    public function failed(\Throwable $e): void
    {
        Log::error('notification.dead_letter', [
            'notification_id' => $this->notificationId,
            'error' => $e->getMessage(),
        ]);
    }
}
