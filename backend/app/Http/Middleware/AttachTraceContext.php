<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

class AttachTraceContext
{
    public function handle(Request $request, Closure $next): Response
    {
        $incoming = $request->header('traceparent');
        $traceId = null;

        if (is_string($incoming) && preg_match('/^00-([a-f0-9]{32})-([a-f0-9]{16})-[a-f0-9]{2}$/', $incoming, $matches)) {
            $traceId = $matches[1];
        }

        $traceId ??= bin2hex(random_bytes(16));
        $requestId = (string) Str::uuid();

        Log::withContext([
            'trace_id' => $traceId,
            'request_id' => $requestId,
            'user_id' => $request->user()?->public_id,
        ]);

        $response = $next($request);

        $response->headers->set('X-Trace-Id', $traceId);
        $response->headers->set('X-Request-Id', $requestId);

        return $response;
    }
}
