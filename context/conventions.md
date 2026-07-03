# Team Engineering Conventions

The shared standards the **Code review** skill checks changes against. Each block lists at most five rules. A finding should reference the specific rule it violates.

## Naming

1. Use descriptive, intention-revealing names; avoid abbreviations and single letters except for loop indices.
2. `camelCase` for variables and functions, `PascalCase` for types, classes, and components, `UPPER_SNAKE_CASE` for constants.
3. Booleans read as predicates — prefix with `is`, `has`, `should`, or `can` (e.g. `isLoading`, `hasAccess`).
4. Name by intent, not implementation or type (`userEmail`, not `emailString`).
5. Keep names consistent across the codebase — the same concept has the same name everywhere.

## Error handling

1. Never swallow errors silently — handle, rethrow, or log with context; no empty `catch` blocks.
2. Throw `Error` (or a typed subclass), never strings or plain objects.
3. Fail fast at boundaries: validate preconditions early and return/throw rather than nesting deep.
4. Include actionable context in error messages (what failed and why), without leaking secrets or PII.
5. Handle promise rejections explicitly — no unawaited promises or missing `.catch`.

## TypeScript

1. `strict` mode on; no implicit `any` and no unjustified `any` — prefer `unknown` and narrow.
2. Type public function signatures and exported APIs explicitly; let inference handle local values.
3. Prefer discriminated unions and `type`/`interface` over loose objects; avoid non-null assertions (`!`).
4. Model absence with `undefined`/optionals and handle every case — no unchecked nullable access.
5. Avoid unsafe casts (`as`) except at trust boundaries with a validating check.

## Functions

1. One responsibility per function; extract when it does more than one thing.
2. Keep functions short and shallow — cap nesting with early returns/guard clauses.
3. Limit parameters (≤ 3); pass an options object beyond that.
4. Prefer pure functions; isolate side effects and avoid mutating inputs.
5. Return early instead of accumulating flags or deeply nested conditionals.

## Security

1. No secrets in code — keys, tokens, and passwords come from environment/secret manager, never committed.
2. Validate and sanitize all external input at system boundaries (HTTP handlers, queue consumers, CLI args).
3. Use parameterized queries and safe encoders — never build SQL/HTML/shell strings by concatenation.
4. Enforce authentication and authorization on every protected operation, server-side.
5. Never log secrets, credentials, or PII.

## Testing

1. Every behavior change ships with tests; cover the happy path plus error and edge cases.
2. Test behavior through public interfaces, not private implementation details.
3. Keep tests deterministic and isolated — no shared mutable state, no reliance on time, network, or ordering.
4. Follow Arrange–Act–Assert; one clear reason to fail per test.
5. Name tests to describe the scenario and expected outcome.
