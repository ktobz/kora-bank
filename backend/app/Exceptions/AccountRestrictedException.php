<?php

namespace App\Exceptions;

class AccountRestrictedException extends ApiException
{
    public function __construct(string $reason = 'This account cannot be used for transfers.')
    {
        parent::__construct($reason, 'account_restricted', 422);
    }
}
