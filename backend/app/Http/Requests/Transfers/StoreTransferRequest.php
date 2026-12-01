<?php

namespace App\Http\Requests\Transfers;

use Illuminate\Foundation\Http\FormRequest;

class StoreTransferRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'idempotencyKey' => ['required', 'string', 'min:16', 'max:120'],
            'sourceAccountId' => ['required', 'uuid'],
            'beneficiaryId' => ['nullable', 'required_without:recipient', 'uuid'],
            'recipient' => ['nullable', 'required_without:beneficiaryId', 'array'],
            'recipient.name' => ['required_with:recipient', 'string', 'max:120'],
            'recipient.bankName' => ['required_with:recipient', 'string', 'max:120'],
            'recipient.bankCode' => ['required_with:recipient', 'string', 'max:10'],
            'recipient.accountNumber' => ['required_with:recipient', 'digits:10'],
            'amountMinor' => ['required', 'integer', 'min:1'],
            'memo' => ['nullable', 'string', 'max:100'],
            'scheduleType' => ['nullable', 'in:immediate,scheduled'],
            'scheduledFor' => ['nullable', 'required_if:scheduleType,scheduled', 'date', 'after:now'],
            'revalidationHash' => ['required', 'string', 'size:64'],
            'acceptedValues' => ['nullable', 'array'],
        ];
    }
}
