<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('transactions', function (Blueprint $table) {
            $table->id();
            $table->uuid('public_id')->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('account_id')->constrained()->cascadeOnDelete();
            $table->foreignId('transfer_id')->nullable()->constrained()->nullOnDelete();
            $table->string('type');
            $table->string('direction');
            $table->string('status')->default('pending');
            $table->unsignedBigInteger('amount_minor');
            $table->unsignedBigInteger('fee_minor')->default(0);
            $table->string('currency', 3)->default('NGN');
            $table->string('description');
            $table->string('counterparty_name')->nullable();
            $table->string('counterparty_account_number', 20)->nullable();
            $table->string('category')->nullable();
            $table->string('channel')->nullable();
            $table->string('reference')->unique();
            $table->unsignedBigInteger('balance_after_minor')->nullable();
            $table->timestamp('occurred_at');
            $table->timestamp('settled_at')->nullable();
            $table->json('metadata')->nullable();
            $table->timestamps();

            $table->index(['account_id', 'status']);
            $table->index(['account_id', 'occurred_at']);
            $table->index(['user_id', 'occurred_at']);
        });

        Schema::create('ledger_entries', function (Blueprint $table) {
            $table->id();
            $table->uuid('public_id')->unique();
            $table->foreignId('account_id')->constrained()->cascadeOnDelete();
            $table->foreignId('transaction_id')->constrained()->cascadeOnDelete();
            $table->string('direction');
            $table->unsignedBigInteger('amount_minor');
            $table->string('status')->default('pending');
            $table->timestamp('posted_at')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['account_id', 'status']);
            $table->index(['account_id', 'direction', 'status']);
            $table->index(['transaction_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ledger_entries');
        Schema::dropIfExists('transactions');
    }
};
