<?php

namespace App\Http\Requests\Cards;

use Illuminate\Foundation\Http\FormRequest;

class CardAuthorizationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'amountMinor' => ['required', 'integer', 'min:1'],
            'merchant' => ['required', 'string', 'max:120'],
            'channel' => ['nullable', 'in:online,atm,pos'],
            'international' => ['nullable', 'boolean'],
        ];
    }
}
