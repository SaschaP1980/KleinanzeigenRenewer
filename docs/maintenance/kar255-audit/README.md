# KAR-255 diagnostic audit

The original Fast-3 sample is a benchmark, not an audit boundary. The eight `candidates-*.json` files are immutable preliminary lexical evidence from Work checkpoint `987a15c801cfc05e5be0a4de2d22a6c96d6f6316`: 104 JavaScript files, 2 HTML files, manifest; 656 candidate occurrences including declarations, aliases, readers and false positives. Do not equate this number with confirmed event types.

`review-decisions.json` contains explicit source-path/event decisions and a conservative Git-blob seal for all productive sources. It is partial. Unclassified or ambiguous variants remain detailed. A warning/error-only site has a mandatory Standard-retention invariant; unresolved event expressions still require routing review. A mode-sensitive site describes the exact positive condition and its retained fallback. Derived records are not additional emitted events.

Developer commands:

- `node scripts/kar255-diagnostic-audit.cjs --report` produces AST-based emission, route, alternate-sink and derived-record candidates with source location, fingerprint, literal/conditional variants, unresolved expressions and decisions.
- `node scripts/kar255-diagnostic-audit.cjs` verifies the source seal and reports unresolved count; a clean source seal is not semantic acceptance.
- `node scripts/kar255-diagnostic-audit.cjs --strict` additionally fails on unresolved sites. Do not mark the Issue complete or enable a release acceptance claim until the real exact-head strict inventory, dynamic alias closure and tests are verified.

The initial source seal intentionally rejects any added/changed runtime source (even a non-diagnostic change); a reviewed update must reconcile call fingerprints and affected source semantics before refreshing it. A more granular future guard must preserve that drift detection. The scanner recognizes currently known call signatures and direct diagnostic transports; it is not a general JavaScript interprocedural resolver. Review indirect aliases, callback bindings, inline HTML scripts and alternate sinks explicitly; no claim that a syntactic scan proves runtime completeness.

No private owner export or listing/profile identifiers are included; only repository source excerpts and synthetic test evidence.
