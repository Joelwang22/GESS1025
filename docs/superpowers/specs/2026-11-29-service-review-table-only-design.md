# Windows service review, table-only design

## Intent

The Windows service reviewer accepts the direct output of:

```powershell
Get-CimInstance Win32_Service | Select-Object Name, State, StartName, PathName
```

The operator pastes that output into one field and receives a ranked review. The tool remains local to the browser and requires no collector script, uploaded file, supplemental command output, or structured audit JSON.

## Goals

- Parse the aligned PowerShell table even when the command or prompt appears above it.
- Review every row using only `Name`, `State`, `StartName`, and `PathName`.
- Rank strong anomalies ahead of ordinary third-party services and Windows-looking rows.
- Explain every signal in plain language and provide a bounded follow-up command for a selected service.
- Treat truncated paths as unknown rather than reconstructing them.
- Cover common OSCP service leads available from these fields, including path placement, quoting, service account, shell or script execution, network paths, suspicious command arguments, masquerading, and built-in service path mismatches.

## Non-goals

- The tool will not claim that a service is exploitable or malicious.
- It will not infer file ACLs, service DACLs, registry permissions, signatures, hashes, or writable unquoted-path candidates.
- It will not run PowerShell, inspect the host, contact a server, or upload pasted output.
- It will not require JSON or CSV, though retaining those parsers for compatibility is acceptable if they do not complicate the table workflow.

## Chosen approach

Use one table-first parser and an expanded deterministic rule catalogue. Each rule emits an evidence label, explanation, weight, and recommended manual check. Rules use combinations where possible. For example, an unquoted path with spaces is stronger when the service runs as `LocalSystem`, and a user-profile executable is stronger when it is running automatically under a privileged account.

The reviewer groups results into:

- Priority review: high-confidence anomalies visible in the pasted fields.
- Investigate: meaningful configuration or provenance questions.
- Context check: ordinary third-party or named-account services that need attribution.
- Unclassified: missing or truncated evidence.
- Baseline-looking: a conservative set of known Windows service name and image combinations with no other signal.

## Rule coverage

The catalogue will cover:

- Missing, truncated, malformed, relative, environment-variable, UNC, device, and traversal paths.
- Executables under user profiles, Public, ProgramData, temporary, recycle-bin, task, spool, web-root, and other unusual directories.
- Unquoted privileged paths containing spaces, without calling them exploitable.
- Shells, script hosts, proxy binaries, script payloads, encoded commands, download syntax, hidden-window or policy-bypass flags, inline commands, and suspicious redirection or chaining.
- Double extensions, right-to-left override characters, alternate data stream syntax, non-service payload types, and executable names that imitate Windows binaries.
- Known built-in service names pointing to the wrong image or a known image outside its standard directory.
- Third-party services running as `LocalSystem`, services running as interactive user accounts, domain accounts, local accounts, or unexpected built-in accounts.
- Security services that are stopped, with product-policy caveats.
- Running state and automatic-start context as score modifiers rather than standalone findings.
- Duplicate service names and duplicate command lines where visible in the pasted inventory.

## Interface

The dialog keeps one paste area and two actions: Review services and Clear. A short disclosure shows the exact collection command and warns that `Format-Table` ellipses remove evidence. Results show the supplied facts, triggered rules, score bucket, and a service-specific `Get-CimInstance ... | Format-List` confirmation command.

All collector download, file-import, audit-coverage, ACL, signature, hash, driver, and hosted-DLL UI will be removed.

## Testing

- Parser tests for command preambles, casing, empty paths, and ellipsized rows.
- Rule tests for every rule family and important combinations.
- Negative tests that keep ordinary Windows services and common signed-vendor-style paths out of the highest bucket.
- UI tests proving that the table-only workflow is present and collector or upload controls are absent.
- Full repository test and production build verification.
