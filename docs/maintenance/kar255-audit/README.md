# KAR-255 diagnostic audit

The original Fast-3 sample is a benchmark, not an audit boundary. The eight `candidates-*.json` files are immutable preliminary lexical evidence from Work checkpoint `987a15c801cfc05e5be0a4de2d22a6c96d6f6316`: 104 JavaScript files, 2 HTML files, manifest; 656 candidate occurrences including declarations, aliases, readers and false positives. Do not equate this number with confirmed event types.

`review-decisions.json` contains explicit source-path/event decisions and a conservative Git-blob seal for all productive sources. The current 499-event / 66-exact-site catalog has no provisional decisions. The expanded source scanner was verified against all 107 sealed source files at `b5230572862be5db7eed0cf10923b763c133748e`: 571 unique candidates, 571 resolved, zero pending, zero source drift, zero stale or duplicate policy decisions. This is static closure for the implemented recognizers, not general JavaScript interprocedural proof or native acceptance. Unclassified or ambiguous variants remain detailed. A warning/error-only site has a mandatory Standard-retention invariant; unresolved event expressions still require routing review. A mode-sensitive site describes the exact positive condition and its retained fallback. Derived records are not additional emitted events.

Developer commands:

- `node scripts/kar255-diagnostic-audit.cjs --report` produces AST-based emission, route, alternate-sink and derived-record candidates with source location, fingerprint, literal/conditional variants, unresolved expressions and decisions.
- `node scripts/kar255-diagnostic-audit.cjs` verifies the source seal and reports unresolved count; a clean source seal is not semantic acceptance.
- `node scripts/kar255-diagnostic-audit.cjs --strict` additionally fails on unresolved sites. The strict contract is now enforced by `tests/kar255-audit-contract.cjs`. Do not claim release acceptance before exact-head package/CI gates and native evidence.

The initial source seal intentionally rejects any added/changed runtime source (even a non-diagnostic change); a reviewed update must reconcile call fingerprints and affected source semantics before refreshing it. A more granular future guard must preserve that drift detection. The scanner recognizes currently known call signatures and direct diagnostic transports; it is not a general JavaScript interprocedural resolver. Review indirect aliases, callback bindings, inline HTML scripts and alternate sinks explicitly; no claim that a syntactic scan proves runtime completeness.

No private owner export or listing/profile identifiers are included; only repository source excerpts and synthetic test evidence.

## Matched synthetic reconstruction and volume witness

The existing registered `tests/kar255-diagnostic-image-verbosity.cjs` now additionally exercises the actual diagnostic store and JSONL exporter with matched synthetic operation traces. The immutable before source is `9f79c5136aa18f5267ff4dd555362f4ff8ce3f23` (2.0.11.5), store blob `1094a660ab964047fe6f043e6d32c9caae757f6d`, exporter blob `9895c405bbc2e466cd07b9e07986be47056df24b`. After source is `b5230572862be5db7eed0cf10923b763c133748e` (unbuilt 2.0.19.1 candidate), store `e6240cb3db0985b9f1985313fe0196d21b561ddc`, exporter `3234d94bed9dff2025d3ffc87ec485d79d1b3c06`.

| Scenario | Mode | Stored | Represented | JSONL bytes | Warnings / errors | Protected evidence rows |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Fast-3 5/11/20, including successful recovery | Before | 161 | 161 | 106865 | 2 / 0 | 29 |
| Same | Standard | 35 | 161 | 30254 | 2 / 0 | 29 |
| Same | Extended | 161 | 161 | 115237 | 2 / 0 | 29 |
| Same | Unknown | 161 | 161 | 115076 | 2 / 0 | 29 |
| Partial fill, unresolved delete and successful recovery | Before | 148 | 148 | 98246 | 7 / 2 | 26 |
| Same | Standard | 32 | 148 | 27633 | 7 / 2 | 26 |
| Same | Extended | 148 | 148 | 105942 | 7 / 2 | 26 |
| Same | Unknown | 148 | 148 | 105794 | 7 / 2 | 26 |

Actual isolated V8 store/export measurements: successful trace Standard 78.26% fewer rows and 71.69% fewer JSONL bytes; failure/recovery trace 78.38% fewer rows and 71.87% fewer bytes. Mock storage write calls unchanged (11 and 12); serialized mock storage write bytes 657042 -> 207169 and 700298 -> 204711. One measured log/export time sample before vs Standard: 28/14 -> 20/6 ms and 23/13 -> 15/4 ms; isolated mock timings are not a native performance claim. The synthetic lifecycle inputs are not a replay of the private owner's full Fast-3 trace or real producer/account execution. All nonroutine events and warning/error details/correlation are compared exactly in export order, image summary counts and individual connection timing samples checked, successful replacement requires recorded presence then delete verification then completion, failed traces lack fabricated success, and recovered traces retain prior uncertainty. Original seven image tests also pass, including 30-item stream (121 stored / 1891 represented), reset, restart and cap. The full measurement and event breakdown are stored in `matched-synthetic-evidence.json`. Build/Chromium/native matched performance evidence remains open.
