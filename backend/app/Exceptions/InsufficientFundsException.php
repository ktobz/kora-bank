<?php

namespace App\Exceptions;

class InsufficientFundsException extends ApiException
{
    public function __construct(array $details = [])
    {
        parent::__construct(
            'Your available balance is too low for this transfer.',
            'insufficient_funds',
            422,
            $details,
        );
    }
}
