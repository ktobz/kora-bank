<?php

namespace App\Exceptions;

class KycRequiredException extends ApiException
{
    public function __construct()
    {
        parent::__construct(
            'Complete identity verification before performing this action.',
            'kyc_required',
            403,
        );
    }
}
