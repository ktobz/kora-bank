<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreBeneficiaryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'bankName' => ['required', 'string', 'max:120'],
            'bankCode' => ['required', 'string', 'max:10'],
            'accountNumber' => ['required', 'digits:10'],
            'nickname' => ['nullable', 'string', 'max:60'],
        ];
    }
}
