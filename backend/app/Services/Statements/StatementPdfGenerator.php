<?php

namespace App\Services\Statements;

class StatementPdfGenerator
{
    /**
     * Produces a deterministic, dependency-free PDF. No timestamps or random
     * identifiers are embedded, so the same statement data always hashes the same.
     *
     * @param  array<int, array{text: string, font?: string, size?: int}>  $lines
     */
    public function generate(array $lines, string $title = 'KORA BANK'): string
    {
        $perPage = 46;
        $pages = array_chunk($lines, $perPage) ?: [[]];

        $objects = [];
        $objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';

        $fontRegular = 3;
        $fontBold = 4;

        $kids = [];
        $nextObject = 5;

        foreach ($pages as $pageLines) {
            $pageObject = $nextObject++;
            $contentObject = $nextObject++;
            $kids[] = $pageObject.' 0 R';

            $content = "BT\n";
            $content .= "50 790 Td\n";

            foreach ($pageLines as $index => $line) {
                $font = ($line['font'] ?? 'regular') === 'bold' ? 'F2' : 'F1';
                $size = (int) ($line['size'] ?? 9);
                $text = $this->escape($line['text']);

                if ($index === 0) {
                    $content .= "/{$font} {$size} Tf\n";
                    $content .= "({$text}) Tj\n";
                } else {
                    $content .= "/{$font} {$size} Tf\n";
                    $content .= "0 -14 Td\n";
                    $content .= "({$text}) Tj\n";
                }
            }

            $content .= "ET\n";

            $objects[$pageObject] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] "
                ."/Resources << /Font << /F1 {$fontRegular} 0 R /F2 {$fontBold} 0 R >> >> "
                ."/Contents {$contentObject} 0 R >>";
            $objects[$contentObject] = "<< /Length ".strlen($content)." >>\nstream\n{$content}endstream";
        }

        $objects[2] = '<< /Type /Pages /Kids ['.implode(' ', $kids).'] /Count '.count($kids).' >>';
        $objects[$fontRegular] = '<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>';
        $objects[$fontBold] = '<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>';

        ksort($objects);

        $pdf = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
        $offsets = [];

        foreach ($objects as $number => $body) {
            if ($body === null) {
                continue;
            }
            $offsets[$number] = strlen($pdf);
            $pdf .= "{$number} 0 obj\n{$body}\nendobj\n";
        }

        $xrefOffset = strlen($pdf);
        $maxObject = max(array_keys($objects));
        $pdf .= "xref\n0 ".($maxObject + 1)."\n";
        $pdf .= "0000000000 65535 f \n";

        for ($i = 1; $i <= $maxObject; $i++) {
            if (isset($offsets[$i])) {
                $pdf .= str_pad((string) $offsets[$i], 10, '0', STR_PAD_LEFT)." 00000 n \n";
            } else {
                $pdf .= "0000000000 65535 f \n";
            }
        }

        $pdf .= "trailer\n<< /Size ".($maxObject + 1)." /Root 1 0 R >>\n";
        $pdf .= "startxref\n{$xrefOffset}\n%%EOF";

        return $pdf;
    }

    private function escape(string $text): string
    {
        $ascii = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $text) ?: $text;

        return str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $ascii);
    }
}
