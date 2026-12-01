<?php

namespace App\Services\Kyc;

use App\Exceptions\ApiException;
use App\Jobs\ScanKycDocument;
use App\Models\KycDocument;
use App\Models\User;
use App\Services\Security\AuditLogger;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;

class KycService
{
    private const ALLOWED_MIME = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'application/pdf' => 'pdf',
    ];

    private const MAX_BYTES = 10 * 1024 * 1024;

    public function __construct(private readonly AuditLogger $audit) {}

    public function presign(User $user, string $type, string $fileName, string $mime, int $sizeBytes): array
    {
        if (! in_array($type, ['bvn', 'nin', 'id_card', 'selfie', 'address'], true)) {
            throw new ApiException('Unknown document type.', 'invalid_document_type', 422);
        }

        if (! isset(self::ALLOWED_MIME[$mime])) {
            throw new ApiException('Only JPG, PNG or PDF documents are accepted.', 'invalid_document_type', 422, [
                'allowed_mime' => array_keys(self::ALLOWED_MIME),
            ]);
        }

        if ($sizeBytes <= 0 || $sizeBytes > self::MAX_BYTES) {
            throw new ApiException('Document must be smaller than 10MB.', 'invalid_document_size', 422);
        }

        $document = KycDocument::create([
            'user_id' => $user->id,
            'type' => $type,
            'status' => 'pending',
            'disk' => config('kora.kyc.disk'),
            'original_name' => $fileName,
            'mime' => $mime,
            'size_bytes' => $sizeBytes,
        ]);

        $url = URL::temporarySignedRoute(
            'kyc.uploads.put',
            now()->addMinutes(10),
            ['document' => $document->public_id],
        );

        return [
            'document' => $document,
            'uploadUrl' => $url,
            'method' => 'PUT',
            'headers' => ['Content-Type' => $mime],
            'expiresAt' => now()->addMinutes(10)->toIso8601String(),
        ];
    }

    public function storeUpload(KycDocument $document, string $contents): KycDocument
    {
        $max = self::MAX_BYTES;

        if ($contents === '' || strlen($contents) > $max) {
            throw new ApiException('Uploaded document is empty or too large.', 'invalid_upload', 422);
        }

        $extension = self::ALLOWED_MIME[$document->mime] ?? 'bin';
        $path = "kyc/{$document->user_id}/{$document->public_id}.{$extension}";

        Storage::disk($document->disk)->put($path, $contents);

        $document->forceFill([
            'file_path' => $path,
            'size_bytes' => strlen($contents),
            'sha256' => hash('sha256', $contents),
            'status' => 'scanning',
            'scan_status' => 'scanning',
            'uploaded_at' => now(),
        ])->save();

        ScanKycDocument::dispatch($document->id);

        $this->audit->log($document->user, 'kyc.uploaded', $document, ['type' => $document->type]);

        return $document->refresh();
    }

    public function scan(KycDocument $document): void
    {
        if (! $document->file_path || ! Storage::disk($document->disk)->exists($document->file_path)) {
            $document->forceFill([
                'status' => 'rejected',
                'scan_status' => 'missing',
                'rejection_reason' => 'Uploaded file could not be found.',
            ])->save();

            return;
        }

        $contents = Storage::disk($document->disk)->get($document->file_path);
        $hash = hash('sha256', (string) $contents);

        if ($document->sha256 !== null && ! hash_equals($document->sha256, $hash)) {
            $document->forceFill([
                'status' => 'rejected',
                'scan_status' => 'integrity_failed',
                'rejection_reason' => 'Document integrity check failed.',
            ])->save();

            return;
        }

        $infected = str_contains((string) $contents, 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR');

        if (app()->environment(['local', 'testing'])) {
            $testSignature = (string) config('kora.kyc_virus_scan.test_signature');

            if ($testSignature !== '' && str_contains((string) $contents, $testSignature)) {
                $infected = true;
            }
        }

        if ($infected) {
            $document->forceFill([
                'status' => 'rejected',
                'scan_status' => 'infected',
                'rejection_reason' => 'Malware detected in the uploaded document.',
            ])->save();

            $this->audit->log($document->user, 'kyc.malware_detected', $document, [], 'system');

            return;
        }

        $document->forceFill([
            'status' => 'verified',
            'scan_status' => 'clean',
            'verified_at' => now(),
        ])->save();

        if ($document->user->kyc_status === 'unverified') {
            $document->user->forceFill(['kyc_status' => 'pending'])->save();
        }

        $this->audit->log($document->user, 'kyc.scan_clean', $document, [], 'system');
    }

    public function verifiedTypes(User $user): array
    {
        return $user->kycDocuments()
            ->where('status', 'verified')
            ->pluck('type')
            ->unique()
            ->values()
            ->all();
    }
}
