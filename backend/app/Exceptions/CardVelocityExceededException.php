<?php

namespace App\Exceptions;

class CardVelocityExceededException extends ApiException
{
    public function __construct(array $details = [])
    {
        parent::__construct(
            'Card velocity limit exceeded. The card has been frozen automatically.',
            'card_velocity_exceeded',
            423,
            $details,
        );
    }
}
