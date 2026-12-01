<?php

namespace App\Exceptions;

class CoolingOffException extends ApiException
{
    public function __construct(array $details = [])
    {
        parent::__construct(
            'This beneficiary is within the 24-hour cooling-off window.',
            'beneficiary_cooling_off',
            422,
            $details,
        );
    }
}
