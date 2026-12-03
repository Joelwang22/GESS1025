# Tools session persistence design

## Intent

Keep work in the Tools dialog when it closes accidentally. Pasted inventories,
review results, the selected tool, and per-service permission evidence should
return after reopening the dialog or reloading the current browser tab.

## Chosen approach

Use versioned `sessionStorage` state. This lasts for the lifetime of one browser
tab and does not retain target evidence after that tab closes. The alternative
was keeping components mounted in memory, which would solve backdrop dismissal
but not reloads. Persistent `localStorage` was rejected because it would retain
host evidence indefinitely.

## Behaviour

- Restore the last open tool view instead of returning to the picker whenever
  the Tools button reopens the dialog.
- Persist Windows service and SUID/SGID input as the user types.
- Persist whether each input had been reviewed. On restoration, recompute the
  result from the raw input with the current reviewer code rather than storing a
  derived result object.
- Persist permission-evidence input and its reviewed state per stable service
  identity. Recompute that result on restoration too.
- Keep explicit Clear actions authoritative. Clearing a form removes its saved
  input, reviewed marker, result, and status message.
- Keep the picker and direct WIN-02/LPRIV-04 launch buttons working. A direct
  launch opens the requested tool; the global Tools button reopens the last
  selected view.

## Storage and failure handling

- Use one namespaced, schema-versioned session record owned by the Tools dialog.
- Store only strings, booleans, the selected view, and permission drafts keyed
  by service name plus normalized executable path.
- Never put evidence in URLs, logs, analytics, network requests, or
  `localStorage`.
- Treat missing, malformed, unavailable, or quota-exceeded storage as a local
  persistence failure. The reviewers must continue working in memory.
- Bound stored text to each reviewer's existing maximum input size and ignore
  unknown fields or unsupported schema versions.

## Interface

No new modal or confirmation is needed. Add a short note near each input saying
that the draft stays in this browser tab until Clear is used or the tab closes.
This makes the retention rule visible without adding another control.

## Tests

- Unit-test loading, validation, updates, clear behaviour, unsupported schemas,
  malformed JSON, unavailable storage, and quota errors with an in-memory
  storage double.
- Test component integration for restored inputs, result recomputation, the
  last-view rule, per-service permission keys, and the visible session-retention
  note.
- Run the complete test suite and production build.
