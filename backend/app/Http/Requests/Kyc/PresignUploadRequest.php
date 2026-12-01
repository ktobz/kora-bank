<?php

namespace App\Http\Requests\Kyc;

use Illuminate\Foundation\Http\FormRequest;

class PresignUploadRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'type' => ['required', 'in:bvn,nin,id_card,selfie,address'],
            'fileName' => ['required', 'string', 'max:180'],
            'mime' => ['required', 'in:image/jpeg,image/png,application/pdf'],
            'sizeBytes' => ['required', 'integer', 'min:1', 'max:10485760'],
        ];
    }
}
