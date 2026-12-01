<?php

namespace App\Support;

final class Money
{
    public static function format(int $minor, string $currency = 'NGN'): string
    {
        $symbol = $currency === 'NGN' ? '₦' : strtoupper($currency).' ';
        $major = intdiv($minor, 100);
        $kobo = abs($minor % 100);

        return $symbol.number_format($major).'.'.str_pad((string) $kobo, 2, '0', STR_PAD_LEFT);
    }

    public static function toMinor(int|float|string $major): int
    {
        return (int) round(((float) $major) * 100);
    }
}
