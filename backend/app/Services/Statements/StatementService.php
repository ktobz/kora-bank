<?php

namespace App\Services\Statements;

use App\Exceptions\ApiException;
use App\Jobs\GenerateStatementPdf;
use App\Models\Account;
use App\Models\Statement;
use App\Models\Transaction;
use App\Models\User;
use App\Services\Ledger\BalanceService;
use App\Support\Money;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;

class StatementService
{
    public function __construct(
        private readonly BalanceService $balances,
        private readonly StatementPdfGenerator $pdf,
    ) {}

    public function request(User $user, Account $account, string $period, string $format = 'pdf'): Statement
    {
        if ($account->user_id !== $user->id) {
            throw new ApiException('Account not found.', 'not_found', 404);
        }

        try {
            $start = Carbon::createFromFormat('Y-m-d H:i:s', $period.'-01 00:00:00', 'UTC');
        } catch (\Throwable) {
            throw new ApiException('Period must be in YYYY-MM format.', 'invalid_period', 422);
        }

        if ($start->isFuture()) {
            throw new ApiException('Statements are only available for completed months.', 'invalid_period', 422);
        }

        $statement = Statement::firstOrCreate(
            ['account_id' => $account->id, 'period' => $period],
            [
                'user_id' => $user->id,
                'status' => 'queued',
                'disk' => config('kora.statements.disk'),
            ],
        );

        if ($statement->status !== 'ready') {
            $statement->forceFill(['status' => 'queued', 'failure_reason' => null])->save();
            GenerateStatementPdf::dispatch($statement->id);
        }

        return $statement->refresh();
    }

    public function generateFile(Statement $statement): Statement
    {
        $account = $statement->account;
        $start = Carbon::createFromFormat('Y-m-d H:i:s', $statement->period.'-01 00:00:00', 'UTC');
        $end = $start->copy()->addMonth();

        $transactions = Transaction::where('account_id', $account->id)
            ->where('status', Transaction::POSTED)
            ->whereBetween('occurred_at', [$start, $end->copy()->subSecond()])
            ->orderBy('occurred_at')
            ->get();

        $opening = $this->balances->ledgerBalanceBefore($account, $start);
        $credits = (int) $transactions->where('direction', 'credit')->sum('amount_minor');
        $debits = (int) $transactions->where('direction', 'debit')->sum('amount_minor');
        $closing = $opening + $credits - $debits;

        $statement->forceFill([
            'status' => 'generating',
            'transaction_count' => $transactions->count(),
            'opening_balance_minor' => $opening,
            'closing_balance_minor' => $closing,
            'credits_minor' => $credits,
            'debits_minor' => $debits,
        ])->save();

        $lines = [
            ['text' => 'KORA BANK', 'font' => 'bold', 'size' => 16],
            ['text' => 'Monthly Account Statement', 'font' => 'bold', 'size' => 11],
            ['text' => ''],
            ['text' => 'Account: '.$account->name],
            ['text' => 'Number: '.$account->number.'    Type: '.strtoupper($account->type)],
            ['text' => 'Currency: NGN    Period: '.$statement->period],
            ['text' => 'Statement ID: '.$statement->public_id],
            ['text' => ''],
            ['text' => 'Opening balance: '.Money::format($opening)],
            ['text' => 'Total credits:   '.Money::format($credits)],
            ['text' => 'Total debits:    '.Money::format($debits)],
            ['text' => 'Closing balance: '.Money::format($closing)],
            ['text' => 'Transactions:    '.$transactions->count()],
            ['text' => str_repeat('-', 88)],
            ['text' => sprintf('%-10s %-30s %-15s %14s', 'DATE', 'DESCRIPTION', 'REFERENCE', 'AMOUNT')],
            ['text' => str_repeat('-', 88)],
        ];

        foreach ($transactions as $transaction) {
            $amount = ($transaction->direction === 'debit' ? '-' : '+').Money::format($transaction->amount_minor);
            $lines[] = ['text' => sprintf(
                '%-10s %-30s %-15s %14s',
                $transaction->occurred_at->format('d M Y'),
                substr($this->ascii($transaction->description), 0, 30),
                $transaction->reference,
                $amount,
            )];
        }

        $lines[] = ['text' => str_repeat('-', 88)];
        $lines[] = ['text' => 'Closing balance: '.Money::format($closing), 'font' => 'bold'];
        $lines[] = ['text' => ''];
        $lines[] = ['text' => 'This statement is computer generated and does not require a signature.'];
        $lines[] = ['text' => 'Kora Microfinance Bank licensed by the Central Bank of Nigeria.'];

        $pdfBytes = $this->pdf->generate($lines);
        $path = "statements/{$statement->user_id}/{$account->public_id}/{$statement->period}.pdf";

        Storage::disk($statement->disk)->put($path, $pdfBytes);

        $statement->forceFill([
            'status' => 'ready',
            'file_path' => $path,
            'sha256' => hash('sha256', $pdfBytes),
            'size_bytes' => strlen($pdfBytes),
            'generated_at' => now(),
        ])->save();

        return $statement;
    }

