<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('beneficiaries', function (Blueprint $table) {
            $table->id();
            $table->uuid('public_id')->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('bank_name');
            $table->string('bank_code', 10);
            $table->string('account_number', 20);
            $table->string('nickname')->nullable();
            $table->string('status')->default('active');
            $table->timestamp('cooling_off_until')->nullable();
            $table->timestamps();

            $table->unique(['user_id', 'bank_code', 'account_number']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('beneficiaries');
    }
};
