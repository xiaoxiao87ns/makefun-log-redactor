[![make.fun bounty](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)
[![rank](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/xiaoxiao87ns/makefun-log-redactor/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)
[![reward](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/xiaoxiao87ns/makefun-log-redactor/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)

# Fastest Log Secret Redactor: Mask PII & Keys

A Node.js 22 entry for the make.fun bounty of the same name. `main.ts` reads
the only file in the input directory (`MAKEFUN_INPUT_DIR`, default `/input`)
and writes the sanitized log to the output directory (`MAKEFUN_OUTPUT_DIR`,
default `/output`) with the `.in` extension replaced by `.out`. Standard
library only, no network.

The transform applies three replacements to the whole text, in order, and
leaves every other byte exactly as it was:

1. API keys `/(sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g` become `[KEY]`
2. Emails `/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g` become `[EMAIL]`
3. Cards `/\b(?:\d{4}[- ]?){3}\d{4}\b/g` become `[CARD]`

## Approach

- **Latin1 instead of UTF-8.** Latin1 maps bytes 0-255 to code points 0-255
  one-to-one. Every character the patterns name is ASCII, and bytes >= 128
  belong to no pattern class and are not `\w` — exactly like the non-ASCII
  characters they encode in UTF-8 — so transforming the latin1 string is
  byte-for-byte identical to transforming the decoded text, without paying
  for UTF-8 decode/encode or two-byte string storage.
- **Hand-written email pass.** The email regex backtracks at nearly every
  word in a log and accounted for roughly 85% of the runtime. The manual
  scan visits each `@` once: the local part is the maximal run of
  local-class characters ending at the `@`, and the greedy domain side is
  reproduced by taking the rightmost dot in the maximal domain run that
  has a domain character before it and at least two letters after it, then
  the maximal letter run. This is provably the same leftmost-match result
  as the regex, including order interactions with the key pass before it
  and the card pass after it.
- **Regexes where they win.** The key pass uses the equivalent
  `/(?:mfk|[sp]k)_[A-Za-z0-9_-]{12,}/g` (the first character already
  decides the alternative) and the card pass the unrolled
  `/\b\d{4}[- ]?\d{4}[- ]?\d{4}[- ]?\d{4}\b/g`. Hand-written versions of
  both were benchmarked and were slower than V8's regex engine, so they
  were dropped.

## Benchmarks

Measured locally on the 1.8 MB practice input (median of 31 runs,
transform including encode/decode):

| Version | Median |
| --- | --- |
| v1: UTF-8 + three regex passes | 88.8 ms |
| Final: latin1 + regex keys + manual emails + regex cards | 11.9 ms |

Full `node main.ts` runs on the same file (median of 15, Node startup
included): 268.6 ms for v1, 181.4 ms for the final version.

Correctness was checked byte-for-byte against the reference output on all
four public examples, plus 30,000 randomized fuzz cases built from tricky
tokens (keys inside words and emails, glued email+card, five-group cards,
second `@`, digits after the TLD, non-ASCII next to cards, CRLF, missing
trailing newline) compared against the reference three-regex transform.

## License

MIT