    public function exportCsv(Statement $statement): string
    {
        $transactions = $this->transactionsFor($statement);
        $handle = fopen('php://temp', 'r+');
        fwrite($handle, "\xEF\xBB\xBF");
        fputcsv($handle, ['Date (UTC)', 'Description', 'Reference', 'Direction', 'Amount (NGN)', 'Fee (NGN)', 'Balance (NGN)', 'Status']);

        foreach ($transactions as $transaction) {
            fputcsv($handle, [
                $transaction->occurred_at->format('Y-m-d H:i:s'),
                $transaction->description,
                $transaction->reference,
                $transaction->direction,
                number_format($transaction->amount_minor / 100, 2, '.', ''),
                number_format($transaction->fee_minor / 100, 2, '.', ''),
                $transaction->balance_after_minor === null ? '' : number_format($transaction->balance_after_minor / 100, 2, '.', ''),
                $transaction->status,
            ]);
        }

        rewind($handle);
        $csv = stream_get_contents($handle);
        fclose($handle);

        return (string) $csv;
    }

    public function exportOfx(Statement $statement): string
    {
        $account = $statement->account;
        $transactions = $this->transactionsFor($statement);
        $dt = now()->format('YmdHis');

        $body = '';
        foreach ($transactions as $transaction) {
            $type = $transaction->direction === 'credit' ? 'CREDIT' : 'DEBIT';
            $amount = ($transaction->direction === 'credit' ? '' : '-').number_format($transaction->amount_minor / 100, 2, '.', '');
            $body .= "<STMTTRN>\n"
                ."<TRNTYPE>{$type}\n"
                ."<DTPOSTED>{$transaction->occurred_at->format('YmdHis')}\n"
                ."<TRNAMT>{$amount}\n"
                ."<FITID>{$transaction->reference}\n"
                ."<NAME>{$this->ascii($transaction->description)}\n"
                ."<MEMO>{$this->ascii($transaction->description)}\n"
                ."</STMTTRN>\n";
        }

        return "OFXHEADER:100\nDATA:OFXSGML\nVERSION:102\nSECURITY:NONE\nENCODING:USASCII\n"
            ."CHARSET:1252\nCOMPRESSION:NONE\nOLDFILEUID:NONE\nNEWFILEUID:NONE\n\n"
            ."<OFX>\n<SIGNONMSGSRSV1><SONRS><STATUS><CODE>0<SEVERITY>INFO</STATUS>"
            ."<DTSERVER>{$dt}<LANGUAGE>ENG</SONRS></SIGNONMSGSRSV1>\n"
            ."<BANKMSGSRSV1><STMTTRNRS><TRNUID>{$statement->public_id}<STATUS><CODE>0<SEVERITY>INFO</STATUS>\n"
            ."<STMTRS><CURDEF>NGN<BANKACCTFROM><BANKID>KORA<ACCTID>{$account->number}<ACCTTYPE>CHECKING</BANKACCTFROM>\n"
            ."<BANKTRANLIST><DTSTART>{$statement->period}-01<DTEND>{$statement->period}-28\n"
            .$body
            ."</BANKTRANLIST>\n<LEDGERBAL><BALAMT>".number_format($statement->closing_balance_minor / 100, 2, '.', '')
            ."<DTASOF>{$dt}</LEDGERBAL>\n</STMTRS></STMTTRNRS></BANKMSGSRSV1>\n</OFX>\n";
    }

    private function transactionsFor(Statement $statement)
    {
        $start = Carbon::createFromFormat('Y-m-d H:i:s', $statement->period.'-01 00:00:00', 'UTC');
        $end = $start->copy()->addMonth();

        return Transaction::where('account_id', $statement->account_id)
            ->where('status', Transaction::POSTED)
            ->whereBetween('occurred_at', [$start, $end->copy()->subSecond()])
            ->orderBy('occurred_at')
            ->get();
    }

    private function ascii(string $value): string
    {
        return @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $value) ?: $value;
    }
}
