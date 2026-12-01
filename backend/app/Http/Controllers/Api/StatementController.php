<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Statements\GenerateStatementRequest;
use App\Http\Resources\StatementResource;
use App\Models\Account;
use App\Models\Statement;
use App\Services\Security\AuditLogger;
use App\Services\Statements\StatementService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Symfony\Component\HttpFoundation\StreamedResponse;

class StatementController extends Controller
{
    public function __construct(
        private readonly StatementService $statements,
        private readonly AuditLogger $audit,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $statements = Statement::where('user_id', $request->user()->id)
            ->with('account')
            ->orderByDesc('period')
            ->limit(50)
            ->get();

        return response()->json([
            'statements' => StatementResource::collection($statements),
        ]);
    }

    public function generate(GenerateStatementRequest $request): JsonResponse
    {
        $data = $request->validated();
        $account = Account::where('public_id', $data['accountId'])
            ->where('user_id', $request->user()->id)
            ->firstOrFail();

        $statement = $this->statements->request($request->user(), $account, $data['period']);
        $this->audit->log($request->user(), 'statement.requested', $statement, ['period' => $data['period']]);

        return response()->json([
            'statement' => new StatementResource($statement->load('account')),
        ], 202);
    }

    public function show(Request $request, Statement $statement): JsonResponse
    {
        $this->authorizeStatement($request, $statement);

        return response()->json([
            'statement' => new StatementResource($statement->load('account')),
        ]);
    }

    public function downloadUrl(Request $request, Statement $statement): JsonResponse
    {
        $this->authorizeStatement($request, $statement);

        if ($statement->status !== 'ready') {
            throw new ApiException('This statement is still being generated.', 'statement_not_ready', 409);
        }

        $url = URL::temporarySignedRoute(
            'statements.download',
            now()->addMinutes((int) config('kora.statements.signed_url_minutes')),
            ['statement' => $statement->public_id],
        );

        $this->audit->log($request->user(), 'statement.download_link_issued', $statement);

        return response()->json([
            'url' => $url,
            'expiresAt' => now()->addMinutes((int) config('kora.statements.signed_url_minutes'))->toIso8601String(),
            'sha256' => $statement->sha256,
        ]);
    }

    public function download(Request $request, Statement $statement)
    {
        if ($statement->status !== 'ready' || ! $statement->file_path) {
            throw new ApiException('Statement is not available.', 'statement_not_ready', 409);
        }

        $disk = Storage::disk($statement->disk);

        if (! $disk->exists($statement->file_path)) {
            throw new ApiException('Statement file is missing.', 'statement_missing', 404);
        }

        $contents = $disk->get($statement->file_path);

        if (hash('sha256', $contents) !== $statement->sha256) {
            throw new ApiException('Statement integrity verification failed.', 'statement_integrity_failed', 409);
        }

        return response($contents, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="kora-statement-'.$statement->period.'.pdf"',
            'X-Content-SHA256' => $statement->sha256,
            'Cache-Control' => 'private, no-store',
        ]);
    }

    public function export(Request $request, Statement $statement): StreamedResponse
    {
        $this->authorizeStatement($request, $statement);
        $format = $request->query('format', 'csv');

        if (! in_array($format, ['csv', 'ofx'], true)) {
            throw new ApiException('Unsupported export format.', 'invalid_format', 422);
        }

        if ($statement->status !== 'ready') {
            throw new ApiException('This statement is still being generated.', 'statement_not_ready', 409);
        }

        $this->audit->log($request->user(), 'statement.exported', $statement, ['format' => $format]);

        $contents = $format === 'csv'
            ? $this->statements->exportCsv($statement)
            : $this->statements->exportOfx($statement);

        $mime = $format === 'csv' ? 'text/csv' : 'application/x-ofx';

        return response()->streamDownload(function () use ($contents) {
            echo $contents;
        }, "kora-statement-{$statement->period}.{$format}", [
            'Content-Type' => $mime,
            'Cache-Control' => 'private, no-store',
        ]);
    }

    private function authorizeStatement(Request $request, Statement $statement): void
    {
        abort_if($statement->user_id !== $request->user()->id, 404, 'Statement not found.');
    }
}
