<?php

namespace App\Services\Security;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

class AuditLogger
{
    public function log(
        ?User $user,
        string $action,
        ?Model $subject = null,
        array $meta = [],
        string $actor = 'user',
    ): AuditLog {
        return DB::transaction(function () use ($user, $action, $subject, $meta, $actor) {
            $prev = AuditLog::query()->latest('id')->lockForUpdate()->first();
            $createdAt = now()->startOfSecond();
            $payload = json_encode([
                'user_id' => $user?->id,
                'actor' => $actor,
                'action' => $action,
                'subject_type' => $subject ? $subject::class : null,
                'subject_id' => $subject?->getKey() !== null ? (string) $subject->getKey() : null,
                'meta' => $meta,
                'created_at' => $createdAt->toIso8601String(),
            ], JSON_UNESCAPED_SLASHES);

            $hash = hash('sha256', ($prev?->hash ?? 'GENESIS').'|'.$payload);

            return AuditLog::create([
                'user_id' => $user?->id,
                'actor' => $actor,
                'action' => $action,
                'subject_type' => $subject ? class_basename($subject) : null,
                'subject_id' => $subject?->getKey(),
                'ip' => request()?->ip(),
                'user_agent' => substr((string) request()?->userAgent(), 0, 250),
                'meta' => $meta,
                'prev_hash' => $prev?->hash,
                'hash' => $hash,
                'created_at' => $createdAt,
            ]);
        });
    }

    public function verifyChain(): bool
    {
        $previous = null;
        foreach (AuditLog::query()->orderBy('id')->cursor() as $log) {
            $payload = json_encode([
                'user_id' => $log->user_id,
                'actor' => $log->actor,
                'action' => $log->action,
                'subject_type' => $log->subject_type ? $this->fqcn($log->subject_type) : null,
                'subject_id' => $log->subject_id,
                'meta' => $log->meta,
                'created_at' => $log->created_at->toIso8601String(),
            ], JSON_UNESCAPED_SLASHES);

            $expected = hash('sha256', ($previous ?? 'GENESIS').'|'.$payload);

            if ($log->hash !== $expected) {
                return false;
            }

            $previous = $log->hash;
        }

        return true;
    }

    private function fqcn(string $basename): string
    {
        if (str_contains($basename, '\\')) {
            return $basename;
        }

        return 'App\\Models\\'.$basename;
    }
}
