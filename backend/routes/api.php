<?php

use App\Http\Controllers\Api\AccountController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BeneficiaryController;
use App\Http\Controllers\Api\CardController;
use App\Http\Controllers\Api\InsightsController;
use App\Http\Controllers\Api\KycController;
use App\Http\Controllers\Api\MetaController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\OnboardingController;
use App\Http\Controllers\Api\SettingsController;
use App\Http\Controllers\Api\StatementController;
use App\Http\Controllers\Api\TransferController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/meta/banks', [MetaController::class, 'banks']);
    Route::get('/meta/health', [MetaController::class, 'health']);

    Route::post('/auth/register', [AuthController::class, 'register'])->middleware('throttle:login');
    Route::post('/auth/sign-in', [AuthController::class, 'signIn'])->middleware('throttle:login');
    Route::post('/auth/two-factor-challenge', [AuthController::class, 'twoFactor'])->middleware('throttle:two-factor');
    Route::post('/auth/refresh', [AuthController::class, 'refresh'])->middleware('throttle:api');

    Route::middleware('signed')->group(function () {
        Route::get('/statements/{statement}/download', [StatementController::class, 'download'])->name('statements.download');
        Route::put('/kyc/uploads/{document}', [KycController::class, 'upload'])->name('kyc.uploads.put');
    });

    Route::middleware(['auth:sanctum', 'active', 'throttle:api'])->group(function () {
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::post('/auth/sign-out', [AuthController::class, 'signOut']);

        Route::get('/accounts', [AccountController::class, 'index']);
        Route::get('/accounts/{account}', [AccountController::class, 'show']);
        Route::get('/accounts/{account}/transactions', [AccountController::class, 'transactions']);
        Route::get('/transactions/recent', [AccountController::class, 'recent']);

        Route::get('/beneficiaries', [BeneficiaryController::class, 'index']);
        Route::post('/beneficiaries', [BeneficiaryController::class, 'store']);
        Route::delete('/beneficiaries/{beneficiary}', [BeneficiaryController::class, 'destroy']);

        Route::get('/transfers', [TransferController::class, 'index']);
        Route::post('/transfers/revalidate', [TransferController::class, 'revalidate']);
        Route::get('/transfers/{transfer}', [TransferController::class, 'show']);
        Route::post('/transfers', [TransferController::class, 'store']);

        Route::get('/cards', [CardController::class, 'index']);
        Route::post('/cards', [CardController::class, 'store']);
        Route::get('/cards/{card}', [CardController::class, 'show']);
        Route::post('/cards/{card}/freeze', [CardController::class, 'freeze']);
        Route::post('/cards/{card}/unfreeze', [CardController::class, 'unfreeze']);
        Route::patch('/cards/{card}', [CardController::class, 'update']);
        Route::post('/cards/{card}/travel-notice', [CardController::class, 'travelNotice']);
        Route::post('/cards/{card}/replace', [CardController::class, 'replace']);
        Route::post('/cards/{card}/authorize', [CardController::class, 'authorizeCharge']);

        Route::get('/statements', [StatementController::class, 'index']);
        Route::post('/statements', [StatementController::class, 'generate']);
        Route::get('/statements/{statement}', [StatementController::class, 'show']);
        Route::post('/statements/{statement}/download-url', [StatementController::class, 'downloadUrl']);
        Route::get('/statements/{statement}/export', [StatementController::class, 'export']);

        Route::get('/notifications', [NotificationController::class, 'index']);
        Route::get('/notifications/unread-count', [NotificationController::class, 'unreadCount']);
        Route::post('/notifications/{notification}/read', [NotificationController::class, 'markRead']);
        Route::post('/notifications/read-all', [NotificationController::class, 'markAllRead']);

        Route::get('/insights', [InsightsController::class, 'show']);

        Route::get('/onboarding', [OnboardingController::class, 'show']);
        Route::post('/onboarding/identity', [OnboardingController::class, 'identity']);
        Route::post('/onboarding/account-type', [OnboardingController::class, 'accountType']);
        Route::post('/onboarding/address', [OnboardingController::class, 'address']);
        Route::post('/onboarding/complete', [OnboardingController::class, 'complete']);

        Route::post('/kyc/uploads/presign', [KycController::class, 'presign']);
        Route::get('/kyc/documents/{document}', [KycController::class, 'show']);

        Route::get('/settings', [SettingsController::class, 'index']);
        Route::patch('/settings/profile', [SettingsController::class, 'updateProfile']);
        Route::patch('/settings/preferences', [SettingsController::class, 'updateSettings']);
        Route::get('/settings/audit-logs', [SettingsController::class, 'auditLogs']);
        Route::post('/settings/security/2fa/setup', [SettingsController::class, 'setupTwoFactor']);
        Route::post('/settings/security/2fa/enable', [SettingsController::class, 'enableTwoFactor']);
        Route::post('/settings/security/2fa/disable', [SettingsController::class, 'disableTwoFactor']);
        Route::patch('/settings/devices/{device}', [SettingsController::class, 'updateDevice']);
        Route::delete('/settings/devices/{device}', [SettingsController::class, 'revokeDevice']);
        Route::post('/settings/security/revoke-sessions', [SettingsController::class, 'revokeAllSessions']);
    });
});
