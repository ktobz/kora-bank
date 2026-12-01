<?php

namespace App\Exceptions;

class LimitExceededException extends ApiException
{
    public function __construct(string $period, array $details = [])
    {
        parent::__construct(
            "This transfer exceeds your {$period} transfer limit.",
            'limit_exceeded',
            422,
            ['period' => $period] + $details,
        );
    }
}
