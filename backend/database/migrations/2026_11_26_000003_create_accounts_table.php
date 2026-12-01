<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('accounts', function (Blueprint $table) {
            $table->id();
            $table->uuid('public_id')->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('number', 20)->unique();
            $table->string('type')->default('current');
            $table->string('currency', 3)->default('NGN');
            $table->string('status')->default('active');
            $table->unsignedInteger('interest_bps')->default(0);
            $table->boolean('is_primary')->default(false);
            $table->timestamp('opened_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('accounts');
    }
};
