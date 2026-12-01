<?php

namespace App\Http\Requests\Transfers;

use Illuminate\Foundation\Http\FormRequest;

class RevalidateTransferRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'sourceAccountId' => ['required', 'uuid'],
            'beneficiaryId' => ['required', 'uuid'],
            'amountMinor' => ['required', 'integer', 'min:1'],
            'scheduleType' => ['nullable', 'in:immediate,scheduled'],
            'scheduledFor' => ['nullable', 'date', 'after:now'],
        ];
    }
}
