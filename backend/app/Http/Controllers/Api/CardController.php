<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Cards\CardAuthorizationRequest;
use App\Http\Requests\Cards\TravelNoticeRequest;
use App\Http\Requests\Cards\UpdateCardRequest;
use App\Http\Resources\CardResource;
use App\Http\Resources\TransactionResource;
use App\Models\Account;
use App\Models\Card;
use App\Services\Cards\CardAuthorizationService;
use App\Services\Cards\CardVelocityService;
use App\Services\Notifications\NotificationService;
use App\Services\Security\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CardController extends Controller
{
    public function __construct(
        private readonly AuditLogger $audit,
        private readonly NotificationService $notifications,
        private readonly CardVelocityService $velocity,
        private readonly CardAuthorizationService $authorizations,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $cards = Card::where('user_id', $request->user()->id)
            ->with('account')
            ->orderByDesc('created_at')
            ->get();

        return response()->json([
            'cards' => CardResource::collection($cards),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'accountId' => ['required', 'uuid'],
            'cardType' => ['required', 'in:virtual,physical'],
            'brand' => ['nullable', 'in:verve,mastercard'],
        ]);

        $user = $request->user();

        $account = Account::where('public_id', $data['accountId'])
            ->where('user_id', $user->id)
            ->firstOrFail();

        if ($account->status !== 'active') {
            throw new ApiException('Cards can only be issued against an active account.', 'account_restricted', 422);
        }

        $activeCards = Card::where('user_id', $user->id)
            ->whereIn('status', [Card::ACTIVE, Card::FROZEN])
            ->count();

        if ($activeCards >= 5) {
            throw new ApiException('You have reached the maximum of five active Kora cards.', 'card_limit_reached', 422);
        }

        $last4 = (string) random_int(1000, 9999);
        while (Card::where('user_id', $user->id)->where('last4', $last4)->exists()) {
            $last4 = (string) random_int(1000, 9999);
        }

        $card = Card::create([
            'user_id' => $user->id,
            'account_id' => $account->id,
            'name_on_card' => strtoupper($user->name),
            'brand' => $data['brand'] ?? 'verve',
            'card_type' => $data['cardType'],
            'last4' => $last4,
            'exp_month' => (int) now()->addYears(3)->format('n'),
            'exp_year' => (int) now()->addYears(3)->format('Y'),
            'status' => Card::ACTIVE,
            'spend_limit_minor' => (int) config('kora.card.default_spend_limit_minor'),
            'controls' => [
                'online' => true,
                'atm' => true,
                'international' => false,
                'contactless' => true,
            ],
        ]);

        $card->events()->create([
            'type' => 'issued',
            'meta' => ['card_type' => $card->card_type],
            'created_at' => now(),
        ]);
        $this->audit->log($user, 'card.issued', $card, ['card_type' => $card->card_type]);
        $this->notifications->notify(
            $user,
            'New card issued',
            "Your {$card->card_type} card ending {$card->last4} is ready to use.",
            'account',
            ['card_id' => $card->public_id],
        );

        return response()->json([
            'card' => new CardResource($card->load('account')),
        ], 201);
    }

    public function show(Request $request, Card $card): JsonResponse
    {
        $this->authorizeCard($request, $card);

        $card->load('account');
        $events = $card->events()->limit(10)->get();

        return response()->json([
            'card' => new CardResource($card),
            'events' => $events->map(fn ($event) => [
                'type' => $event->type,
                'meta' => $event->meta,
                'createdAt' => $event->created_at?->toIso8601String(),
            ]),
        ]);
    }

    public function freeze(Request $request, Card $card): JsonResponse
    {
        $this->authorizeCard($request, $card);

        if ($card->status !== Card::ACTIVE) {
            throw new ApiException('Only an active card can be frozen.', 'invalid_card_state', 422);
        }

        $card->forceFill(['status' => Card::FROZEN, 'frozen_at' => now()])->save();
        $this->velocity->reset($card);

        $card->events()->create(['type' => 'frozen', 'meta' => ['by' => 'user'], 'created_at' => now()]);
        $this->audit->log($request->user(), 'card.frozen', $card);
        $this->notifications->notify($request->user(), 'Card frozen', "Card ending {$card->last4} is now frozen.", 'security');

        return response()->json(['card' => new CardResource($card->load('account'))]);
    }

    public function unfreeze(Request $request, Card $card): JsonResponse
    {
        $this->authorizeCard($request, $card);

        if ($card->status !== Card::FROZEN) {
            throw new ApiException('Only a frozen card can be unfrozen.', 'invalid_card_state', 422);
        }

        $card->forceFill(['status' => Card::ACTIVE, 'frozen_at' => null])->save();
        $this->velocity->reset($card);

        $card->events()->create(['type' => 'unfrozen', 'meta' => ['by' => 'user'], 'created_at' => now()]);
        $this->audit->log($request->user(), 'card.unfrozen', $card);
        $this->notifications->notify($request->user(), 'Card unfrozen', "Card ending {$card->last4} is active again.", 'security');

        return response()->json(['card' => new CardResource($card->load('account'))]);
    }

    public function update(Request $request, Card $card): JsonResponse
    {
        $this->authorizeCard($request, $card);
        $data = $request->validated();

        $controls = array_merge($card->controls ?? [
            'online' => true,
            'atm' => true,
            'international' => false,
            'contactless' => true,
        ], array_filter($data['controls'], fn ($value) => $value !== null));

        $card->forceFill([
            'controls' => $controls,
            'spend_limit_minor' => $data['spendLimitMinor'] ?? $card->spend_limit_minor,
        ])->save();

        $card->events()->create(['type' => 'controls_updated', 'meta' => $controls, 'created_at' => now()]);
        $this->audit->log($request->user(), 'card.controls_updated', $card, $controls);

        return response()->json(['card' => new CardResource($card->load('account'))]);
    }

    public function replace(Request $request, Card $card): JsonResponse
    {
        $this->authorizeCard($request, $card);

        if ($card->status === Card::CANCELLED) {
            throw new ApiException('A cancelled card cannot be replaced again.', 'invalid_card_state', 422);
        }

        $last4 = (string) random_int(1000, 9999);
        while (Card::where('user_id', $card->user_id)->where('last4', $last4)->exists()) {
            $last4 = (string) random_int(1000, 9999);
        }

        $replacement = Card::create([
            'user_id' => $card->user_id,
            'account_id' => $card->account_id,
            'name_on_card' => $card->name_on_card,
            'brand' => $card->brand,
            'card_type' => $card->card_type ?? 'physical',
            'last4' => $last4,
            'exp_month' => (int) now()->addYears(3)->format('n'),
            'exp_year' => (int) now()->addYears(3)->format('Y'),
            'status' => Card::ACTIVE,
            'spend_limit_minor' => $card->spend_limit_minor,
            'controls' => $card->controls,
        ]);

        $card->forceFill(['status' => Card::CANCELLED, 'cancelled_at' => now()])->save();
        $card->events()->create([
            'type' => 'replacement_requested',
            'meta' => ['replacement_id' => $replacement->public_id],
            'created_at' => now(),
        ]);
        $replacement->events()->create([
            'type' => 'replacement_issued',
            'meta' => ['replaces_id' => $card->public_id],
            'created_at' => now(),
        ]);

        $this->audit->log($request->user(), 'card.replacement_requested', $card, [
            'replacement_last4' => $replacement->last4,
        ]);
        $this->notifications->notify(
            $request->user(),
            'Replacement card issued',
            "A replacement {$replacement->card_type} card ending {$replacement->last4} is active. The old card ending {$card->last4} is cancelled.",
            'security',
            ['card_id' => $replacement->public_id],
        );

        return response()->json([
            'card' => new CardResource($replacement->load('account')),
            'replacedCardId' => $card->public_id,
        ], 201);
    }

    public function travelNotice(TravelNoticeRequest $request, Card $card): JsonResponse
    {
        $this->authorizeCard($request, $card);
        $data = $request->validated();

        $card->forceFill(['travel_notice' => $data])->save();
        $card->events()->create(['type' => 'travel_notice', 'meta' => $data, 'created_at' => now()]);
        $this->audit->log($request->user(), 'card.travel_notice', $card, $data);

        return response()->json(['card' => new CardResource($card->load('account'))]);
    }

    public function authorizeCharge(CardAuthorizationRequest $request, Card $card): JsonResponse
    {
        $this->authorizeCard($request, $card);
        $data = $request->validated();

        $transaction = $this->authorizations->authorize(
            $request->user(),
            $card,
            (int) $data['amountMinor'],
            $data['merchant'],
            $data['channel'] ?? 'online',
            (bool) ($data['international'] ?? false),
        );

        return response()->json([
            'transaction' => new TransactionResource($transaction),
            'card' => new CardResource($card->refresh()->load('account')),
        ], 201);
    }

    private function authorizeCard(Request $request, Card $card): void
    {
        abort_if($card->user_id !== $request->user()->id, 404, 'Card not found.');
    }
}
