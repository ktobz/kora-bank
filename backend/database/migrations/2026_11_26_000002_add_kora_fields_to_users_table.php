<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->uuid('public_id')->nullable()->unique()->after('id');
            $table->string('phone')->nullable()->after('email');
            $table->text('bvn')->nullable()->after('phone');
            $table->text('nin')->nullable()->after('bvn');
            $table->date('date_of_birth')->nullable();
            $table->text('address')->nullable();
            $table->string('city')->nullable();
            $table->string('state')->nullable();
            $table->string('kyc_status')->default('unverified')->index();
            $table->unsignedTinyInteger('kyc_tier')->default(0);
            $table->text('two_factor_secret')->nullable();
            $table->string('avatar_color')->nullable();
            $table->json('settings')->nullable();
            $table->string('status')->default('active');
            $table->timestamp('last_login_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'public_id', 'phone', 'bvn', 'nin', 'date_of_birth', 'address', 'city',
                'state', 'kyc_status', 'kyc_tier', 'two_factor_secret', 'avatar_color',
                'settings', 'status', 'last_login_at',
            ]);
        });
    }
};
