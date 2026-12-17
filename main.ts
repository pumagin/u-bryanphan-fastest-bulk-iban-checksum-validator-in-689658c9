// Fastest bulk IBAN checksum validator (ISO 13616 mod-97).
//
// One pass over the raw input bytes, in two phases per line. A
// 256-entry table maps every byte to its IBAN numeric value (digits
// 0-9, letters 10-35, with a-z folded to A-Z) or to a marker for
// space / newline / anything else, so spaces are skipped and case is
// folded with no regex, no per-line strings, no BigInt and no
// allocation inside the loop. CommonJS require keeps Node from
// reparsing this .ts file as an ES module at startup.
//
// Rotation trick: the checked number is tail ++ head, where head is
// the first four characters (two letters + two check digits, always
// six decimal digits once expanded) and tail is the rest. The tail
// phase accumulates the tail incrementally and reduces it mod 97
// whenever it passes 21474836, the largest value whose next step
// (x100 + 35) still fits a signed 32-bit integer. At end of line the
// line is valid iff (tail mod 97) * 10^6 + head is 1 mod 97, and
// 10^6 mod 97 = 27. Splitting head and tail keeps the hot tail loop
// free of position checks: a countdown from 30 enforces the
// 34-character maximum and doubles as the length test.
//
// Lines decided early (fewer than two leading letters, a letter in
// the check digits, punctuation or a non-ASCII letter, or a 35th
// character) jump straight to the next newline with Buffer.indexOf
// instead of scanning the rest byte by byte. Answers are written as
// raw bytes into one preallocated buffer.
const { readdirSync, readFileSync, writeFileSync } = require('node:fs');

const VAL = new Uint8Array(256).fill(102); // 102 = not [A-Za-z0-9 ], not LF
const UP = new Uint8Array(256);
for (let b = 0; b < 256; b++) UP[b] = b;
for (let b = 48; b <= 57; b++) VAL[b] = b - 48; // 0-9
for (let b = 65; b <= 90; b++) VAL[b] = b - 55; // A-Z -> 10-35
for (let b = 97; b <= 122; b++) {
  VAL[b] = b - 87; // a-z -> 10-35
  UP[b] = b - 32;
}
VAL[32] = 100; // space
VAL[10] = 101; // newline

const names = readdirSync('/input');
let name = names[0];
for (let k = 1; k < names.length; k++) {
  if (names[k].endsWith('.in')) name = names[k];
}
const buf = readFileSync('/input/' + name);
const n = buf.length;

let out = Buffer.allocUnsafe(n * 2 + 64);
let o = 0;
let i = 0;

while (i < n) {
  let pos = 0; // head characters seen (0-4)
  let tail = 0; // running value of characters from position 4 on
  let h0 = 0;
  let h1 = 0;
  let h2 = 0;
  let h3 = 0;
  let cc0 = 88; // 'X'
  let cc1 = 88;
  let kind = 0; // 0 = decide at end of line, 1 = XX INVALID, 2 = CC INVALID
  let ended = false; // the newline itself was already consumed

  // Head phase: the first four non-space characters.
  while (pos < 4) {
    if (i >= n) break;
    const b = buf[i++];
    const v = VAL[b];
    if (v < 36) {
      if (pos < 2) {
        if (v < 10) {
          kind = 1;
          break;
        }
        if (pos === 0) {
          h0 = v;
          cc0 = UP[b];
        } else {
          h1 = v;
          cc1 = UP[b];
        }
      } else {
        if (v >= 10) {
          kind = 2;
          break;
        }
        if (pos === 2) h2 = v;
        else h3 = v;
      }
      pos++;
    } else if (v === 100) {
      // space: skip
    } else if (v === 101) {
      kind = pos < 2 ? 1 : 2;
      ended = true;
      break;
    } else {
      kind = pos < 2 ? 1 : 2;
      break;
    }
  }

  // Tail phase: at most 30 more characters (34 in total). rem <= 19
  // at the newline means at least 15 characters in total.
  let rem = 30;
  if (kind === 0 && pos === 4) {
    for (;;) {
      if (i >= n) break;
      const b = buf[i++];
      const v = VAL[b];
      if (v < 36) {
        tail = v < 10 ? tail * 10 + v : tail * 100 + v;
        if (tail > 21474836) tail %= 97;
        if (--rem < 0) {
          kind = 2;
          break;
        }
      } else if (v === 100) {
        // space: skip
      } else if (v === 101) {
        ended = true;
        break;
      } else {
        kind = 2;
        break;
      }
    }
  }

  if (kind !== 0 && !ended) {
    // Answer already decided: jump to just past the next newline.
    const nl = buf.indexOf(10, i);
    i = nl < 0 ? n : nl + 1;
  }

  if (o + 11 > out.length) {
    const bigger = Buffer.allocUnsafe(out.length * 2 + 64);
    out.copy(bigger, 0, 0, o);
    out = bigger;
  }

  let valid = false;
  if (kind === 0 && pos === 4 && rem <= 19) {
    const head = ((h0 * 100 + h1) * 10 + h2) * 10 + h3;
    valid = ((tail % 97) * 27 + head) % 97 === 1;
  }
  if (kind === 1 || pos < 2) {
    cc0 = 88;
    cc1 = 88;
    valid = false;
  }
  out[o++] = cc0;
  out[o++] = cc1;
  out[o++] = 32;
  if (valid) {
    out[o++] = 86; // V
    out[o++] = 65; // A
    out[o++] = 76; // L
    out[o++] = 73; // I
    out[o++] = 68; // D
  } else {
    out[o++] = 73; // I
    out[o++] = 78; // N
    out[o++] = 86; // V
    out[o++] = 65; // A
    out[o++] = 76; // L
    out[o++] = 73; // I
    out[o++] = 68; // D
  }
  out[o++] = 10;
}

writeFileSync('/output/' + name.slice(0, -3) + '.out', out.subarray(0, o));
