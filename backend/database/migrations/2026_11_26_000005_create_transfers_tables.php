<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('transfers', function (Blueprint $table) {
            $table->id();
            $table->uuid('public_id')->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('source_account_id')->constrained('accounts');
            $table->foreignId('beneficiary_id')->nullable()->constrained('beneficiaries')->nullOnDelete();
            $table->string('beneficiary_name');
            $table->string('beneficiary_bank_name');
            $table->string('beneficiary_bank_code', 10);
            $table->string('beneficiary_account_number', 20);
            $table->unsignedBigInteger('amount_minor');
            $table->unsignedBigInteger('fee_minor')->default(0);
            $table->string('currency', 3)->default('NGN');
            $table->string('status')->default('draft');
            $table->string('idempotency_key');
            $table->string('revalidation_hash')->nullable();
            $table->json('accepted_values')->nullable();
            $table->string('memo')->nullable();
            $table->string('schedule_type')->default('immediate');
            $table->timestamp('scheduled_for')->nullable();
            $table->string('reference')->unique();
            $table->string('failure_code')->nullable();
            $table->string('failure_reason')->nullable();
            $table->unsignedBigInteger('available_balance_minor')->nullable();
            $table->unsignedBigInteger('resulting_balance_minor')->nullable();
            $table->timestamp('estimated_arrival_at')->nullable();
            $table->timestamp('submitted_at')->nullable();
            $table->timestamp('confirmed_at')->nullable();
            $table->timestamps();

            $table->unique(['user_id', 'idempotency_key']);
            $table->index(['user_id', 'status']);
            $table->index(['source_account_id', 'created_at']);
        });

        Schema::create('transfer_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('transfer_id')->constrained()->cascadeOnDelete();
            $table->string('state');
            $table->json('meta')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['transfer_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('transfer_events');
        Schema::dropIfExists('transfers');
    }
};
