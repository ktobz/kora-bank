<?php

namespace App\Http\Requests\Cards;

use Illuminate\Foundation\Http\FormRequest;

class UpdateCardRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'controls' => ['required', 'array'],
            'controls.online' => ['nullable', 'boolean'],
            'controls.atm' => ['nullable', 'boolean'],
            'controls.international' => ['nullable', 'boolean'],
            'controls.contactless' => ['nullable', 'boolean'],
            'spendLimitMinor' => ['nullable', 'integer', 'min:10000', 'max:500000000'],
        ];
    }
}
