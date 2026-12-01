<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreBeneficiaryRequest;
use App\Http\Resources\BeneficiaryResource;
use App\Models\Beneficiary;
use App\Services\Security\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BeneficiaryController extends Controller
{
    public function __construct(private readonly AuditLogger $audit) {}

    public function index(Request $request): JsonResponse
    {
        $beneficiaries = Beneficiary::where('user_id', $request->user()->id)
            ->orderByDesc('created_at')
            ->get();

        return response()->json([
            'beneficiaries' => BeneficiaryResource::collection($beneficiaries),
        ]);
    }

    public function store(StoreBeneficiaryRequest $request): JsonResponse
    {
        $data = $request->validated();

        $beneficiary = Beneficiary::firstOrCreate(
            [
                'user_id' => $request->user()->id,
                'bank_code' => $data['bankCode'],
                'account_number' => $data['accountNumber'],
            ],
            [
                'name' => $data['name'],
                'bank_name' => $data['bankName'],
                'nickname' => $data['nickname'] ?? null,
                'cooling_off_until' => now()->addHours((int) config('kora.beneficiary_cooling_off_hours')),
            ],
        );

        $this->audit->log($request->user(), 'beneficiary.added', $beneficiary, [
            'bank' => $beneficiary->bank_name,
            'account_number_last4' => substr($beneficiary->account_number, -4),
        ]);

        return response()->json([
            'beneficiary' => new BeneficiaryResource($beneficiary),
        ], $beneficiary->wasRecentlyCreated ? 201 : 200);
    }

    public function destroy(Request $request, Beneficiary $beneficiary): JsonResponse
    {
        abort_if($beneficiary->user_id !== $request->user()->id, 404, 'Beneficiary not found.');

        $beneficiary->delete();
        $this->audit->log($request->user(), 'beneficiary.removed', $beneficiary);

        return response()->json(['message' => 'Beneficiary removed.']);
    }
}
