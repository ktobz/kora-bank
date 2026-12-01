<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('statements', function (Blueprint $table) {
            $table->id();
            $table->uuid('public_id')->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('account_id')->constrained()->cascadeOnDelete();
            $table->string('period', 7);
            $table->string('status')->default('queued');
            $table->string('disk')->default('private');
            $table->string('file_path')->nullable();
            $table->string('sha256', 64)->nullable();
            $table->unsignedBigInteger('size_bytes')->default(0);
            $table->unsignedInteger('transaction_count')->default(0);
            $table->unsignedBigInteger('opening_balance_minor')->default(0);
            $table->unsignedBigInteger('closing_balance_minor')->default(0);
            $table->unsignedBigInteger('credits_minor')->default(0);
            $table->unsignedBigInteger('debits_minor')->default(0);
            $table->timestamp('generated_at')->nullable();
            $table->string('failure_reason')->nullable();
            $table->timestamps();

            $table->unique(['account_id', 'period']);
            $table->index(['user_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('statements');
    }
};
