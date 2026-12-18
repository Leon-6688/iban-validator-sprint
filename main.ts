// Bulk IBAN checksum validator.
//
// One pass over the input bytes. Bytes >= 128 (UTF-8 lead/continuation bytes
// of accented/Greek/Cyrillic letters) are never A-Z, a-z, 0-9, space or LF,
// so two 256-entry tables classify every byte: VAL maps a digit to 0-9 and a
// letter (either case) to 10-35, anything else to -1; MUL is the decimal
// multiplier for appending that character's expansion (10 for a digit, 100
// for a letter). Spaces and LF are checked before the table lookup. As soon
// as a line is known invalid (bad leading letters, bad check digits, a
// punctuation/non-ASCII byte, or a 35th character) the rest of the line is
// skipped with Buffer.indexOf (native memchr).
//
// Checksum: the body (characters after the first four) is accumulated as a
// running number r = r * MUL[b] + VAL[b], reduced mod 97 only when it passes
// 1e12, so r stays far below 2^53 and every step is exact. The rearranged
// number is the body followed by the first four characters, which expand to
// exactly 6 digits (two letters, two digits), so the total mod 97 is
// ((r mod 97) * (10^6 mod 97) + head) mod 97, and 10^6 mod 97 = 27.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

function main() {
  const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
  let name = '';
  for (const f of readdirSync(inDir)) {
    if (f.endsWith('.in')) { name = f; break; }
  }
  const buf = readFileSync(inDir + '/' + name);
  const len = buf.length;

  const VAL = new Int8Array(256).fill(-1);
  const MUL = new Uint8Array(256);
  for (let d = 0; d < 10; d++) { VAL[48 + d] = d; MUL[48 + d] = 10; }
  for (let c = 0; c < 26; c++) {
    VAL[65 + c] = 10 + c; MUL[65 + c] = 100;
    VAL[97 + c] = 10 + c; MUL[97 + c] = 100;
  }

  let out = Buffer.allocUnsafe(Math.max(len, 65536));
  let op = 0;
  let i = 0;

  while (i < len) {
    if (op + 11 > out.length) {
      const bigger = Buffer.allocUnsafe(out.length * 2);
      out.copy(bigger, 0, 0, op);
      out = bigger;
    }
    let cc0 = 88; // 'X'
    let cc1 = 88;
    let valid = false;

    line: {
      // First non-space byte.
      while (i < len && buf[i] === 32) i++;
      if (i >= len) break line; // spaces-only final line, no LF
      let b = buf[i];
      if (b === 10) { i++; break line; } // empty / spaces-only line
      const v0 = VAL[b];
      if (v0 < 10) { // not an ASCII letter
        const j = buf.indexOf(10, i);
        i = j < 0 ? len : j + 1;
        break line;
      }
      cc0 = b & 0xdf; // upper-case (b is A-Z or a-z)
      i++;

      // Second non-space byte.
      while (i < len && buf[i] === 32) i++;
      if (i >= len) { cc0 = 88; break line; } // one letter only
      b = buf[i];
      if (b === 10) { i++; cc0 = 88; break line; }
      const v1 = VAL[b];
      if (v1 < 10) {
        const j = buf.indexOf(10, i);
        i = j < 0 ? len : j + 1;
        cc0 = 88;
        break line;
      }
      cc1 = b & 0xdf;
      i++;

      // Two check digits.
      let head = (v0 * 100 + v1) * 100;
      for (let k = 0; k < 2; k++) {
        while (i < len && buf[i] === 32) i++;
        if (i >= len) break line;
        b = buf[i];
        if (b === 10) { i++; break line; }
        const d = b - 48;
        if (d < 0 || d > 9) {
          const j = buf.indexOf(10, i);
          i = j < 0 ? len : j + 1;
          break line;
        }
        head += k === 0 ? d * 10 : d;
        i++;
      }

      // Body: alphanumeric bytes, spaces skipped, until LF / EOF / bad byte.
      let n = 4;
      let r = 0;
      let bad = false;
      while (i < len) {
        b = buf[i++];
        if (b === 10) break;
        if (b === 32) continue;
        const v = VAL[b];
        if (v < 0 || ++n > 34) {
          bad = true;
          const j = buf.indexOf(10, i);
          i = j < 0 ? len : j + 1;
          break;
        }
        r = r * MUL[b] + v;
        if (r > 1e12) r %= 97;
      }
      valid = !bad && n >= 15 && ((r % 97) * 27 + head) % 97 === 1;
    }

    out[op] = cc0;
    out[op + 1] = cc1;
    out[op + 2] = 32;
    if (valid) {
      out[op + 3] = 86; // V
      out[op + 4] = 65; // A
      out[op + 5] = 76; // L
      out[op + 6] = 73; // I
      out[op + 7] = 68; // D
      out[op + 8] = 10;
      op += 9;
    } else {
      out[op + 3] = 73; // I
      out[op + 4] = 78; // N
      out[op + 5] = 86; // A
      out[op + 6] = 65; // L
      out[op + 7] = 76; // I
      out[op + 8] = 73; // I
      out[op + 9] = 68; // D
      out[op + 10] = 10;
      op += 11;
    }
  }

  writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', out.subarray(0, op));
}

main();
