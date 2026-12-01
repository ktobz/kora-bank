<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\KoraTestHelpers;
use Tests\TestCase;

class CardVelocityTest extends TestCase
{
    use KoraTestHelpers, RefreshDatabase;

    public function test_card_is_auto_frozen_when_per_minute_velocity_is_exceeded(): void
    {
        \Illuminate\Support\Carbon::setTestNow(now()->startOfMinute()->addSeconds(10));

        config()->set('kora.card.velocity.minute', 2);
        config()->set('kora.card.velocity.hour', 100);
        config()->set('kora.card.velocity.day', 500);

        $user = $this->makeUser();
        $account = $this->fundAccount($user, 50_000_000);
        $card = $this->makeCard($user, $account);

        for ($i = 0; $i < 2; $i++) {
            $this->actingAs($user, 'sanctum')
                ->postJson('/api/v1/cards/'.$card->public_id.'/authorize', [
                    'amountMinor' => 10_000,
                    'merchant' => 'Shoprite',
                    'channel' => 'online',
                ])
                ->assertStatus(201);
        }

        $third = $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/cards/'.$card->public_id.'/authorize', [
                'amountMinor' => 10_000,
                'merchant' => 'Shoprite',
                'channel' => 'online',
            ]);

        $third->assertStatus(423)->assertJsonPath('code', 'card_velocity_exceeded');
        $this->assertSame('frozen', $card->refresh()->status);

        $fourth = $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/cards/'.$card->public_id.'/authorize', [
                'amountMinor' => 10_000,
                'merchant' => 'Shoprite',
                'channel' => 'online',
            ]);

        $fourth->assertStatus(423)->assertJsonPath('code', 'card_frozen');

        \Illuminate\Support\Carbon::setTestNow();
    }

    public function test_user_can_order_virtual_and_physical_cards_against_their_own_account(): void
    {
        $user = $this->makeUser();
        $account = $this->fundAccount($user, 10_000_000);

        $virtual = $this->actingAs($user, 'sanctum')->postJson('/api/v1/cards', [
            'accountId' => $account->public_id,
            'cardType' => 'virtual',
            'brand' => 'mastercard',
        ]);

        $virtual->assertStatus(201)
            ->assertJsonPath('card.cardType', 'virtual')
            ->assertJsonPath('card.status', 'active');

        $this->actingAs($user, 'sanctum')->postJson('/api/v1/cards', [
            'accountId' => $account->public_id,
            'cardType' => 'physical',
            'brand' => 'verve',
        ])->assertStatus(201)->assertJsonPath('card.cardType', 'physical');

        $intruder = $this->makeUser();
        $this->actingAs($intruder, 'sanctum')->postJson('/api/v1/cards', [
            'accountId' => $account->public_id,
            'cardType' => 'virtual',
        ])->assertStatus(404);

        $this->assertDatabaseCount('cards', 2);
    }

    public function test_replacement_cancels_the_old_card_and_issues_an_active_virtual_or_physical_card(): void
    {
        $user = $this->makeUser();
        $account = $this->fundAccount($user, 10_000_000);
        $card = $this->makeCard($user, $account, ['card_type' => 'virtual', 'last4' => '4821']);

        $response = $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/cards/'.$card->public_id.'/replace');

        $response->assertStatus(201)
            ->assertJsonPath('card.cardType', 'virtual')
            ->assertJsonPath('card.status', 'active');

        $this->assertSame('cancelled', $card->refresh()->status);
        $this->assertSame($account->public_id, $response->json('card.accountId'));
        $this->assertNotSame('4821', $response->json('card.last4'));
        $this->assertDatabaseHas('card_events', ['card_id' => $card->id, 'type' => 'replacement_requested']);
    }

    public function test_controls_and_spend_limit_are_enforced(): void
    {
        $user = $this->makeUser();
        $account = $this->fundAccount($user, 50_000_000);
        $card = $this->makeCard($user, $account, [
            'controls' => ['online' => false, 'atm' => true, 'international' => false, 'contactless' => true],
            'spend_limit_minor' => 500_000,
        ]);

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/cards/'.$card->public_id.'/authorize', [
                'amountMinor' => 10_000,
                'merchant' => 'Netflix',
                'channel' => 'online',
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', 'card_control_blocked');

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/cards/'.$card->public_id.'/authorize', [
                'amountMinor' => 600_000,
                'merchant' => 'POS Terminal',
                'channel' => 'pos',
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', 'card_limit_exceeded');
    }
}
