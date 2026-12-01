<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;

class SignInRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
            'deviceId' => ['nullable', 'string', 'max:120'],
            'deviceName' => ['nullable', 'string', 'max:120'],
            'platform' => ['nullable', 'string', 'max:60'],
            'trustedDevice' => ['nullable', 'boolean'],
        ];
    }
}
