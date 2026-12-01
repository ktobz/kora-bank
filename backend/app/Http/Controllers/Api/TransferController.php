<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Transfers\RevalidateTransferRequest;
use App\Http\Requests\Transfers\StoreTransferRequest;
use App\Http\Resources\TransferResource;
use App\Models\Account;
use App\Models\Beneficiary;
use App\Models\Transfer;
use App\Services\Security\AuditLogger;
use App\Services\Transfers\TransferService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class TransferController extends Controller
{
    public function __construct(
        private readonly TransferService $transfers,
        private readonly AuditLogger $audit,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $limit = min(50, max(1, (int) $request->query('limit', 20)));
        $status = $request->query('status');

        $query = Transfer::where('user_id', $request->user()->id)
            ->with(['sourceAccount', 'beneficiary'])
            ->orderByDesc('created_at');

        if (is_string($status) && in_array($status, [
            Transfer::DRAFT, Transfer::REVIEWING, Transfer::REVALIDATING,
            Transfer::AWAITING_ACCEPTANCE, Transfer::SUBMITTING, Transfer::CONFIRMED, Transfer::FAILED,
        ], true)) {
            $query->where('status', $status);
        }

        $transfers = $query->limit($limit)->get();

        return response()->json([
            'transfers' => TransferResource::collection($transfers),
        ])->header('Cache-Control', 'no-store');
    }

    public function show(Request $request, Transfer $transfer): JsonResponse
    {
        abort_if($transfer->user_id !== $request->user()->id, 404, 'Transfer not found.');

        $transfer->load(['sourceAccount', 'beneficiary', 'events', 'transaction']);

        return response()->json([
            'transfer' => new TransferResource($transfer),
        ])->header('Cache-Control', 'no-store');
    }

    public function revalidate(RevalidateTransferRequest $request): JsonResponse
    {
        $data = $request->validated();
        $user = $request->user();

        $account = Account::where('public_id', $data['sourceAccountId'])
            ->where('user_id', $user->id)
            ->firstOrFail();

        $beneficiary = Beneficiary::where('public_id', $data['beneficiaryId'])
            ->where('user_id', $user->id)
            ->firstOrFail();

        $scheduledFor = ($data['scheduleType'] ?? 'immediate') === 'scheduled' && ! empty($data['scheduledFor'])
            ? Carbon::parse($data['scheduledFor'])
            : null;

        $quote = $this->transfers->quote(
            $user,
            $account,
            $beneficiary,
            (int) $data['amountMinor'],
            $data['scheduleType'] ?? 'immediate',
            $scheduledFor,
        );

        $this->audit->log($user, 'transfer.revalidated', $account, [
            'amount_minor' => (int) $data['amountMinor'],
            'beneficiary' => $beneficiary->name,
            'can_transfer' => $quote['canTransfer'],
        ]);

        return response()->json(['quote' => $quote])
            ->header('Cache-Control', 'no-store');
    }

    public function store(StoreTransferRequest $request): JsonResponse
    {
        $result = $this->transfers->submit($request->user(), $request->validated());

        return response()->json([
            'transfer' => new TransferResource($result['transfer']),
            'replayed' => $result['replayed'],
        ], $result['replayed'] ? 200 : 201);
    }
}
