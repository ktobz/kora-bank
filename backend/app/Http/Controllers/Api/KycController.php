<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Kyc\PresignUploadRequest;
use App\Http\Resources\KycDocumentResource;
use App\Models\KycDocument;
use App\Services\Kyc\KycService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class KycController extends Controller
{
    public function __construct(private readonly KycService $kyc) {}

    public function presign(PresignUploadRequest $request): JsonResponse
    {
        $data = $request->validated();

        $result = $this->kyc->presign(
            $request->user(),
            $data['type'],
            $data['fileName'],
            $data['mime'],
            (int) $data['sizeBytes'],
        );

        return response()->json([
            'document' => new KycDocumentResource($result['document']),
            'upload' => [
                'url' => $result['uploadUrl'],
                'method' => $result['method'],
                'headers' => $result['headers'],
                'expiresAt' => $result['expiresAt'],
            ],
        ], 201);
    }

    public function upload(Request $request, KycDocument $document): JsonResponse
    {
        $contents = $request->getContent();

        if (! is_string($contents) || $contents === '') {
            $contents = (string) $request->file('file')?->getContent();
        }

        $document = $this->kyc->storeUpload($document, $contents);

        return response()->json([
            'document' => new KycDocumentResource($document),
        ]);
    }

    public function show(Request $request, KycDocument $document): JsonResponse
    {
        abort_if($document->user_id !== $request->user()->id, 404, 'Document not found.');

        return response()->json(['document' => new KycDocumentResource($document)]);
    }
}
