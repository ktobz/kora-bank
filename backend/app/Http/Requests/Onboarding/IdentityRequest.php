<?php

namespace App\Http\Requests\Onboarding;

use Illuminate\Foundation\Http\FormRequest;

class IdentityRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'bvn' => ['required', 'digits:11'],
            'nin' => ['nullable', 'digits:11'],
            'dateOfBirth' => ['required', 'date', 'before:today'],
            'accountType' => ['nullable', 'in:current,savings'],
        ];
    }
}
