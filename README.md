# Fastest Bulk IBAN Checksum Validator in Node

[![make.fun bounty](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![entry rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/pumagin/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![entry reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/pumagin/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

A single-pass, byte-level IBAN validator for Node.js 22: it reads the
one file in `/input`, checks every line against the ISO 13616 mod-97
rule (15–34 characters, two letters, two check digits, then
alphanumerics), and writes `<CC> VALID` / `<CC> INVALID` (or
`XX INVALID`) per line to `/output`.

How it stays fast:

- One 256-entry table maps each byte to its IBAN numeric value
  (digits 0–9, letters 10–35, a-z folded to A-Z) or to a marker for
  space, newline, or anything else — no regex, no per-line strings,
  no BigInt, no allocation in the loop.
- The rotation is split into head (first four characters, always six
  expanded digits) and tail; the tail is accumulated incrementally
  and reduced mod 97 only when it would leave signed 32-bit range,
  then combined with the head via `10^6 mod 97 = 27`.
- Lines decided early (fewer than two leading letters, a letter in
  the check digits, punctuation, a non-ASCII letter, or a 35th
  character) jump to the next newline with `Buffer.indexOf`.
- Answers are written as raw bytes into one preallocated buffer, and
  CommonJS `require` avoids Node reparsing `main.ts` as ESM.

Run it with:

```sh
node main.ts
```

(with the input file placed in `/input/<id>.in`; the answer lands in
`/output/<id>.out`.)

Built for the [make.fun bounty](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?ref=z9221bm1).
