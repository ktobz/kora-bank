<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MetaController extends Controller
{
    public function banks(): JsonResponse
    {
        return response()->json([
            'banks' => [
                ['code' => '044', 'name' => 'Access Bank'],
                ['code' => '063', 'name' => 'Access Bank (Diamond)'],
                ['code' => '035', 'name' => 'ALAT by WEMA'],
                ['code' => '401', 'name' => 'ASO Savings and Loans'],
                ['code' => '050', 'name' => 'Ecobank Nigeria'],
                ['code' => '084', 'name' => 'Enterprise Bank'],
                ['code' => '070', 'name' => 'Fidelity Bank'],
                ['code' => '011', 'name' => 'First Bank of Nigeria'],
                ['code' => '214', 'name' => 'First City Monument Bank'],
                ['code' => '058', 'name' => 'Guaranty Trust Bank'],
                ['code' => '030', 'name' => 'Heritage Bank'],
                ['code' => '301', 'name' => 'Jaiz Bank'],
                ['code' => '082', 'name' => 'Keystone Bank'],
                ['code' => '526', 'name' => 'Parallex Bank'],
                ['code' => '076', 'name' => 'Polaris Bank'],
                ['code' => '101', 'name' => 'Providus Bank'],
                ['code' => '221', 'name' => 'Stanbic IBTC Bank'],
                ['code' => '068', 'name' => 'Standard Chartered Bank'],
                ['code' => '232', 'name' => 'Sterling Bank'],
                ['code' => '100', 'name' => 'Suntrust Bank'],
                ['code' => '032', 'name' => 'Union Bank of Nigeria'],
                ['code' => '033', 'name' => 'United Bank for Africa'],
                ['code' => '215', 'name' => 'Unity Bank'],
                ['code' => '035', 'name' => 'Wema Bank'],
                ['code' => '057', 'name' => 'Zenith Bank'],
                ['code' => '000', 'name' => 'Kora Bank'],
            ],
        ]);
    }

    public function health(): JsonResponse
    {
        return response()->json([
            'status' => 'ok',
            'service' => 'kora-bank-api',
            'time' => now()->toIso8601String(),
        ]);
    }
}
