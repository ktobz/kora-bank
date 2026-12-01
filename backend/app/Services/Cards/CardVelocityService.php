<?php

namespace App\Services\Cards;

use App\Exceptions\CardVelocityExceededException;
use App\Models\Card;
use App\Services\Notifications\NotificationService;
use App\Services\Security\AuditLogger;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;

class CardVelocityService
{
    public function __construct(
        private readonly NotificationService $notifications,
        private readonly AuditLogger $audit,
    ) {}

    public function record(Card $card): array
    {
        $now = Carbon::now();
        $windows = [
            'minute' => [$this->key($card, 'minute', $now->format('YmdHi')), (int) config('kora.card.velocity.minute'), 90, 'Per-minute'],
            'hour' => [$this->key($card, 'hour', $now->format('YmdH')), (int) config('kora.card.velocity.hour'), 3700, 'Hourly'],
            'day' => [$this->key($card, 'day', $now->format('Ymd')), (int) config('kora.card.velocity.day'), 90000, 'Daily'],
        ];

        $counts = [];

        foreach ($windows as $window => [$key, $limit, $ttl, $label]) {
            if (! Cache::has($key)) {
                Cache::put($key, 0, $ttl);
            }

            $count = (int) Cache::increment($key);
            $counts[$window] = ['count' => $count, 'limit' => $limit];

            if ($count > $limit) {
                $this->freeze($card, $window, $count, $limit);

                throw new CardVelocityExceededException([
                    'window' => $window,
                    'count' => $count,
                    'limit' => $limit,
                    'card_status' => Card::FROZEN,
                ]);
            }
        }

        return $counts;
    }

    public function reset(Card $card): void
    {
        $now = Carbon::now();

        Cache::forget($this->key($card, 'minute', $now->format('YmdHi')));
        Cache::forget($this->key($card, 'hour', $now->format('YmdH')));
        Cache::forget($this->key($card, 'day', $now->format('Ymd')));
    }

    private function freeze(Card $card, string $window, int $count, int $limit): void
    {
        if ($card->status !== Card::FROZEN) {
            $card->forceFill(['status' => Card::FROZEN, 'frozen_at' => now()])->save();
        }

        $card->events()->create([
            'type' => 'auto_freeze',
            'meta' => ['window' => $window, 'count' => $count, 'limit' => $limit],
            'created_at' => now(),
        ]);

        $this->audit->log($card->user, 'card.auto_frozen', $card, [
            'window' => $window,
            'count' => $count,
            'limit' => $limit,
        ], 'system');

        $this->notifications->notify(
            $card->user,
            'Card frozen automatically',
            "We froze your card ending {$card->last4} after {$count} charges within one {$window}.",
            'security',
            ['card_id' => $card->public_id, 'window' => $window],
        );
    }

    private function key(Card $card, string $window, string $bucket): string
    {
        return "card:velocity:{$card->id}:{$window}:{$bucket}";
    }
}
