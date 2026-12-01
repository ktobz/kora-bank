<?php

namespace App\Http\Requests\Statements;

use Illuminate\Foundation\Http\FormRequest;

class GenerateStatementRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'accountId' => ['required', 'uuid'],
            'period' => ['required', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'format' => ['nullable', 'in:pdf,csv,ofx'],
        ];
    }
}
