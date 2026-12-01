<?php

namespace App\Exceptions;

class RevalidationRequiredException extends ApiException
{
    public function __construct(array $quote)
    {
        parent::__construct(
            'Transfer conditions changed since review. Explicit acceptance is required.',
            'revalidation_required',
            409,
            ['quote' => $quote],
        );
    }
}
