# iban-validator-sprint

[![make.fun bounty](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/Leon-6688/iban-validator-sprint/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/Leon-6688/iban-validator-sprint/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

Fastest bulk IBAN checksum validator in Node: reads the single `.in` file in
`MAKEFUN_INPUT_DIR` (fallback `/input`) and writes one `CC VALID` /
`CC INVALID` answer line per input line to the matching `.out` file in
`MAKEFUN_OUTPUT_DIR` (fallback `/output`). Run as `node main.ts` (Node 22,
standard library only, no network).

## How it works

One pass over the input bytes, no string decoding. UTF-8 bytes >= 128 (the
lead/continuation bytes of accented, Greek or Cyrillic letters) are never
A-Z, a-z, 0-9, space or LF, so two 256-entry tables classify every byte:
`VAL` maps a digit to 0-9 and a letter of either case to 10-35 (anything
else to -1), and `MUL` is the decimal multiplier for appending that
character's expansion (10 for a digit, 100 for a letter). Spaces are skipped
wherever they appear; as soon as a line is known invalid (fewer than two
leading ASCII letters, a letter or punctuation in the check digits, a
punctuation/non-ASCII byte in the body, or a 35th character) the rest of the
line is skipped with `Buffer.indexOf`, a native memchr.

The checksum accumulates only the body (characters after the first four) as
a running number `r = r * MUL[b] + VAL[b]`, reduced mod 97 only when it
passes 1e12, so `r` stays far below 2^53 and every step is exact — no BigInt
and no per-character division. The rearranged IBAN number is the body
followed by the first four characters, which expand to exactly 6 digits (two
letters, two digits), so the total mod 97 is
`((r mod 97) * 27 + head) mod 97` with `27 = 10^6 mod 97`. A line is valid
when it is 15-34 characters, matches `^[A-Z]{2}\d{2}[A-Z0-9]+$` after spaces
are removed and letters upper-cased, and that remainder is 1. Answers are
written as raw bytes into one preallocated buffer.

## License

MIT — see [LICENSE](LICENSE).
