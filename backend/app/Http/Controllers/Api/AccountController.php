<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\AccountResource;
use App\Http\Resources\TransactionResource;
use App\Models\Account;
use App\Models\Transaction;
use App\Services\Ledger\BalanceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class AccountController extends Controller
{
    public function __construct(private readonly BalanceService $balances) {}

    public function index(Request $request): JsonResponse
    {
        $accounts = $request->user()->accounts()
            ->orderByDesc('is_primary')
            ->orderBy('created_at')
            ->get();

        return response()->json([
            'accounts' => AccountResource::collection($accounts),
            'totals' => $this->totals($accounts),
        ])->header('Cache-Control', 'no-store');
    }

    public function show(Request $request, Account $account): JsonResponse
    {
        $this->authorizeAccount($request, $account);

        return response()->json([
            'account' => new AccountResource($account),
        ])->header('Cache-Control', 'no-store');
    }

    public function transactions(Request $request, Account $account): JsonResponse
    {
        $this->authorizeAccount($request, $account);

        $filters = $this->validatedFilters($request);

        $query = Transaction::query()
            ->where('account_id', $account->id)
            ->with('transfer');

        if ($filters['search'] !== null) {
            $term = '%'.$filters['search'].'%';
            $query->where(function ($builder) use ($term) {
                $builder->where('description', 'like', $term)
                    ->orWhere('reference', 'like', $term)
                    ->orWhere('counterparty_name', 'like', $term)
                    ->orWhere('counterparty_account_number', 'like', $term);
            });
        }

        if ($filters['category'] !== 'all') {
            $query->where('category', $filters['category']);
        }

        if ($filters['type'] !== 'all') {
            $query->where('direction', $filters['type']);
        }

        if ($filters['status'] !== 'all') {
            $query->where('status', $filters['status']);
        }

        if ($filters['from'] !== null) {
            $query->where('occurred_at', '>=', $filters['from']);
        }

        if ($filters['to'] !== null) {
            $query->where('occurred_at', '<=', $filters['to']);
        }

        $summaryQuery = clone $query;
        $summaryRows = $summaryQuery->where('status', Transaction::POSTED)
            ->selectRaw('direction, SUM(amount_minor) as total, COUNT(*) as count')
            ->groupBy('direction')
            ->get();

        $creditRow = $summaryRows->firstWhere('direction', 'credit');
        $debitRow = $summaryRows->firstWhere('direction', 'debit');
        $credits = (int) ($creditRow->total ?? 0);
        $debits = (int) ($debitRow->total ?? 0);

        $query->orderBy('occurred_at', $filters['sort'] === 'oldest' ? 'asc' : 'desc');

        $paginator = $query->paginate($filters['perPage'], ['*'], 'page', $filters['page']);

        return response()->json([
            'data' => TransactionResource::collection($paginator->items()),
            'meta' => [
                'page' => $paginator->currentPage(),
                'perPage' => $paginator->perPage(),
                'total' => $paginator->total(),
                'lastPage' => $paginator->lastPage(),
                'hasMore' => $paginator->hasMorePages(),
            ],
            'summary' => [
                'creditsMinor' => $credits,
                'debitsMinor' => $debits,
                'count' => $paginator->total(),
                'from' => $filters['from']?->toIso8601String(),
                'to' => $filters['to']?->toIso8601String(),
            ],
            'balance' => $this->balances->snapshot($account),
        ])->header('Cache-Control', 'no-store');
    }

    public function recent(Request $request): JsonResponse
    {
        $limit = min(20, max(1, (int) $request->query('limit', 8)));

        $transactions = Transaction::query()
            ->where('user_id', $request->user()->id)
            ->with(['account', 'transfer'])
            ->orderByDesc('occurred_at')
            ->limit($limit)
            ->get();

        return response()->json([
            'data' => TransactionResource::collection($transactions),
        ])->header('Cache-Control', 'no-store');
    }

    private function authorizeAccount(Request $request, Account $account): void
    {
        abort_if($account->user_id !== $request->user()->id, 404, 'Account not found.');
    }

    private function totals($accounts): array
    {
        $available = 0;
        $ledger = 0;
        $holds = 0;

        foreach ($accounts as $account) {
            $snapshot = $this->balances->snapshot($account);
            $available += $snapshot['available_balance_minor'];
            $ledger += $snapshot['ledger_balance_minor'];
            $holds += $snapshot['pending_holds_minor'];
        }

        return [
            'availableBalanceMinor' => $available,
            'ledgerBalanceMinor' => $ledger,
            'pendingHoldsMinor' => $holds,
            'currency' => 'NGN',
        ];
    }

    private function validatedFilters(Request $request): array
    {
        $dateRange = (string) $request->query('dateRange', '30d');

        if (! in_array($dateRange, ['7d', '30d', '90d', '1y', 'all', 'custom'], true)) {
            $dateRange = '30d';
        }

        $from = null;
        $to = null;

        if ($dateRange === 'custom') {
            $from = $request->query('from') ? Carbon::parse($request->query('from'), 'UTC')->startOfDay() : now()->subDays(30)->startOfDay();
            $to = $request->query('to') ? Carbon::parse($request->query('to'), 'UTC')->endOfDay() : now();
        } elseif ($dateRange !== 'all') {
            $from = match ($dateRange) {
                '7d' => now()->subDays(7),
                '90d' => now()->subDays(90),
                '1y' => now()->subYear(),
                default => now()->subDays(30),
            };
        }

        $type = (string) $request->query('type', 'all');
        $status = (string) $request->query('status', 'all');
        $sort = $request->query('sort') === 'oldest' ? 'oldest' : 'newest';
        $search = $request->query('q');
        $category = (string) $request->query('category', 'all');

        return [
            'dateRange' => $dateRange,
            'from' => $from,
            'to' => $to,
            'type' => in_array($type, ['credit', 'debit'], true) ? $type : 'all',
            'status' => in_array($status, ['pending', 'posted', 'failed', 'reversed'], true) ? $status : 'all',
            'category' => $category !== '' ? $category : 'all',
            'search' => is_string($search) && trim($search) !== '' ? substr(trim($search), 0, 60) : null,
            'sort' => $sort,
            'page' => max(1, (int) $request->query('page', 1)),
            'perPage' => min(100, max(5, (int) $request->query('perPage', 20))),
        ];
    }
}
