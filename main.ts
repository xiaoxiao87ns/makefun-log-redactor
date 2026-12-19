import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// latin1 maps bytes 0-255 to code points 0-255 one-to-one. Every character
// the three patterns name is ASCII, and bytes >= 128 belong to no pattern
// class and are not \w -- exactly like the non-ASCII characters they encode
// in UTF-8 -- so transforming the latin1 string is byte-for-byte identical
// to transforming the decoded UTF-8 text, minus the decode/encode cost.
const name = readdirSync(inputDir)[0];
const text = readFileSync(join(inputDir, name), 'latin1');

// Pass 1, keys. /(?:mfk|[sp]k)_.../ matches exactly what
// /(sk|pk|mfk)_.../ matches: the first character already decides which
// alternative can apply (s -> sk, p -> pk, m -> mfk).
const afterKeys = text.replace(/(?:mfk|[sp]k)_[A-Za-z0-9_-]{12,}/g, '[KEY]');

// Pass 2, emails, done by hand because the reference regex
// /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g backtracks at nearly
// every word in a log. This scan reproduces it exactly:
// - Every match contains exactly one '@' (neither side's class includes
//   '@'), and a match using a later '@' starts after any match using an
//   earlier one, so checking '@'s left to right finds the leftmost match.
// - For a given '@', the local part is the maximal run of local-class
//   characters ending at it (clamped to the end of the previous match);
//   shorter local parts share the same '@' and domain, so if the maximal
//   one fails, every start inside the run fails too.
// - The domain side [A-Za-z0-9.-]+\.[A-Za-z]{2,} with greedy backtracking
//   picks the rightmost dot in the maximal domain run that has at least
//   one domain character before it and at least two letters after it,
//   then takes the maximal letter run after that dot.
const LOCAL = new Uint8Array(256);
const DOMAIN = new Uint8Array(256);
const LETTER = new Uint8Array(256);
for (let c = 0; c < 256; c++) {
  const alnum = (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
  LETTER[c] = (c >= 65 && c <= 90) || (c >= 97 && c <= 122) ? 1 : 0;
  LOCAL[c] = alnum || c === 46 || c === 95 || c === 37 || c === 43 || c === 45 ? 1 : 0; // . _ % + -
  DOMAIN[c] = alnum || c === 46 || c === 45 ? 1 : 0; // . -
}

function redactEmails(s) {
  let at = s.indexOf('@');
  if (at < 0) return s;
  const n = s.length;
  const parts = [];
  let last = 0;
  let searchFrom = 0;
  let found = false;
  while (at >= 0) {
    let ls = at;
    while (ls > searchFrom && LOCAL[s.charCodeAt(ls - 1)]) ls--;
    let end = -1;
    if (ls < at) {
      let de = at + 1;
      while (de < n && DOMAIN[s.charCodeAt(de)]) de++;
      for (let d = de - 3; d >= at + 2; d--) {
        if (s.charCodeAt(d) === 46 && LETTER[s.charCodeAt(d + 1)] && LETTER[s.charCodeAt(d + 2)]) {
          end = d + 3;
          while (end < n && LETTER[s.charCodeAt(end)]) end++;
          break;
        }
      }
    }
    if (end >= 0) {
      found = true;
      parts.push(s.slice(last, ls), '[EMAIL]');
      last = end;
      searchFrom = end;
      at = s.indexOf('@', end);
    } else {
      at = s.indexOf('@', at + 1);
    }
  }
  if (!found) return s;
  parts.push(s.slice(last));
  return parts.join('');
}

// Pass 3, cards: /\b(?:\d{4}[- ]?){3}\d{4}\b/ unrolled.
const out = redactEmails(afterKeys).replace(
  /\b\d{4}[- ]?\d{4}[- ]?\d{4}[- ]?\d{4}\b/g,
  '[CARD]',
);

mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, name.replace(/\.in$/, '.out')), out, 'latin1');
